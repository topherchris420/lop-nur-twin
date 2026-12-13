"""Hand-counted denominator, causal, pairing, and archive-tampering checks."""

from copy import deepcopy
import importlib
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile
import unittest

import numpy as np

from acquire import noisy_variants, stream_hash
from analysis import (ARMS, calibration_threshold, counts, detection_counts,
                      matched_targets, paired_contrast, validate_protocol, validate_rows)
from run import hashes, verify, write_json

ROOT = Path(__file__).resolve().parent
PROTOCOL = json.loads((ROOT / "protocol.json").read_text())


def simple_row(rate=60.0, coverage=0.9, fresh=True, truth=60.0):
    return {"truth_bpm": truth, "fresh_ppg": fresh, "split": "test", "scenario": "motion_heavy",
            "reconstructions": {r: {"estimate_bpm": rate, "beat_coverage": coverage}
                                for r in ("unmasked", "motion_masked")}}


def validated_fixture():
    """Artificial unit-test data, never used as study evidence."""
    protocol = deepcopy(PROTOCOL)
    protocol.update(calibration_seeds=[1], test_seeds=[2, 3], windows_per_session=2)
    rows = []
    for generator in protocol["generators"]:
        for split, seeds, families in (("calibration", [1], ["clean"]),
                                      ("test", [2, 3], protocol["test_families"])):
            for seed in seeds:
                for family in families:
                    for window in range(2):
                        cutoff = (240 + window * 5) * 1_000_000
                        absent = family == "no_pulse"
                        delayed = family == "delayed_noisy_trace"
                        last = cutoff - (2_000_000 if delayed else 0)
                        measured = {
                            "estimate_bpm": 60.0, "beat_coverage": 0.95,
                            "valid_ibi_seconds": [1.0] * 19,
                            "good_beats_device_s": [cutoff / 1e6 - 1],
                            "late_probe_good_beats_device_s": [cutoff / 1e6 - 1],
                            "visible_samples": 100, "last_sample_us": last,
                            "latest_used_availability_us": cutoff + 1_000_000 if delayed else cutoff,
                        }
                        rows.append({
                            "id": f"{generator}/{split}/{family}/{seed}/{cutoff}",
                            "generator": generator, "split": split, "scenario": family, "seed": seed,
                            "sequence": f"seed-{seed}", "input_cutoff_us": cutoff,
                            "decision_time_us": cutoff + 1_000_000, "late_probe_time_us": cutoff + 4_000_000,
                            "truth_bpm": None if absent else 60.0, "fresh_ppg": not delayed,
                            "hr_window_seconds": 20.0,
                            "reference_interval_beats_true_s": [] if absent else [220.0, 221.0, 222.0],
                            "reference_beats_device_s": [] if absent else [cutoff / 1e6 - 1],
                            "optical_values_sha256": "paired-values",
                            "optical_delivery_sha256": "delayed" if delayed else "timely",
                            "reconstructions": {r: deepcopy(measured) for r in ("unmasked", "motion_masked")},
                        })
    return rows, protocol


class MetricTests(unittest.TestCase):
    def test_scheduled_available_accepted_are_separate(self):
        rows = [simple_row(), simple_row(rate=66), simple_row(rate=None), simple_row(coverage=0.1)]
        tau = {r: 0.2 for r in ("unmasked", "motion_masked")}
        result = counts(rows, "r0g1f0", tau, PROTOCOL)
        self.assertEqual((result["scheduled"], result["available"], result["accepted"]), (4, 3, 2))
        self.assertEqual(result["accepted_errors"], 1)
        self.assertEqual(result["coverage"], 0.5)
        self.assertEqual(result["accepted_error_risk"], 0.5)
        self.assertEqual(result["correct_accepted_per_scheduled"], 0.25)
        self.assertEqual(result["incorrect_accepted_per_scheduled"], 0.25)

    def test_empty_risk_is_undefined_and_cannot_pass(self):
        result = counts([simple_row(fresh=False)], "r1g1f1",
                        {r: 1 for r in ("unmasked", "motion_masked")}, PROTOCOL)
        self.assertIsNone(result["accepted_error_risk"])
        self.assertEqual(result["coverage"], 0)
        self.assertEqual(result["incorrect_accepted_per_scheduled"], 0)
        self.assertFalse(result["passes_descriptive_screen"])

    def test_no_pulse_has_false_acceptance_without_inventing_bpm_error(self):
        rows = [simple_row(truth=None), simple_row(rate=None, truth=None)]
        result = counts(rows, "r0g0f0", {}, PROTOCOL)
        self.assertEqual(result["false_accepted"], 1)
        self.assertEqual(result["false_accepted_per_scheduled"], 0.5)
        self.assertIsNone(result["accepted_errors"])
        self.assertIsNone(result["accepted_error_risk"])
        self.assertIsNone(result["correct_accepted"])

    def test_calibration_uses_only_clean_available_calibration(self):
        rows = [dict(simple_row(coverage=c), split="calibration", scenario="clean")
                for c in (0.2, 0.5, 0.9)]
        rows += [simple_row(coverage=0), dict(simple_row(rate=None), split="calibration", scenario="clean")]
        self.assertEqual(calibration_threshold(rows, "unmasked", 0.8), 0.8)
        self.assertEqual(calibration_threshold(rows, "unmasked", 0.5), 0.5)

    def test_tolerance_boundary_is_correct_and_gate_ties_are_accepted(self):
        result = counts([simple_row(rate=63, coverage=0.8)], "r0g1f0",
                        {"unmasked": 0.2}, PROTOCOL)
        self.assertEqual(result["accepted"], 1)
        self.assertEqual(result["accepted_errors"], 0)

    def test_factorial_contains_all_eight_distinct_mechanisms(self):
        self.assertEqual(len(set(ARMS.values())), 8)


class PairingTests(unittest.TestCase):
    def test_bootstrap_resamples_same_seed_blocks_for_both_arms(self):
        # Unequal seed denominators make the pooled target distinguishable from a mean of seed ratios.
        cells = [{"accepted": 1, "scheduled": 2}, {"accepted": 9, "scheduled": 10}]
        result = paired_contrast({"a": cells, "b": deepcopy(cells)}, {"a": 1, "b": -1}, "coverage", PROTOCOL)
        self.assertEqual(result["estimate"], 0)
        self.assertEqual(result["ci95"], [0, 0])
        self.assertEqual(result["seed_clusters"], 2)
        single = paired_contrast({"a": cells}, {"a": 1}, "coverage", PROTOCOL)
        self.assertAlmostEqual(single["estimate"], 10 / 12)

    def test_undefined_bootstrap_risk_is_counted_and_interval_withheld(self):
        cells = [{"accepted_errors": 0, "accepted": 1}, {"accepted_errors": 0, "accepted": 0}]
        result = paired_contrast({"a": cells}, {"a": 1}, "accepted_error_risk", PROTOCOL)
        self.assertEqual(result["estimate"], 0)
        self.assertEqual(result["status"], "undefined_replicates")
        self.assertGreater(result["undefined_replicates"], 0)
        self.assertIsNone(result["ci95"])

    def test_no_pulse_risk_contrast_is_not_applicable(self):
        result = paired_contrast({"a": [{"accepted_errors": None, "accepted": 3}]},
                                 {"a": 1}, "accepted_error_risk", PROTOCOL)
        self.assertEqual(result["status"], "not_applicable")
        self.assertIsNone(result["estimate"])

    def test_duplicate_false_and_late_matches_are_distinct(self):
        matched, false, duplicate = matched_targets([1.0, 1.04, 5.0], [1.0, 2.0, 3.0], 0.15)
        self.assertEqual((matched, false, duplicate), ({0}, 2, 1))
        row = {"reference_beats_device_s": [1.0, 2.0, 3.0], "reconstructions": {"unmasked": {
            "good_beats_device_s": [1.0, 1.04, 5.0], "late_probe_good_beats_device_s": [1.0, 2.0, 5.0]}}}
        result = detection_counts([row], "unmasked", PROTOCOL)
        self.assertEqual(result["missed_at_decision"], 2)
        self.assertEqual(result["new_matches_at_late_probe"], 1)
        self.assertEqual(result["missed_at_late_probe"], 1)


class IntegrityTests(unittest.TestCase):
    def setUp(self):
        self.rows, self.protocol = validated_fixture()

    def test_complete_paired_fixture_passes(self):
        validate_rows(self.rows, self.protocol)

    def test_missing_window_duplicate_id_and_crossed_seed_rejected(self):
        for change in (
            lambda rows: rows.pop(),
            lambda rows: rows[0].update(id=rows[1]["id"]),
            lambda rows: rows[0].update(sequence="seed-3"),
        ):
            mutated = deepcopy(self.rows)
            change(mutated)
            with self.assertRaises(ValueError):
                validate_rows(mutated, self.protocol)

    def test_changed_estimate_reference_and_future_availability_rejected(self):
        for change in (
            lambda row: row["reconstructions"]["unmasked"].update(estimate_bpm=61),
            lambda row: row.update(truth_bpm=61),
            lambda row: row["reconstructions"]["unmasked"].update(
                latest_used_availability_us=row["decision_time_us"] + 1),
            lambda row: row.update(fresh_ppg=False),
        ):
            mutated = deepcopy(self.rows)
            change(mutated[0])
            with self.assertRaises(ValueError):
                validate_rows(mutated, self.protocol)

    def test_delivery_comparison_cannot_change_signal(self):
        delayed = next(row for row in self.rows if row["scenario"] == "delayed_noisy_trace")
        delayed["optical_values_sha256"] = "different"
        with self.assertRaisesRegex(ValueError, "Delivery contrast"):
            validate_rows(self.rows, self.protocol)

    def test_seed_leakage_rejected(self):
        self.protocol["test_seeds"][0] = self.protocol["calibration_seeds"][0]
        with self.assertRaisesRegex(ValueError, "disjoint"):
            validate_protocol(self.protocol)

    def test_evidence_writer_refuses_overwrite(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "once.json"
            write_json(path, {"first": True})
            with self.assertRaises(FileExistsError):
                write_json(path, {"first": False})
            self.assertEqual(json.loads(path.read_text()), {"first": True})


class PinnedInstrumentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        circle = Path(os.environ.get("CIRCLE_CHECKOUT", ROOT.parents[3] / "circle"))
        if not (circle / "models/physiology/streams.py").exists():
            raise unittest.SkipTest("Set CIRCLE_CHECKOUT to run real pinned stream availability checks")
        sys.path.insert(0, str(circle))
        cls.circle = circle
        cls.streams = importlib.import_module("models.physiology.streams")

    @classmethod
    def tearDownClass(cls):
        sys.path.remove(str(cls.circle))

    def test_same_sample_becomes_available_later_without_moving_acquisition_cutoff(self):
        stream = self.streams.Stream("ppg", np.array([0, 1, 2]), np.array([0, 1_000_000, 2_000_000]),
                                     {"ir_counts": np.array([10, 20, 30])},
                                     np.array([0, 3_000_000, 4_000_000]))
        now = stream.until(2_000_000).window(0, 1_000_000)
        later = stream.until(5_000_000).window(0, 1_000_000)
        self.assertEqual(now.sequence.tolist(), [0])
        self.assertEqual(later.sequence.tolist(), [0, 1])

    def test_delay_keeps_raw_values_and_rejects_future_samples(self):
        stream = self.streams.Stream("ppg", np.arange(8), np.arange(8) * 1_000_000,
                                     {"ir_counts": np.full(8, 96000), "red_counts": np.full(8, 71000)})
        raw = self.streams.RawSession({"ppg": stream}, {})
        variants = noisy_variants(raw, 1, PROTOCOL)
        timely, delayed = (variants[key].streams["ppg"] for key in ("noisy_trace", "delayed_noisy_trace"))
        self.assertEqual(stream_hash(timely, False), stream_hash(delayed, False))
        self.assertNotEqual(stream_hash(timely), stream_hash(delayed))
        self.assertEqual(timely.until(2_000_000).sequence.tolist(), [0, 1, 2])
        self.assertEqual(len(delayed.until(2_000_000)), 0)


@unittest.skipUnless((ROOT / "record/sha256.json").exists(), "Committed native record is not present yet")
class RecordedEvidenceTests(unittest.TestCase):
    def test_committed_result_recomputes(self):
        verify(ROOT / "record")

    def test_changed_summary_rejected_even_with_updated_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "record"
            shutil.copytree(ROOT / "record", target)
            result = json.loads((target / "result.json").read_text())
            first = next(iter(result["strata"].values()))
            first["arms"]["r0g0f0"]["accepted"] += 1
            (target / "result.json").write_text(json.dumps(result))
            (target / "sha256.json").write_text(json.dumps(hashes(target)))
            with self.assertRaisesRegex(ValueError, "do not recompute"):
                verify(target)

    def test_changed_native_threshold_rejected_even_with_updated_manifest(self):
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory) / "record"
            shutil.copytree(ROOT / "record", target)
            path = target / "circle-unmasked-triad.json"
            receipt = json.loads(path.read_text())
            receipt["report"]["threshold"] += 0.01
            path.write_text(json.dumps(receipt))
            (target / "sha256.json").write_text(json.dumps(hashes(target)))
            with self.assertRaisesRegex(ValueError, "Native TRIAD"):
                verify(target)


if __name__ == "__main__":
    unittest.main()
