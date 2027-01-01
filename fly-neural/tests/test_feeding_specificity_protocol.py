"""Prospective feeding-specificity protocol checks; entirely synthetic, no acquired data."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import numpy as np

from fly_neural import connectome as cx, experiments, lif
from fly_neural.params import LIFParams
from fly_neural.populations import POPULATIONS

CONFIGS = Path(__file__).resolve().parents[1] / "experiments"
NAMES = ("fafb", "banc-unscaled", "banc-calibrated")


def config(variant):
    return experiments.load_config(CONFIGS / f"feeding-specificity-{variant}-20270101.json")


def toy():
    # Invented six-neuron network. No real morphology or biological claim.
    pre = [0, 0, 1, 2, 3, 4]
    post = [1, 2, 5, 5, 1, 2]
    return cx.from_edges(np.arange(10, 16), pre, post, [200] * len(pre), np.ones(6, dtype=np.int8), manifest={"sign_policy": "shiu"})


class FeedingSpecificityTests(unittest.TestCase):
    def test_configs_freeze_matched_controls_and_distinct_datasets(self):
        a, b, c = [config(v) for v in NAMES]
        self.assertEqual(b["conditions"], c["conditions"])
        self.assertEqual(b["criteria"], c["criteria"])
        self.assertEqual(b["seeds"], c["seeds"])
        self.assertEqual(b["protocol"]["w_syn_mV"], 0.275)
        self.assertEqual(c["protocol"]["w_syn_mV"], 0.723)
        for cfg in (a, b, c):
            proto = cfg["protocol"]
            dataset = "fafb-v783" if cfg is a else "banc-v888"
            self.assertEqual(proto["duration_ms"], 1000)
            self.assertEqual(proto["trials"], 30)
            self.assertNotEqual(cfg["seeds"]["dev"], cfg["seeds"]["heldout"])
            self.assertEqual(len(cfg["criteria"]), 3 if cfg is a else 6)
            names = {x["name"]: x for x in cfg["conditions"]}
            for prefix in ("labellar",) if cfg is a else ("labellar", "tarsal"):
                real = names[f"{prefix}-sugar-100"]
                sham = names[f"{prefix}-sugar-sham"]
                shuffled = names[f"{prefix}-sugar-100-weight-shuffle"]
                self.assertEqual(real["stimulate"], shuffled["stimulate"])
                self.assertEqual(shuffled["wiring"], "weight-shuffle")
                self.assertEqual(sham["stimulate"], {k: 0 for k in real["stimulate"]})
                self.assertNotIn("wiring", sham)
            keys = set(cfg["readouts"]) | {k for cond in cfg["conditions"] for k in cond["stimulate"]}
            self.assertTrue(all(POPULATIONS[k].dataset == dataset for k in keys))
            self.assertEqual(any("water" in k for k in keys), cfg is a)

    def test_all_configs_run_synthetic_smoke_and_resume(self):
        for variant in NAMES:
            with self.subTest(variant=variant), tempfile.TemporaryDirectory() as d:
                root = Path(d)
                cfg = copy.deepcopy(config(variant))
                cfg["id"] += "-synthetic-smoke"
                cfg["protocol"].update(duration_ms=100.0, trials=3)
                # The synthetic graph's analogues are not anatomical identities.
                def resolve(key, _c):
                    idx = 5 if "mn9" in key else 3 if "bitter" in key else 4 if "water" in key or "tarsal" in key else 0
                    return np.array([idx], dtype=np.int64), {"key": key, "neurons": 1}
                cc = toy()
                cc.manifest["sign_policy"] = cfg["protocol"]["sign_policy"]
                compiled = cx.save(cc, root / "toy")
                path = root / "cfg.json"
                path.write_text(json.dumps(cfg), encoding="utf-8")
                progress = root / "progress.jsonl"
                provenance = {"commit": "a" * 40, "dirty": False, "fly_neural": "synthetic-test"}
                def watch(_):
                    def finish():
                        return {**provenance, "changed_during_run": []}
                    finish.start = provenance
                    return finish
                with patch.object(experiments.P, "resolve", resolve), patch.object(experiments, "code_watch", watch):
                    whole = experiments.run(path, "dev", compiled, root / "whole", log=lambda *_: None, progress=progress)
                    self.assertEqual(len(whole["conditions"]), len(cfg["conditions"]))
                    self.assertEqual(len(whole["criteria"]), len(cfg["criteria"]))
                    self.assertIn("resources", whole)
                    for condition in whole["conditions"].values():
                        self.assertIn("wall_s", condition["resources"])
                        if condition["name"].endswith("-sham"):
                            self.assertEqual(condition["readout_spikes_per_trial"][cfg["readouts"][0]], [0, 0, 0])
                    progress.write_text("\n".join(progress.read_text().splitlines()[:2]) + "\n", encoding="utf-8")
                    resumed = experiments.run(path, "dev", compiled, root / "resume", log=lambda *_: None, progress=progress, resume=True)
                    self.assertEqual(resumed["resumed_conditions"], ["labellar-sugar-sham"])
                    strip = lambda report: {k: {kk: vv for kk, vv in v.items() if kk != "resources"} for k,v in report["conditions"].items()}
                    self.assertEqual(strip(whole), strip(resumed))
                    self.assertEqual(whole["criteria"], resumed["criteria"])

    def test_checkpoint_preserves_synthetic_spike_trace(self):
        net = lif.Network(toy(), LIFParams())
        stim = lif.Stimulus(poisson=[lif.Poisson(np.array([0]), 100.0)])
        run_kwargs = {"max_logged_spikes": 100000}
        seed = 27010101
        whole, end = lif.run(net, stim, 100.0, rng=np.random.default_rng(seed), **run_kwargs)
        first, state = lif.run(net, stim, 100.0, rng=np.random.default_rng(seed), stop_at_step=500, **run_kwargs)
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "checkpoint.npz"
            lif.save_checkpoint(path, state)
            last, end2 = lif.run(net, stim, 100.0, state=lif.load_checkpoint(path, net), **run_kwargs)
        self.assertEqual(whole.spikes_dropped + first.spikes_dropped + last.spikes_dropped, 0)
        self.assertGreater(whole.total_spikes, 0)
        np.testing.assert_array_equal(whole.counts, first.counts + last.counts)
        np.testing.assert_array_equal(whole.spikes_logged, np.concatenate((first.spikes_logged, last.spikes_logged)))
        for name, values in end.to_arrays().items():
            np.testing.assert_array_equal(values, end2.to_arrays()[name])


if __name__ == "__main__":
    unittest.main()
