"""Summarize integrator_check.py sustained records: cost, latency, memory and equality per workload.

    python perf/summarize_sustained.py RECORD.json ... [--out FILE]

Groups records by workload and implementation. Reports the mean, SD and range
over repetitions of steady and overall simulated seconds per wall-clock second,
and each repetition's window latency distribution and peak resident memory.
Also reports the candidate/baseline speed ratio of each interleaved pair, and
whether every record of a workload ended in the same state and readouts,
whichever implementation made it.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fly_neural.record import check_seal, sealed  # noqa: E402


def stat(xs):
    return {
        "n": len(xs),
        "mean": round(statistics.fmean(xs), 5),
        "sd": round(statistics.stdev(xs), 5) if len(xs) > 1 else None,
        "min": round(min(xs), 5),
        "max": round(max(xs), 5),
    }


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("records", nargs="+")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    recs = [(Path(p).name, json.loads(Path(p).read_text(encoding="utf-8"))) for p in args.records]
    unsealed = [name for name, r in recs if not check_seal(r)]
    if unsealed:
        ap.error("these records do not match their own sha256: " + ", ".join(unsealed))
    by = defaultdict(lambda: defaultdict(list))
    for name, r in recs:
        by[r["workload"]][r["impl"]].append((name, r))
    out = {"schema": "fly-neural-integrator-sustained-summary/v1", "workloads": {}}
    for w, impls in by.items():
        row = {}
        digests = set()
        for impl, rs in sorted(impls.items()):
            rs.sort(key=lambda x: x[0])
            row[impl] = {
                "records": [n for n, _ in rs],
                "steady_sim_s_per_wall_s": stat([r["steady_sim_s_per_wall_s"] for _, r in rs]),
                "sim_s_per_wall_s": stat([r["sim_s_per_wall_s"] for _, r in rs]),
                "steady_wall_s_per_sim_s": stat([1.0 / r["steady_sim_s_per_wall_s"] for _, r in rs]),
                "window_latency_ms_per_run": [r["steady_latency_ms"] for _, r in rs],
                "peak_rss_mb_per_run": [r["peak_rss_mb_process"] for _, r in rs],
                "load_s_per_run": [r["load_s"] for _, r in rs],
                "commits": sorted({r["code"]["commit"] for _, r in rs}),
                "dirty": sorted({r["code"]["dirty"] for _, r in rs}),
                "lif_sha256": sorted({r["lif"]["lif_sha256"] for _, r in rs}),
            }
            for _, r in rs:
                digests.add((r["final_state_sha256"], r["readouts_sha256"], r["counts_sha256"]))
        first = next(iter(impls.values()))[0][1]
        row["dataset"] = first["dataset"]
        row["neurons"], row["pairs"] = first["neurons"], first["pairs"]
        row["simulated_s"], row["warmup_s"], row["request_window_ms"] = first["simulated_s"], first["warmup_s"], first["request_window_ms"]
        row["same_final_state_and_readouts_in_every_record"] = len(digests) == 1
        if "baseline" in impls and "candidate" in impls:
            b = {n.rsplit("-rep", 1)[1]: r for n, r in impls["baseline"]}
            c = {n.rsplit("-rep", 1)[1]: r for n, r in impls["candidate"]}
            ratios = [c[k]["steady_sim_s_per_wall_s"] / b[k]["steady_sim_s_per_wall_s"] for k in sorted(b) if k in c]
            row["speedup_steady_per_interleaved_pair"] = [round(x, 3) for x in ratios]
            row["speedup_steady"] = stat(ratios)
        out["workloads"][w] = row
    out["machine"] = recs[0][1]["machine"]
    out["environment"] = recs[0][1]["environment"]
    text = json.dumps(sealed(out), indent=1) + "\n"
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
