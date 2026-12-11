"""Behavior, timed persistent control, and diagnostic profiling on the reviewed PR 226 model."""
import argparse
import cProfile
import hashlib
import inspect
import json
import os
import pstats
import sys
import time
from collections import Counter
from pathlib import Path

import numpy as np

from integrator_check import baseline_lif, candidate_lif, data_root, digest_state
from fly_neural import persistent
from fly_neural.record import environment, sealed
from fly_neural.resources import machine, peak_rss_mb

BASE = "9edc52d5f4372270b97a56a6df5104fb60ff6624"
CONTACT = {"onFood": True, "airflow": 0.25}


def observation(kind, i):
    if kind == "quiet":
        return {}
    if kind == "food_only":
        return {"onFood": True}
    if kind in ("food", "airflow"):
        return {"onFood": kind == "food", "airflow": 0.25}
    size = 32 if kind == "stationary" else 8 + 0.32 * (20 * i)
    return {"looming": {"sizeDeg": size, "expansionDegS": 320 if kind == "expanding" else 0, "bearing": 0.4}}


def behavior(model):
    records = []
    for seed in (0, 1):
        for kind in ("quiet", "airflow", "food_only", "food", "stationary", "size_matched", "expanding"):
            brain = persistent.Brain(model, f"benchmark-only-{seed}")
            outs = [brain.step(observation(kind, i), 20) for i in range(10)]
            records.append({"seed_index": seed, "condition": kind, "window_ms": 20, "windows": 10,
                            "predictions": {k: sum(int(o[k]["predicted"]) for o in outs)
                                            for k in outs[0] if isinstance(outs[0][k], dict) and "predicted" in outs[0][k]},
                            "descending_active_last": outs[-1]["descending"]["active"],
                            "readouts_sha256": persistent.digest(persistent.canonical(outs)),
                            "final_state_sha256": digest_state(brain.state.to_arrays())})
    return {"cases": records}


def sustained(model):
    brain = persistent.Brain(model, "benchmark-only-0")
    latency = []
    readouts = hashlib.sha256()
    for _ in range(1000):
        t0 = time.perf_counter_ns()
        decision = brain.step(CONTACT, 10)
        latency.append(time.perf_counter_ns() - t0)
        readouts.update(persistent.canonical(decision))
    steady = np.array(latency[200:]) / 1e6
    throughput = 10 / float(steady.mean())
    p99 = float(np.percentile(steady, 99))
    return {"window_ms": 10, "windows": 1000, "warmup_windows": 200, "latency_ns": latency,
            "steady_sim_s_per_wall_s": throughput,
            "steady_latency_ms": {**{f"p{q}": float(np.percentile(steady, q)) for q in (50, 90, 99)},
                                  "maximum": float(steady.max()), "over_deadline": int((steady > 10).sum())},
            "throughput_and_p99_pass": throughput >= 1 and p99 <= 10, "peak_rss_mb_process": peak_rss_mb(),
            "final_state_sha256": digest_state(brain.state.to_arrays()), "readouts_sha256": readouts.hexdigest()}


def mask_profile(model):
    # Use distinct seeded replays for attribution and for size/empty-call counts.
    # Counting must not contaminate the cProfile self/cumulative time for _writable.
    def warm():
        brain = persistent.Brain(model, "benchmark-only-0")
        for _ in range(200):
            brain.step(CONTACT, 10)
        return brain

    def measured(brain):
        for _ in range(200):
            brain.step(CONTACT, 10)
        return digest_state(brain.state.to_arrays())

    brain = warm()
    profiler = cProfile.Profile()
    profiler.enable()
    for _ in range(200):
        brain.step(CONTACT, 10)
    profiler.disable()
    expected = digest_state(brain.state.to_arrays())
    stats = pstats.Stats(profiler)
    lif = persistent.lif
    def costs(fn):
        k = (fn.__code__.co_filename, fn.__code__.co_firstlineno, fn.__name__)
        _, calls, own, cumulative, _ = stats.stats[k]
        return {"calls": calls, "self_s": own, "cumulative_s": cumulative}
    mask, loop = costs(lif._writable), costs(lif.run)
    lines, first = inspect.getsourcelines(lif.run)
    sites = {}
    for i, line in enumerate(lines, first):
        for target, name in [("tgt", "synaptic_delivery"), ("hit", "poisson"), ("kick", "kick")]:
            if f"_writable(state, {target}, step)" in line:
                sites[i] = name
    counters = {name: Counter() for name in sites.values()}
    original = lif._writable
    def count(state, idx, step):
        site = counters[sites[sys._getframe(1).f_lineno]]
        site.update(calls=1, empty=int(idx.size == 0), indices=int(idx.size))
        mask = original(state, idx, step)
        site["blocked"] += int(idx.size - np.count_nonzero(mask))
        return mask
    brain = warm()
    try:
        lif._writable = count
        if measured(brain) != expected:
            raise ValueError("profiling changed the trajectory")
    finally:
        lif._writable = original
    return {"warmup_s": 2, "measured_sim_s": 2, "mask": mask, "lif_run": loop,
            "fraction_of_profiled_lif_run": mask["cumulative_s"] / loop["cumulative_s"],
            "call_sites": counters, "final_state_sha256": expected}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("mode", choices=["behavior", "sustained", "mask"])
    ap.add_argument("--impl", choices=["baseline", "candidate"], default="candidate")
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    if args.impl == "baseline":
        persistent.lif, identity = baseline_lif(BASE)
    else:
        identity = {"lif_sha256": hashlib.sha256(Path(candidate_lif.__file__).read_bytes()).hexdigest()}
    model = persistent.Model(data_root())
    record = {"mode": args.mode, "impl": args.impl, "model_pin": model.pin, "lif": identity,
              "environment": environment(), "machine": machine(),
              "thread_limits": {k: os.environ.get(k) for k in ("OPENBLAS_NUM_THREADS","OMP_NUM_THREADS","MKL_NUM_THREADS","POLARS_MAX_THREADS")}}
    record.update({"behavior": behavior, "sustained": sustained, "mask": mask_profile}[args.mode](model))
    with args.out.open("x") as f:
        json.dump(sealed(record), f, indent=1)
        f.write("\n")


if __name__ == "__main__":
    main()
