"""Offline factorial scoring, with scheduled-window and seed denominators."""

from collections import Counter
from itertools import product
import math

import numpy as np

RECONSTRUCTIONS = ("unmasked", "motion_masked")
GATES = ("accept_available", "triad_calibrated")
FRESHNESS = ("off", "on")
ARMS = {f"r{r}g{g}f{f}": (reconstruction, gate, freshness)
        for r, reconstruction in enumerate(RECONSTRUCTIONS)
        for g, gate in enumerate(GATES) for f, freshness in enumerate(FRESHNESS)}
PRIMARY = ("correct_accepted_per_scheduled", "incorrect_accepted_per_scheduled",
           "coverage", "accepted_error_risk")


def validate_protocol(protocol):
    if protocol.get("schema") != "rain-component-ablation-protocol/v1":
        raise ValueError("Unsupported component protocol")
    calibration, test = protocol["calibration_seeds"], protocol["test_seeds"]
    if (not calibration or len(test) < 2 or len(set(calibration + test)) != len(calibration + test)
            or any(type(s) is not int or s < 0 for s in calibration + test)):
        raise ValueError("Seeds must be unique and disjoint across splits")
    if protocol["factors"] != {"reconstruction": list(RECONSTRUCTIONS),
                               "gate": list(GATES), "freshness": list(FRESHNESS)}:
        raise ValueError("Unknown factorial contrast")
    for field in ("noise_standard_deviation_counts", "delivery_delay_seconds", "late_probe_seconds",
                  "maximum_sample_age_seconds", "beat_matching_tolerance_seconds", "error_bpm"):
        if not math.isfinite(protocol[field]) or protocol[field] <= 0:
            raise ValueError(f"Invalid {field}")
    if not 0 < protocol["calibration_target"] <= 1:
        raise ValueError("Invalid calibration target")


def validate_rows(rows, protocol):
    validate_protocol(protocol)
    expected = Counter({(generator, split, family, seed): protocol["windows_per_session"]
                        for generator in protocol["generators"]
                        for split, families, seeds in (
                            ("calibration", ["clean"], protocol["calibration_seeds"]),
                            ("test", protocol["test_families"], protocol["test_seeds"]))
                        for family in families for seed in seeds})
    observed = Counter((r["generator"], r["split"], r["scenario"], r["seed"]) for r in rows)
    if observed != expected or len({r["id"] for r in rows}) != len(rows):
        raise ValueError("Missing, duplicate, or unregistered scheduled windows")
    pairs = {}
    for row in rows:
        if row["late_probe_time_us"] != row["decision_time_us"] + round(protocol["late_probe_seconds"] * 1e6):
            raise ValueError("Late probe time drift")
        if row["input_cutoff_us"] > row["decision_time_us"]:
            raise ValueError("Acquisition cutoff is in the future")
        if row["sequence"] != f"seed-{row['seed']}" or set(row["reconstructions"]) != set(RECONSTRUCTIONS):
            raise ValueError("Seed cluster or reconstruction identity changed")
        if (row["scenario"] == "no_pulse") != (row["truth_bpm"] is None):
            raise ValueError("Pulse target missing or invented")
        if row["truth_bpm"] is not None and (not math.isfinite(row["truth_bpm"]) or row["truth_bpm"] <= 0):
            raise ValueError("Invalid rate reference")
        reference = row["reference_interval_beats_true_s"]
        if row["truth_bpm"] is None:
            if reference or row["reference_beats_device_s"]:
                raise ValueError("A pulse reference was invented for the no-pulse control")
        elif (len(reference) < 2 or any(not math.isfinite(t) for t in reference)
              or any(a >= b for a, b in zip(reference, reference[1:]))
              or row["truth_bpm"] != round(60 * (len(reference) - 1) / (reference[-1] - reference[0]), 6)):
            raise ValueError("Rate reference does not follow the original interval target")
        if not math.isfinite(row["hr_window_seconds"]) or row["hr_window_seconds"] <= 0:
            raise ValueError("Invalid rate window")
        for measured in row["reconstructions"].values():
            value = measured["estimate_bpm"]
            if value is not None and (not math.isfinite(value) or value <= 0):
                raise ValueError("Invalid rate estimate")
            if not 0 <= measured["beat_coverage"] <= 1:
                raise ValueError("Invalid beat coverage")
            intervals = measured["valid_ibi_seconds"]
            if any(not math.isfinite(t) or t <= 0 for t in intervals):
                raise ValueError("Invalid selected beat interval")
            rate = round(float(60 / np.mean(intervals)), 6) if len(intervals) >= 3 else None
            coverage = round(min(1.0, float(sum(intervals)) / row["hr_window_seconds"]), 6)
            if value != rate or measured["beat_coverage"] != coverage:
                raise ValueError("Estimate or coverage does not recompute from selected intervals")
            latest = measured["latest_used_availability_us"]
            last = measured["last_sample_us"]
            if (latest is not None and latest > row["decision_time_us"]
                    or last is not None and last > row["input_cutoff_us"]):
                raise ValueError("An estimate used a sample unavailable at its decision")
            fresh = last is not None and last >= row["input_cutoff_us"] - round(protocol["maximum_sample_age_seconds"] * 1e6)
            if row["fresh_ppg"] != fresh:
                raise ValueError("Freshness disagrees with the last available sample")
            for field in ("good_beats_device_s", "late_probe_good_beats_device_s"):
                if any(not math.isfinite(t) or t > row["input_cutoff_us"] / 1e6
                       for t in measured[field]):
                    raise ValueError("Invalid or future beat time")
        if row["scenario"] in ("noisy_trace", "delayed_noisy_trace"):
            key = (row["generator"], row["seed"], row["input_cutoff_us"])
            pairs.setdefault(key, {})[row["scenario"]] = row
    for paired in pairs.values():
        if set(paired) != {"noisy_trace", "delayed_noisy_trace"}:
            raise ValueError("Unpaired noisy delivery contrast")
        timely, delayed = paired["noisy_trace"], paired["delayed_noisy_trace"]
        if (timely["optical_values_sha256"] != delayed["optical_values_sha256"]
                or timely["optical_delivery_sha256"] == delayed["optical_delivery_sha256"]
                or timely["truth_bpm"] != delayed["truth_bpm"]):
            raise ValueError("Delivery contrast changed the signal or target")


def calibration_threshold(rows, reconstruction, target):
    scores = sorted(round(1 - row["reconstructions"][reconstruction]["beat_coverage"], 6)
                    for row in rows if row["split"] == "calibration"
                    and row["scenario"] == "clean"
                    and row["reconstructions"][reconstruction]["estimate_bpm"] is not None)
    if not scores:
        raise ValueError("No available calibration estimate")
    return scores[math.ceil(len(scores) * target) - 1]


def accepts(row, arm, thresholds):
    reconstruction, gate, freshness = ARMS[arm]
    measured = row["reconstructions"][reconstruction]
    return (measured["estimate_bpm"] is not None
            and (gate == "accept_available" or round(1 - measured["beat_coverage"], 6) <= thresholds[reconstruction])
            and (freshness == "off" or row["fresh_ppg"]))


def counts(rows, arm, thresholds, protocol):
    reconstruction = ARMS[arm][0]
    present = all(r["truth_bpm"] is not None for r in rows)
    if not rows or not (present or all(r["truth_bpm"] is None for r in rows)):
        raise ValueError("A scoring cell must have one target type and scheduled windows")
    selected = [r for r in rows if accepts(r, arm, thresholds)]
    available = sum(r["reconstructions"][reconstruction]["estimate_bpm"] is not None for r in rows)
    errors = sum(abs(r["reconstructions"][reconstruction]["estimate_bpm"] - r["truth_bpm"])
                 > protocol["error_bpm"] for r in selected) if present else 0
    n, accepted = len(rows), len(selected)
    risk = errors / accepted if present and accepted else None
    return {
        "scheduled": n, "available": available, "accepted": accepted,
        "accepted_errors": errors if present else None,
        "correct_accepted": accepted - errors if present else None,
        "false_accepted": accepted if not present else None,
        "coverage": accepted / n, "accepted_error_risk": risk,
        "correct_accepted_per_scheduled": (accepted - errors) / n if present else None,
        "incorrect_accepted_per_scheduled": errors / n if present else None,
        "false_accepted_per_scheduled": accepted / n if not present else None,
        "passes_descriptive_screen": (accepted / n >= protocol["minimum_coverage"]
                                       and risk is not None and risk <= protocol["maximum_accepted_error"])
                                      if present else None,
    }


def matched_targets(detected, reference, tolerance):
    """Greedy time-order matching, nearest unmatched target, stable ties."""
    matched = set()
    false, duplicates = 0, 0
    for value in sorted(detected):
        candidates = [i for i, t in enumerate(reference) if abs(t - value) <= tolerance]
        remaining = [i for i in candidates if i not in matched]
        if remaining:
            matched.add(min(remaining, key=lambda i: (abs(reference[i] - value), i)))
        else:
            false += 1
            duplicates += bool(candidates)
    return matched, false, duplicates


def detection_counts(rows, reconstruction, protocol):
    total = Counter()
    for row in rows:
        measured = row["reconstructions"][reconstruction]
        reference = row["reference_beats_device_s"]
        matched, false, duplicates = matched_targets(measured["good_beats_device_s"], reference,
                                                     protocol["beat_matching_tolerance_seconds"])
        late, _, _ = matched_targets(measured["late_probe_good_beats_device_s"], reference,
                                     protocol["beat_matching_tolerance_seconds"])
        total.update({"reference_beat_opportunities": len(reference), "matched_at_decision": len(matched),
                      "missed_at_decision": len(reference) - len(matched), "false_detections": false,
                      "duplicate_detections": duplicates, "new_matches_at_late_probe": len(late - matched),
                      "missed_at_late_probe": len(reference) - len(late)})
    return {**dict(total), "probe_delay_seconds": protocol["late_probe_seconds"],
            "unit": "beat opportunities in overlapping windows; not unique biological events"}


RATIO_FIELDS = {
    "correct_accepted_per_scheduled": ("correct_accepted", "scheduled"),
    "incorrect_accepted_per_scheduled": ("accepted_errors", "scheduled"),
    "coverage": ("accepted", "scheduled"),
    "accepted_error_risk": ("accepted_errors", "accepted"),
    "false_accepted_per_scheduled": ("false_accepted", "scheduled"),
}


def paired_contrast(per_seed, weights, metric, protocol):
    """A contrast of pooled ratios, resampling identical complete seed blocks."""
    numerator, denominator = RATIO_FIELDS[metric]
    arrays = {}
    for arm in weights:
        values = per_seed[arm]
        if any(value[numerator] is None for value in values):
            return {"estimate": None, "ci95": None, "status": "not_applicable", "undefined_replicates": 0}
        arrays[arm] = np.asarray([[value[numerator], value[denominator]] for value in values], dtype=float)
    n = len(next(iter(arrays.values())))
    if any(len(value) != n for value in arrays.values()):
        raise ValueError("Contrast seed groups are not paired")
    point = 0.0
    for arm, weight in weights.items():
        totals = arrays[arm].sum(axis=0)
        if totals[1] == 0:
            return {"estimate": None, "ci95": None, "status": "undefined_denominator", "undefined_replicates": 0}
        point += weight * totals[0] / totals[1]
    rng = np.random.default_rng(protocol["bootstrap_seed"])
    samples = rng.integers(0, n, size=(protocol["bootstrap_replicates"], n))
    differences = np.zeros(protocol["bootstrap_replicates"])
    valid = np.ones(protocol["bootstrap_replicates"], dtype=bool)
    for arm, weight in weights.items():
        totals = arrays[arm][samples].sum(axis=1)
        valid &= totals[:, 1] != 0
        differences += weight * np.divide(totals[:, 0], totals[:, 1],
                                          out=np.zeros_like(totals[:, 0]), where=totals[:, 1] != 0)
    undefined = int(np.count_nonzero(~valid))
    return {
        "estimate": float(point),
        "ci95": [float(x) for x in np.quantile(differences, [0.025, 0.975])] if not undefined else None,
        "status": "undefined_replicates" if undefined else "descriptive_paired_seed_percentile",
        "undefined_replicates": undefined, "seed_clusters": n,
        "replicates": protocol["bootstrap_replicates"], "rng_seed": protocol["bootstrap_seed"],
    }


def contrasts(per_seed, protocol):
    definitions = {}
    for g, f in product(range(2), repeat=2):
        definitions[f"reconstruction/g{g}f{f}"] = {f"r1g{g}f{f}": 1, f"r0g{g}f{f}": -1}
    for r, f in product(range(2), repeat=2):
        definitions[f"gating/r{r}f{f}"] = {f"r{r}g1f{f}": 1, f"r{r}g0f{f}": -1}
    for r, g in product(range(2), repeat=2):
        definitions[f"freshness/r{r}g{g}"] = {f"r{r}g{g}f1": 1, f"r{r}g{g}f0": -1}
    for f in range(2):
        definitions[f"reconstruction_x_gating/f{f}"] = {
            f"r1g1f{f}": 1, f"r0g1f{f}": -1, f"r1g0f{f}": -1, f"r0g0f{f}": 1}
    return {name: {"weights": weights, "metrics": {
        metric: paired_contrast(per_seed, weights, metric, protocol)
        for metric in (*PRIMARY, "false_accepted_per_scheduled")}}
        for name, weights in definitions.items()}


def summarize(rows, protocol):
    validate_rows(rows, protocol)
    thresholds = {}
    strata = {}
    for generator in protocol["generators"]:
        generated = [row for row in rows if row["generator"] == generator]
        tau = {r: calibration_threshold(generated, r, protocol["calibration_target"]) for r in RECONSTRUCTIONS}
        thresholds[generator] = tau
        for family in protocol["test_families"]:
            cell = [row for row in generated if row["split"] == "test" and row["scenario"] == family]
            seeds = protocol["test_seeds"]
            per_seed = {arm: [counts([r for r in cell if r["seed"] == seed], arm, tau, protocol)
                              for seed in seeds] for arm in ARMS}
            strata[f"{generator}/{family}"] = {
                "seeds": seeds,
                "arms": {arm: counts(cell, arm, tau, protocol) for arm in ARMS},
                "per_seed": per_seed,
                "contrasts": contrasts(per_seed, protocol),
                "detections": {r: detection_counts(cell, r, protocol) for r in RECONSTRUCTIONS},
            }
    return {
        "schema": "rain-component-ablation-result/v1", "evidence_class": "synthetic",
        "scientific_review": "pending",
        "interpretation": "Descriptive paired seed contrasts; no powered, simultaneous, independent-laboratory, or hardware claim.",
        "arm_definitions": {key: dict(zip(("reconstruction", "gate", "freshness"), value))
                            for key, value in ARMS.items()},
        "thresholds": thresholds, "strata": strata,
        "unresolved": protocol["limits"],
    }


def render(result, protocol):
    def fmt(value):
        return "undefined" if value is None else f"{100 * value:.2f}%"

    lines = ["# Component ablation: recorded synthetic results", "",
             "Native TRIAD thresholds and operational counts agree with the independent host calculation.",
             "These are pointwise descriptive comparisons over whole paired seed traces, not safety certificates.", "",
             "## Four core arms, freshness off", "",
             "All counts retain scheduled windows. Error risk is undefined when nothing is accepted or no pulse target exists.", "",
             "| Generator / condition | Arm | Accepted / scheduled | Correct yield | Accepted-error risk | False accepted (no pulse) |",
             "| :-- | :-- | --: | --: | --: | --: |"]
    names = {"r0g0f0": "Reference", "r1g0f0": "CIRCLE alone",
             "r0g1f0": "TRIAD + fixed estimator", "r1g1f0": "CIRCLE + TRIAD"}
    for stratum, cell in result["strata"].items():
        for arm, name in names.items():
            c = cell["arms"][arm]
            lines.append(f"| {stratum} | {name} | {c['accepted']} / {c['scheduled']} | "
                         f"{fmt(c['correct_accepted_per_scheduled'])} | {fmt(c['accepted_error_risk'])} | "
                         f"{fmt(c['false_accepted_per_scheduled'])} |")
    lines += ["", "## Freshness and delayed detection", "",
              "| Generator / condition | Combined accepted, freshness off → on | Newly matched beat opportunities at late probe (masked) |",
              "| :-- | --: | --: |"]
    for name, cell in result["strata"].items():
        lines.append(f"| {name} | {cell['arms']['r1g1f0']['accepted']} → {cell['arms']['r1g1f1']['accepted']} | "
                     f"{cell['detections']['motion_masked']['new_matches_at_late_probe']} |")
    lines += ["", f"The late audit is at decision time + {protocol['late_probe_seconds']} seconds with the original acquisition cutoff.",
              "It never feeds the original decision. Beat counts are opportunities in overlapping windows, not unique events.",
              "", "## What the readout can decide", "",
              "The JSON includes every seed, all eight arms, and reconstruction, gating, freshness, and interaction contrasts.",
              "Compare correct accepted yield with harmful acceptance. A smaller conditional error rate can reflect withholding useful answers.",
              "An empty acceptance set identifies loss of availability; it cannot identify error among reported estimates.",
              "The no-pulse control reports false accepted rates separately, since no heart-rate target exists.",
              "No global winner or deployment readiness is declared from these pointwise intervals.",
              "", "## Unresolved", ""]
    lines += [f"- {item}" for item in result["unresolved"]]
    return "\n".join(lines) + "\n"
