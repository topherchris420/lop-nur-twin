"""Offline-only comparison of a dense synaptic-write deadline against the exact PR 251 function."""
import argparse
import hashlib
import inspect
import json
from pathlib import Path
import statistics
import time

import numpy as np

from reviewed_controller import CONTACT, candidate_lif as lif, data_root, digest_state, persistent
from fly_neural.record import environment, sealed


def dense_mask_run():
    # Compile an experimental run function in memory. Keep the integrated file identical to PR 251.
    code = inspect.getsource(lif.run)
    edits = {
        "    work = _Working(state, n)": """    write_at = state.last + np.maximum(state.ref, 1)
    work = _Working(state, n)""",
        "state.last[fired] = step": """state.last[fired] = step
                write_at[fired] = step + np.maximum(state.ref[fired], 1)""",
        **{f"_writable(state, {ids}, step)": f"(write_at[{ids}] <= step)" for ids in ("tgt", "hit", "kick")},
    }
    for old, new in edits.items():
        if code.count(old) != 1:
            raise ValueError("unexpected integrator source")
        code = code.replace(old, new)
    namespace = dict(vars(lif))
    exec(compile(code, "<offline-dense-write-mask>", "exec"), namespace)
    return namespace["run"], hashlib.sha256(code.encode()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    model = persistent.Model(data_root())
    original = lif.run
    probe, source_hash = dense_mask_run()
    reports = []
    reference = None
    try:
        for rep in (1, 2, 3):
            order = ["original", "dense"] if rep != 2 else ["dense", "original"]
            for name in order:
                lif.run = original if name == "original" else probe
                brain = persistent.Brain(model, "benchmark-only-0")
                readouts = hashlib.sha256()
                times = []
                for i in range(400):
                    start = time.perf_counter_ns()
                    output = brain.step(CONTACT, 10)
                    elapsed = time.perf_counter_ns() - start
                    if i >= 200:
                        times.append(elapsed / 1e6)
                    readouts.update(persistent.canonical(output))
                result = [readouts.hexdigest(), digest_state(brain.state.to_arrays())]
                if reference is not None and result != reference:
                    raise RuntimeError("probe changed readouts or checkpoint arrays")
                reference = result
                reports.append({"rep": rep, "name": name, "steady_window_ms": times,
                                "mean_ms": statistics.mean(times), "p99_ms": float(np.percentile(times, 99))})
    finally:
        lif.run = original
    payload = {"meaning": "Exploratory paired 2 s measurements after 2 s warm-up in one process, independent seeded states",
               "model_pin": model.pin, "environment": environment(), "model_neurons": model.net.n,
               "dense_cache_bytes": model.net.n * 8, "probe_source_sha256": source_hash,
               "original_sha256": hashlib.sha256(Path(lif.__file__).read_bytes()).hexdigest(),
               "readouts_and_state_sha256": reference, "pairs": reports}
    with args.out.open("x") as out:
        json.dump(sealed(payload), out, indent=1)
        out.write("\n")


if __name__ == "__main__":
    main()
