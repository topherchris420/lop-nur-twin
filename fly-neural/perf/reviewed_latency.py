"""Run PR 251's stimulus and the actual PR 226 Brain.step back-to-back in fresh processes."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import statistics
import subprocess
import sys

import numpy as np

HERE = Path(__file__).resolve().parent
BASE = "9edc52d5f4372270b97a56a6df5104fb60ff6624"
CANDIDATE = "e21dd4d89e7b26e26bcbd78b2f973d61bec5eb9a"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path, help="fresh directory for 12 records plus summary")
    args = parser.parse_args()
    out = args.out.resolve()
    digests = {}
    for key, ref in (("baseline", BASE), ("candidate", CANDIDATE)):
        source = subprocess.check_output(["git", "show", f"{ref}:fly-neural/fly_neural/lif.py"], cwd=HERE)
        digests[key] = hashlib.sha256(source).hexdigest()
    if hashlib.sha256((HERE.parent / "fly_neural/lif.py").read_bytes()).hexdigest() != digests["candidate"]:
        raise ValueError("candidate implementation is not the pinned PR 251 blob")
    out.mkdir(parents=True, exist_ok=False)
    env = dict(os.environ)
    for key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS", "POLARS_MAX_THREADS"):
        env[key] = "1"
    summary = {}
    for path in ("pr251-workload", "persistent-step"):
        reference = None
        runs = []
        for rep in (1, 2, 3):
            order = ("candidate", "baseline") if rep == 2 else ("baseline", "candidate")
            for impl in order:
                print(f"{path} rep {rep} {impl}", flush=True)
                dest = out / f"{path}-{rep}-{impl}.json"
                if path == "pr251-workload":
                    cmd = [HERE / "integrator_check.py", "sustained", "--workload", "banc-v3-pr226",
                           "--seconds", "10", "--warmup", "2", "--baseline", BASE]
                else:
                    cmd = [HERE / "reviewed_controller.py", "sustained"]
                subprocess.run([sys.executable, *cmd, "--impl", impl, "--out", dest],
                               env=env, check=True, stdout=subprocess.DEVNULL)
                data = json.loads(dest.read_text())
                keys = ["model_pin", "readouts_sha256", "final_state_sha256"]
                if path == "pr251-workload":
                    keys.append("counts_sha256")
                signature = {k: data[k] for k in keys}
                if data["lif"]["lif_sha256"] != digests[impl] or (reference and signature != reference):
                    raise ValueError(f"provenance or trajectory mismatch in {dest.name}")
                reference = signature
                if path == "pr251-workload":
                    times = np.asarray(data["latency_ms_all"])
                else:
                    times = np.asarray(data["latency_ns"]) / 1e6
                if len(times) != 1000 or not np.all(np.isfinite(times) & (times > 0)):
                    raise ValueError(f"invalid latency samples in {dest.name}")
                steady = times[200:]
                throughput = 10 / float(steady.mean())
                p99 = float(np.percentile(steady, 99))
                runs.append({"rep": rep, "impl": impl, "throughput": throughput, "p99_ms": p99,
                             "over_10_ms": int((steady > 10).sum()), "max_ms": float(steady.max()),
                             "peak_rss_mib": data["peak_rss_mb_process"], "pass": throughput >= 1 and p99 <= 10})
        baseline = [v for v in runs if v["impl"] == "baseline"]
        candidate = [v for v in runs if v["impl"] == "candidate"]
        speedups = [c["throughput"] / b["throughput"] for b, c in zip(baseline, candidate)]
        summary[path] = {"runs": runs, "matched": reference, "paired_speedup": speedups,
                         "mean_paired_speedup": statistics.mean(speedups),
                         "all_candidate_repetitions_pass": all(v["pass"] for v in candidate)}
    (out / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")


if __name__ == "__main__":
    main()
