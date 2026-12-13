"""Causal paired measurements through the pinned CIRCLE instrument.

The existing waveform and reference-rate rule are reused unchanged. Truth is
read only after estimation; no actuation or persistent life is involved.
"""

from bisect import bisect_left, bisect_right
from dataclasses import replace
from hashlib import sha256
import importlib.util
from pathlib import Path
import sys

import numpy as np

SHARED_PATH = Path(__file__).resolve().parent.parent / "replication" / "acquisition.py"
SPEC = importlib.util.spec_from_file_location("registered_replication_acquisition", SHARED_PATH)
SHARED = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(SHARED)


def stream_hash(stream, include_availability=True):
    """Hash exactly the sampled channels, with or without delivery timing."""
    h = sha256()
    values = {"sequence": stream.sequence, "device_time_us": stream.device_time_us, **stream.columns}
    if include_availability:
        values["available_us"] = stream.available_us
    for name, value in sorted(values.items()):
        h.update(name.encode("utf-8") + b"\0")
        h.update(np.asarray(value, dtype="<i8").tobytes())
    return h.hexdigest()


def noisy_variants(raw, seed, protocol):
    """Delay the very same noisy values; do not regenerate paired noise."""
    ppg = raw.streams["ppg"]
    rng = np.random.default_rng(seed + protocol["noise_seed_offset"])
    noise = {key: rng.normal(0, protocol["noise_standard_deviation_counts"], len(ppg))
             for key in sorted(ppg.columns)}
    noisy = replace(ppg, columns={key: np.rint(value + noise[key]).astype(np.int64)
                                 for key, value in ppg.columns.items()})
    delayed = replace(noisy, available_us=noisy.available_us
                      + round(protocol["delivery_delay_seconds"] * 1e6))
    absent = replace(ppg, columns={
        "ir_counts": np.rint(96000 + noise["ir_counts"]).astype(np.int64),
        "red_counts": np.rint(71000 + noise["red_counts"]).astype(np.int64),
    })
    return {name: replace(raw, streams={**raw.streams, "ppg": stream}) for name, stream in (
        ("noisy_trace", noisy), ("delayed_noisy_trace", delayed), ("no_pulse", absent))}


def estimate(raw, event, config, masked, decision_time_us):
    """Filter readings by availability before acquisition cutoff."""
    from models.physiology.pipeline import analyze_motion, detect_beats

    ppg = raw.streams["ppg"].until(decision_time_us).window(
        event.window_start_us, event.input_cutoff_us)
    episodes = []
    if masked:
        imu = raw.streams["imu"].until(decision_time_us).window(
            event.window_start_us, event.input_cutoff_us)
        episodes = analyze_motion(imu, raw.descriptors["imu"])["episodes"]
    beats = detect_beats(ppg, raw.descriptors["ppg"], episodes)
    start = event.input_cutoff_us / 1e6 - config.hr_window_s
    keep = beats["ibi_valid"] & (beats["ibi_end_s"] >= start)
    intervals = beats["ibi_s"][keep]
    rate = round(float(60 / np.mean(intervals)), 6) if len(intervals) >= 3 else None
    coverage = round(min(1.0, float(sum(intervals)) / config.hr_window_s), 6)
    good = [round(float(t), 6) for t, q in zip(beats["t_s"], beats["quality"])
            if q == "GOOD" and start <= t <= event.input_cutoff_us / 1e6]
    return {
        "estimate_bpm": rate, "beat_coverage": coverage, "good_beats_device_s": good,
        "valid_ibi_seconds": [float(value) for value in intervals],
        "visible_samples": len(ppg),
        "last_sample_us": int(ppg.device_time_us[-1]) if len(ppg) else None,
        "latest_used_availability_us": int(ppg.available_us[-1]) if len(ppg) else None,
    }


def observations(run, raw, truth_beats, split, family, seed, generator, protocol):
    rows = []
    clock, config = run.rig.clock, run.config.controller
    for event in run.evaluations:
        cutoff = float(clock.to_true_s(event.input_cutoff_us))
        if not protocol["window_start_seconds"] <= cutoff < protocol["window_stop_seconds"]:
            continue
        hr_start = float(clock.to_true_s(event.input_cutoff_us - round(config.hr_window_s * 1e6)))
        reference = None
        reference_intervals = []
        targets = []
        if truth_beats:
            first = bisect_left(truth_beats, float(clock.to_true_s(event.window_start_us)))
            first_end = max(first + 1, bisect_left(truth_beats, hr_start))
            end = bisect_right(truth_beats, cutoff)
            reference_intervals = truth_beats[first_end - 1:end]
            reference = SHARED.truth_rate(reference_intervals)
            targets = [round(float(clock.to_device_us(t)) / 1e6, 6)
                       for t in truth_beats[bisect_left(truth_beats, hr_start):end]]
        stream = raw.streams["ppg"]
        visible = stream.until(event.decision_time_us)
        fresh = bool(len(visible.window(
            event.input_cutoff_us - round(protocol["maximum_sample_age_seconds"] * 1e6),
            event.input_cutoff_us)))
        reconstructions = {}
        for name, masked in (("unmasked", False), ("motion_masked", True)):
            measured = estimate(raw, event, config, masked, event.decision_time_us)
            later = estimate(raw, event, config, masked,
                             event.decision_time_us + round(protocol["late_probe_seconds"] * 1e6))
            reconstructions[name] = {**measured, "late_probe_good_beats_device_s": later["good_beats_device_s"]}
        rows.append({
            "id": f"{generator}/{split}/{family}/{seed}/{event.input_cutoff_us}",
            "generator": generator, "split": split, "scenario": family, "seed": seed,
            "sequence": f"seed-{seed}", "input_cutoff_us": event.input_cutoff_us,
            "decision_time_us": event.decision_time_us,
            "late_probe_time_us": event.decision_time_us + round(protocol["late_probe_seconds"] * 1e6),
            "fresh_ppg": fresh, "truth_bpm": reference, "reference_beats_device_s": targets,
            "reference_interval_beats_true_s": reference_intervals,
            "hr_window_seconds": config.hr_window_s,
            "optical_values_sha256": stream_hash(stream, False),
            "optical_delivery_sha256": stream_hash(stream, True),
            "reconstructions": reconstructions,
        })
    return rows


def acquire(circle, protocol):
    sys.path.insert(0, str(circle))
    try:
        from models.physiology.experiment import run_session
        from models.physiology.scenarios import SCENARIOS

        rows = []
        design = [("calibration", "clean", seed) for seed in protocol["calibration_seeds"]]
        design += [("test", family, seed) for seed in protocol["test_seeds"]
                   for family in ("motion_heavy", "motion_contact_loss")]
        for split, family, seed in design:
            template = "motion_heavy" if family == "motion_contact_loss" else family
            config = replace(SCENARIOS[template].configure(seed), actuate=False)
            if family == "motion_contact_loss":
                config = replace(config, rig=replace(config.rig, ppg_coupling_loss=((245.0, 267.0, 0.22),)))
            original = run_session(config)
            sources = {
                "circle": {"raw": original.raw,
                           "beats": sorted(float(b["systolic_s"]) for b in original.twin.truth()["beats"])},
                "independent_pulse": SHARED.independent_ppg(original, seed, family),
            }
            for generator in protocol["generators"]:
                source = sources[generator]
                feeds = {family: source["raw"]}
                if family == "motion_heavy":
                    feeds.update(noisy_variants(source["raw"], seed, protocol))
                for condition, raw in feeds.items():
                    rows.extend(observations(original, raw,
                                             [] if condition == "no_pulse" else source["beats"],
                                             split, condition, seed, generator, protocol))
            print(f"acquired {split} {family} seed={seed}", flush=True)
        return rows
    finally:
        sys.path.remove(str(circle))
