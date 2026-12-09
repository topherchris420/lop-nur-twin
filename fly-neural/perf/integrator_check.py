"""Equivalence and sustained-cost checks for a change to fly_neural/lif.py.

Two implementations are compared: the *baseline* is lif.py as committed at a
git ref (``--baseline``, default origin/main), loaded from ``git show``; the
*candidate* is lif.py in this working tree. Nothing here changes either one.

    python perf/integrator_check.py equivalence [--seconds 5] [--out FILE]
    python perf/integrator_check.py sustained --impl {baseline,candidate} --workload W [--seconds 10] [--warmup 2]

``equivalence`` runs both side by side on identical seeded inputs and compares,
after every request window, every spike (step and neuron, in order), the spike
counts, the population bins, the readouts and every array of the checkpoint
state (membrane and conductance by their bytes, refractory clocks, the active
list and its order, pending deliveries, the random stream). It also restores
each implementation from the other's checkpoint mid-run and requires the
uninterrupted baseline's trajectory. The acceptance rule is exact equality; see
docs/NEURAL_INTEGRATOR_PERFORMANCE.md.

``sustained`` times one implementation alone in this process (run each in a
fresh process so peak memory is its own) and prints a JSON record: simulated
seconds per wall-clock second overall and after the warm-up, the latency of
every request window, peak resident memory, the machine, and a digest of the
final state and of every readout so runs of the two implementations can be
compared for equality as well as cost.

Workloads (FlyWire FAFB v783 and BANC v888 data come from $FLY_NEURAL_DATA;
nothing is downloaded here):

  sugar-fafb      bench.full_brain: sugar_shiu at 100 Hz, one lif.run per 1 s trial, seeds [0, k]
  serve-fafb-v2   shadow.serve: whole-brain/v2 on fafb-v783-shiu, 10 ms requests, state carried over
  banc-v3         the same loop under brain-and-cord/v3 on a compiled BANC v888 graph
  banc-v3-pr226   banc-v3 with PR 226's measured input: food contact and 0.25 m/s airflow, nothing else
  controls-fafb   equivalence only: weight-shuffled wiring, silenced neurons, deterministic kicks,
                  population bins and a bounded spike log

The serve workloads' observation stream is synthetic and sensable only (no
recorded fly, no original individual): airflow 0.25 m/s, odour 0.5, food
contact, and a looming object for 300 ms of every 2 s on alternating sides.
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import importlib.util
import json
import os
import subprocess
import sys
import time
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
PACKAGE = HERE.parent
REPO = PACKAGE.parent
sys.path.insert(0, str(PACKAGE))

from fly_neural import connectome as cx  # noqa: E402
from fly_neural import controls, sensory  # noqa: E402
from fly_neural import lif as candidate_lif  # noqa: E402
from fly_neural import populations as P  # noqa: E402
from fly_neural.record import code_state, environment, sealed  # noqa: E402
from fly_neural.resources import machine, peak_rss_mb, rss_mb  # noqa: E402

WORKLOADS = ("sugar-fafb", "serve-fafb-v2", "banc-v3", "banc-v3-pr226", "controls-fafb")
CHUNK_MS = 10.0
SUGAR_TRIALS = 5


def baseline_lif(ref: str):
    """lif.py at ``ref``, imported as fly_neural.lif_baseline (its relative imports resolve in this package)."""
    src = subprocess.run(["git", "-C", str(REPO), "show", f"{ref}:fly-neural/fly_neural/lif.py"], check=True, capture_output=True, text=True).stdout
    spec = importlib.util.spec_from_loader("fly_neural.lif_baseline", loader=None)
    mod = importlib.util.module_from_spec(spec)
    mod.__package__ = "fly_neural"
    sys.modules["fly_neural.lif_baseline"] = mod  # before exec: dataclasses look their module up
    exec(compile(src, f"{ref}:fly-neural/fly_neural/lif.py", "exec"), mod.__dict__)  # noqa: S102
    commit = subprocess.run(["git", "-C", str(REPO), "rev-parse", ref], check=True, capture_output=True, text=True).stdout.strip()
    return mod, {"ref": ref, "commit": commit, "lif_sha256": hashlib.sha256(src.encode()).hexdigest()}


def data_root() -> Path:
    root = os.environ.get("FLY_NEURAL_DATA")
    if not root:
        raise SystemExit("set FLY_NEURAL_DATA to the cache holding compiled/ (python -m fly_neural status)")
    return Path(root)


def banc_graph(root: Path) -> tuple[str, bool]:
    """The reviewed BANC import if it is compiled here, else the public-release import (banc_public.py)."""
    from fly_neural import banc, banc_public

    if (root / "compiled" / banc.COMPILED_NAME).is_dir():
        return banc.COMPILED_NAME, True
    path = root / "public-banc" / "v888" / "codex-compatible" / "neurons.csv.gz"
    if not path.is_file():
        raise SystemExit("no compiled BANC v888 graph: run the reviewed import or 'python -m fly_neural.banc_public import'")
    # Populations are BANC annotation rules; read them from the public table this graph was compiled from.
    banc.neurons = lambda root=None: banc._neurons_cached(str(path), "public-release")
    return banc_public.PUBLIC_COMPILED, False


def obs_at(t_s: float, kind: str) -> dict:
    if kind == "banc-v3-pr226":
        return {"onFood": True, "airflow": 0.25}
    o = {"airflow": 0.25, "odour": 0.5, "onFood": True, "looming": None}
    ph = t_s % 2.0
    if ph < 0.3:
        o["looming"] = {"sizeDeg": 10 + 100 * ph, "expansionDegS": 300.0, "bearing": 0.5 if int(t_s / 2) % 2 else -0.5}
    return o


class Setup:
    """The connectome, the populations and the stimulus schedule of one workload (shared by both implementations)."""

    def __init__(self, workload: str, root: Path):
        self.workload = workload
        self.dataset_note = None
        if workload in ("banc-v3", "banc-v3-pr226"):
            name, reviewed = banc_graph(root)
            self.dataset_note = "reviewed Codex import" if reviewed else "public GCS release (not the reviewed Codex bytes)"
            self.c = cx.load(root / "compiled" / name)
            self.mapping = sensory.V3
        else:
            self.c = cx.load(root / "compiled" / "fafb-v783-shiu")
            self.mapping = sensory.V2
        if workload in ("serve-fafb-v2", "banc-v3", "banc-v3-pr226"):
            self.mapper = sensory.Mapper(self.c, self.mapping)
        if workload in ("sugar-fafb", "controls-fafb"):
            self.sugar, _ = P.resolve("sugar_shiu", self.c)
            self.mn9, _ = P.resolve("mn9_shiu", self.c)
        if workload == "controls-fafb":
            self.wiring, _ = controls.wiring(self.c, "weight-shuffle", 11)
            rng = np.random.default_rng(5)
            self.silenced = np.sort(rng.choice(self.c.n, size=200, replace=False))
            self.kicks = {int(s): np.sort(rng.choice(self.c.n, size=40, replace=False)) for s in range(0, 10000, 97)}

    def describe(self) -> dict:
        return {"workload": self.workload, "neurons": self.c.n, "pairs": self.c.pairs, "synapses": self.c.synapses, "dataset": self.dataset_note or self.c.manifest.get("dataset_key", "fafb-v783")}


class Runner:
    """One implementation stepping one workload, chunk by chunk, exactly as the repository calls lif.run."""

    def __init__(self, lif, setup: Setup, log_all: bool = False):
        self.lif, self.s, self.log_all = lif, setup, log_all
        w = setup.workload
        if w == "controls-fafb":
            self.net = lif.Network(setup.c, wiring=setup.wiring, label="weight-shuffle")
        else:
            self.net = lif.Network(setup.c)
        self.chunk = 0
        self.state = None
        self.trailing = None
        if w in ("serve-fafb-v2", "banc-v3", "banc-v3-pr226"):
            self.state = lif.State(self.net, np.random.default_rng(np.random.SeedSequence([0, 7])))
            self.trailing = sensory.TrailingReadout(setup.mapper.idx, 100.0, setup.mapping)

    def n_chunks(self, seconds: float) -> int:
        return SUGAR_TRIALS if self.s.workload == "sugar-fafb" else int(round(seconds * 1000 / CHUNK_MS)) if self.s.workload != "controls-fafb" else 1

    def step(self) -> tuple[object, dict | None]:
        """One request window (serve), one trial (sugar) or one whole run (controls)."""
        lif, s, k = self.lif, self.s, self.chunk
        log = 10**9 if self.log_all else 0
        if s.workload == "sugar-fafb":
            trial, self.state = lif.run(self.net, lif.Stimulus(poisson=[lif.Poisson(s.sugar, 100.0)]), 1000.0, rng=np.random.default_rng([0, k]), max_logged_spikes=log)
            ro = {"mn9_hz": float(trial.counts[s.mn9].mean()), "neurons_touched": trial.active_neurons}
        elif s.workload == "controls-fafb":
            stim = lif.Stimulus(poisson=[lif.Poisson(s.sugar, 150.0, label="sugar")], silenced=s.silenced, kicks=s.kicks)
            trial, self.state = lif.run(
                self.net, stim, 1000.0, rng=np.random.default_rng(3), populations={"mn9": s.mn9, "silenced": s.silenced},
                bin_ms=25.0, max_logged_spikes=4000, log_neurons=np.arange(0, s.c.n, 3),
            )
            ro = {"population_bins": {kk: v.tolist() for kk, v in trial.population_bins.items()}, "dropped": trial.spikes_dropped}
        else:
            t_s = k * CHUNK_MS / 1000.0
            obs = sensory.observation(obs_at(t_s, s.workload))
            stim = lif.Stimulus(poisson=s.mapper.poisson(obs))
            trial, self.state = lif.run(self.net, stim, (k + 1) * CHUNK_MS, state=self.state, max_logged_spikes=log)
            ro = self.trailing.update(trial.counts, CHUNK_MS)
        self.chunk += 1
        return trial, ro


def state_arrays(state) -> dict:
    return state.to_arrays()


def digest_state(a: dict) -> str:
    h = hashlib.sha256()
    for k in sorted(a):
        v = np.asarray(a[k])
        h.update(k.encode() + b"\0" + str(v.dtype).encode() + b"\0" + str(v.shape).encode() + b"\0")
        h.update(v.tobytes() if v.dtype.kind != "U" else str(v).encode())
    return h.hexdigest()


def diff_states(a: dict, b: dict) -> dict | None:
    """None when every array is identical (floats compared by their bytes), else what differs and by how much."""
    out = {}
    for k in sorted(set(a) | set(b)):
        x, y = np.asarray(a.get(k)), np.asarray(b.get(k))
        same = x.dtype == y.dtype and x.shape == y.shape and (x.tobytes() == y.tobytes() if x.dtype.kind != "U" else str(x) == str(y))
        if not same:
            d = {"dtype": [str(x.dtype), str(y.dtype)], "shape": [list(x.shape), list(y.shape)]}
            if x.shape == y.shape and x.dtype.kind == "f":
                d["max_abs_diff"] = float(np.nanmax(np.abs(x - y))) if x.size else 0.0
                d["elements_differing"] = int((x.view(np.int64) != y.view(np.int64)).sum())
            out[k] = d
    return out or None


def diff_trials(t1, t2) -> dict | None:
    out = {}
    if not np.array_equal(t1.counts, t2.counts):
        out["counts"] = {"neurons_differing": int((t1.counts != t2.counts).sum())}
    if not np.array_equal(t1.spikes_logged, t2.spikes_logged):
        a, b = {tuple(r) for r in t1.spikes_logged.tolist()}, {tuple(r) for r in t2.spikes_logged.tolist()}
        out["spikes_logged"] = {"shape": [list(t1.spikes_logged.shape), list(t2.spikes_logged.shape)], "only_baseline": len(a - b), "only_candidate": len(b - a), "same_set_other_order": a == b}
    for f in ("steps", "spikes_dropped", "active_neurons", "total_spikes", "bin_ms"):
        if getattr(t1, f) != getattr(t2, f):
            out[f] = [getattr(t1, f), getattr(t2, f)]
    pb1, pb2 = t1.population_bins, t2.population_bins
    if pb1.keys() != pb2.keys() or any(not np.array_equal(pb1[k], pb2[k]) for k in pb1):
        out["population_bins"] = True
    return out or None


def equivalence(args) -> dict:
    root = data_root()
    base, base_info = baseline_lif(args.baseline)
    rows = []
    for w in args.workloads:
        setup = Setup(w, root)
        b, c = Runner(base, setup, log_all=True), Runner(candidate_lif, setup, log_all=True)
        n = b.n_chunks(args.seconds)
        cut = n // 2 if w in ("serve-fafb-v2", "banc-v3", "banc-v3-pr226") else None
        cross = {}
        first_diff = None
        spikes = 0
        decisions = {}
        # Once the runs differ, how far they drift: spikes in one run only, and readout decisions that disagree.
        drift = {"first_spike_difference_chunk": None, "chunks_with_spike_differences": 0, "spikes_only_baseline": 0, "spikes_only_candidate": 0, "decision_disagreements": {}}
        t0 = time.monotonic()
        for k in range(n):
            if k == cut:
                # Restore each implementation from the other's checkpoint file and continue both beside the originals.
                for name, src, dst_lif in (("candidate_from_baseline_checkpoint", b, candidate_lif), ("baseline_from_candidate_checkpoint", c, base)):
                    path = Path(args.scratch) / f"{w}-{name}.npz"
                    src.lif.save_checkpoint(path, src.state)
                    r = Runner(dst_lif, setup, log_all=True)
                    r.chunk, r.trailing = src.chunk, copy.deepcopy(src.trailing)
                    r.state = dst_lif.load_checkpoint(path, r.net)
                    cross[name] = {"runner": r, "first_diff": None}
            tb, rb = b.step()
            tc, rc = c.step()
            spikes += tb.total_spikes
            if isinstance(rb, dict):
                for key, v in rb.items():
                    if isinstance(v, dict) and "predicted" in v:
                        decisions[key] = decisions.get(key, 0) + int(bool(v["predicted"]))
            sb = state_arrays(b.state)
            if not np.array_equal(tb.spikes_logged, tc.spikes_logged):
                sp_b, sp_c = {tuple(x) for x in tb.spikes_logged.tolist()}, {tuple(x) for x in tc.spikes_logged.tolist()}
                drift["first_spike_difference_chunk"] = k if drift["first_spike_difference_chunk"] is None else drift["first_spike_difference_chunk"]
                drift["chunks_with_spike_differences"] += 1
                drift["spikes_only_baseline"] += len(sp_b - sp_c)
                drift["spikes_only_candidate"] += len(sp_c - sp_b)
            if isinstance(rb, dict) and isinstance(rc, dict):
                for key, v in rb.items():
                    if isinstance(v, dict) and "predicted" in v and bool(v["predicted"]) != bool(rc.get(key, {}).get("predicted")):
                        drift["decision_disagreements"][key] = drift["decision_disagreements"].get(key, 0) + 1
            if first_diff is None:
                d = {"trial": diff_trials(tb, tc), "state": diff_states(sb, state_arrays(c.state)), "readouts": None if json.dumps(rb, sort_keys=True) == json.dumps(rc, sort_keys=True) else [rb, rc]}
                if any(d.values()):
                    first_diff = {"chunk": k, **{kk: vv for kk, vv in d.items() if vv}}
            for name, x in cross.items():
                tx, rx = x["runner"].step()
                if x["first_diff"] is None:
                    d = {"trial": diff_trials(tb, tx), "state": diff_states(sb, state_arrays(x["runner"].state)), "readouts": None if json.dumps(rb, sort_keys=True) == json.dumps(rx, sort_keys=True) else [rb, rx]}
                    if any(d.values()):
                        x["first_diff"] = {"chunk": k, **{kk: vv for kk, vv in d.items() if vv}}
        row = {
            **setup.describe(),
            "chunks": n,
            "simulated_s": round(b.state.step * b.net.dt / 1000.0, 4) if w not in ("sugar-fafb",) else n * 1.0,
            "spikes_compared": spikes,
            "readout_decisions_true": decisions or None,
            "identical": first_diff is None,
            "first_difference": first_diff,
            "divergence": drift if first_diff is not None else None,
            "final_state_sha256": digest_state(state_arrays(b.state)),
            "checkpoint_cross_restore": {name: {"from_chunk": cut, "identical": x["first_diff"] is None, "first_difference": x["first_diff"]} for name, x in cross.items()} or None,
            "wall_s": round(time.monotonic() - t0, 1),
        }
        print(json.dumps({k: v for k, v in row.items() if k != "first_difference"} | {"first_difference": first_diff}), flush=True)
        rows.append(row)
    return {
        "schema": "fly-neural-integrator-equivalence/v1",
        "rule": "exact: every spike (step, neuron, order), count, population bin, readout and checkpoint array byte for byte; zero tolerance",
        "baseline": base_info,
        "candidate": {"lif_sha256": hashlib.sha256((PACKAGE / "fly_neural" / "lif.py").read_bytes()).hexdigest(), **code_state()},
        "seconds_per_serve_workload": args.seconds,
        "workloads": rows,
        "all_identical": all(r["identical"] and all(x["identical"] for x in (r["checkpoint_cross_restore"] or {}).values()) for r in rows),
        "machine": machine(),
        "environment": environment(),
    }


def sustained(args) -> dict:
    root = data_root()
    if args.impl == "baseline":
        lif, info = baseline_lif(args.baseline)
    else:
        lif, info = candidate_lif, {"lif_sha256": hashlib.sha256((PACKAGE / "fly_neural" / "lif.py").read_bytes()).hexdigest()}
    rss0 = rss_mb()
    t_load = time.perf_counter()
    setup = Setup(args.workload, root)
    r = Runner(lif, setup)
    load_s = time.perf_counter() - t_load
    n = r.n_chunks(args.seconds)
    lat = np.zeros(n)
    readouts = hashlib.sha256()
    counts = hashlib.sha256()
    decisions = {}
    t_all = time.perf_counter()
    for k in range(n):
        t0 = time.perf_counter()
        trial, ro = r.step()
        lat[k] = time.perf_counter() - t0
        readouts.update(json.dumps(ro, sort_keys=True).encode())
        counts.update(trial.counts.tobytes())
        if isinstance(ro, dict):
            for key, v in ro.items():
                if isinstance(v, dict) and "predicted" in v:
                    decisions[key] = decisions.get(key, 0) + int(bool(v["predicted"]))
    wall = time.perf_counter() - t_all
    sim_per_chunk = 1.0 if args.workload == "sugar-fafb" else CHUNK_MS / 1000.0
    warm = 0 if args.workload == "sugar-fafb" else int(round(args.warmup / sim_per_chunk))
    steady = lat[warm:]
    ms = steady * 1000.0
    return {
        "schema": "fly-neural-integrator-sustained/v1",
        "impl": args.impl,
        "lif": info,
        **setup.describe(),
        "request_window_ms": sim_per_chunk * 1000.0,
        "simulated_s": round(n * sim_per_chunk, 3),
        "warmup_s": round(warm * sim_per_chunk, 3),
        "load_s": round(load_s, 3),
        "wall_s": round(wall, 3),
        "sim_s_per_wall_s": round(n * sim_per_chunk / wall, 5),
        "steady_sim_s_per_wall_s": round(steady.size * sim_per_chunk / steady.sum(), 5) if steady.size else None,
        "steady_latency_ms": {
            "windows": int(steady.size),
            "mean": round(float(ms.mean()), 3),
            "p50": round(float(np.percentile(ms, 50)), 3),
            "p90": round(float(np.percentile(ms, 90)), 3),
            "p99": round(float(np.percentile(ms, 99)), 3),
            "max": round(float(ms.max()), 3),
            "over_window_fraction": round(float((ms > sim_per_chunk * 1000.0).mean()), 5),
        },
        "neurons_active_at_end": int(r.state.active.size),
        "spikes_last_window": int(trial.total_spikes),
        "readout_decisions_true": decisions or None,
        "rss_start_mb": rss0,
        "rss_end_mb": rss_mb(),
        "peak_rss_mb_process": peak_rss_mb(),
        "final_state_sha256": digest_state(state_arrays(r.state)),
        "readouts_sha256": readouts.hexdigest(),
        "counts_sha256": counts.hexdigest(),
        "code": code_state(),
        "machine": machine(),
        "environment": environment(),
        "threads": "one (NumPy, no parallelism)",
    }


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    e = sub.add_parser("equivalence")
    e.add_argument("--baseline", default="origin/main")
    e.add_argument("--seconds", type=float, default=5.0)
    e.add_argument("--workloads", nargs="+", default=list(WORKLOADS), choices=WORKLOADS)
    e.add_argument("--scratch", default=str(REPO / ".fly-neural"))
    e.add_argument("--out")
    s = sub.add_parser("sustained")
    s.add_argument("--impl", choices=("baseline", "candidate"), required=True)
    s.add_argument("--baseline", default="origin/main")
    s.add_argument("--workload", choices=WORKLOADS[:-1], required=True)
    s.add_argument("--seconds", type=float, default=10.0)
    s.add_argument("--warmup", type=float, default=2.0)
    s.add_argument("--out")
    args = ap.parse_args(argv)
    if args.cmd == "equivalence":
        Path(args.scratch).mkdir(parents=True, exist_ok=True)
    res = equivalence(args) if args.cmd == "equivalence" else sustained(args)
    text = json.dumps(sealed(res), indent=1, sort_keys=False) + "\n"
    if args.out:
        Path(args.out).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out).write_text(text, encoding="utf-8")
    print(text if args.cmd == "sustained" else json.dumps({"all_identical": res["all_identical"]}))
    return 0 if args.cmd == "sustained" or res["all_identical"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
