"""Where the baseline integrator spends a step: the measurement that chose the optimization.

    python perf/phase_profile.py WORKLOAD [--seconds 5] [--baseline f540d35] [--out FILE]

The loop below is lif.run as committed at f540d35, unchanged in arithmetic and
order, with a perf_counter_ns timer around each phase of a step (about 1 us of
timer overhead per step, against 300 us to 4 ms per step measured). It refuses
any other lif.py, so it can only describe that baseline. The workloads are
integrator_check.py's, stepped exactly as the repository steps them.

Phases: ``integrate`` (refractory mask and the exact linear update of the
active, non-refractory neurons), ``threshold``, ``bookkeep`` (spike clocks,
counts, population bins, spike log), ``gather`` (each spiking neuron's outgoing
row, queued for delivery 1.8 ms later), ``deliver`` (due deliveries to
non-refractory targets, np.add.at, newly touched neurons), ``poisson`` (input
draws and kicks), ``reset``, ``loop`` (counters and the periodic finite check)
and ``setup`` (per-call allocations). Checkpoint serialization and the serve
loop's JSON and readout costs are timed afterwards on the final state.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import math
import sys
import time
import types
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import integrator_check as ic  # noqa: E402

PROFILED_LIF_SHA256 = "0275aeba6bff5b5cf6c46439d93a8ad60504f10bd13a22c42b7697b23ccea18b"  # f540d35
PHASES = ("setup", "integrate", "threshold", "bookkeep", "gather", "deliver", "poisson", "reset", "loop")


def instrumented(base, T: dict, C: dict):
    State, Trial, _gather, _touch, _writable, steps = base.State, base.Trial, base._gather, base._touch, base._writable, base.steps

    def run(net, stim, duration_ms, *, rng=None, state=None, populations=None, bin_ms=10.0, max_logged_spikes=0, log_neurons=None, budget=None, stop_at_step=None):
        pc = time.perf_counter_ns
        t_setup = pc()
        p = net.params
        n = net.n
        state = state or State(net, rng or np.random.default_rng())
        total_steps = steps(duration_ms, p.dt_ms)
        end = total_steps if stop_at_step is None else min(stop_at_step, total_steps)
        w_poi = p.poisson_weight_mV
        silenced = np.zeros(n, dtype=bool)
        silenced[np.asarray(stim.silenced, dtype=np.int64)] = True
        for pg in stim.poisson:
            state.ref[np.asarray(pg.indices, dtype=np.int64)] = 0
        for k in stim.kicks.values():
            state.ref[np.asarray(k, dtype=np.int64)] = 0
        counts = np.zeros(n, dtype=np.int64)
        populations = populations or {}
        n_bins = max(1, math.ceil(total_steps * p.dt_ms / bin_ms))
        pop_bins = {name: np.zeros(n_bins, dtype=np.int64) for name in populations}
        pop_member = {name: np.isin(np.arange(n), idx) for name, idx in populations.items()}
        log_mask = None
        if log_neurons is not None:
            log_mask = np.zeros(n, dtype=bool)
            log_mask[np.asarray(log_neurons, dtype=np.int64)] = True
        logged = []
        n_logged = 0
        dropped = 0
        L = len(state.queue)
        v0 = p.v_0_mV
        ev, eg, A = net.ev, net.eg, net.A
        dt_over_tau = p.dt_ms / p.tau_ms
        check_every = budget.check_every_steps if budget else 1000
        T["setup"] += pc() - t_setup
        while state.step < end:
            t0 = pc()
            step = state.step
            act = state.active
            C["active_steps"] += act.size
            C["steps"] += 1
            if act.size:
                free = (step - state.last[act]) >= state.ref[act]
                idx = act[free] if not free.all() else act
                g = state.g[idx]
                u = state.v[idx] - v0
                if A is not None:
                    state.v[idx] = v0 + (u - A * g) * ev + A * g * eg
                else:
                    state.v[idx] = v0 + (u + g * dt_over_tau) * ev
                state.g[idx] = g * eg
                t1 = pc()
                T["integrate"] += t1 - t0
                fired = idx[state.v[idx] > p.v_th_mV]
                t2 = pc()
                T["threshold"] += t2 - t1
            else:
                fired = np.zeros(0, dtype=np.int64)
                t2 = pc()
                T["integrate"] += t2 - t0
            if fired.size:
                C["spikes"] += fired.size
                state.last[fired] = step
                counts[fired] += 1
                b = min(int(step * p.dt_ms / bin_ms), n_bins - 1)
                for name, member in pop_member.items():
                    pop_bins[name][b] += int(member[fired].sum())
                if max_logged_spikes:
                    sel = fired if log_mask is None else fired[log_mask[fired]]
                    room = max_logged_spikes - n_logged
                    if sel.size > room:
                        dropped += sel.size - room
                        sel = sel[:room]
                    if sel.size:
                        logged.append(np.stack([np.full(sel.size, step, dtype=np.int64), sel.astype(np.int64)], axis=1))
                        n_logged += sel.size
                t3 = pc()
                T["bookkeep"] += t3 - t2
                src = fired[~silenced[fired]]
                if src.size:
                    tgt, w = _gather(net, src)
                    C["synaptic_events"] += tgt.size
                    if tgt.size:
                        state.queue[(step + net.delay_steps) % L].append((tgt, w))
                t4 = pc()
                T["gather"] += t4 - t3
            else:
                t4 = pc()
            slot = state.queue[step % L]
            if slot:
                for tgt, w in slot:
                    ok = _writable(state, tgt, step)
                    if not ok.all():
                        tgt, w = tgt[ok], w[ok]
                    np.add.at(state.g, tgt, w)
                    _touch(state, tgt)
                state.queue[step % L] = []
            t5 = pc()
            T["deliver"] += t5 - t4
            for pg in stim.poisson:
                r = pg.rate_at(step, p.dt_ms)
                if r > 0:
                    hit = np.asarray(pg.indices, dtype=np.int64)[state.rng.random(len(pg.indices)) < r * p.dt_ms * 1e-3]
                    hit = hit[_writable(state, hit, step)]
                    if hit.size:
                        np.add.at(state.v, hit, w_poi)
                        _touch(state, hit)
            kick = stim.kicks.get(step)
            if kick is not None and len(kick):
                kick = np.asarray(kick, dtype=np.int64)
                kick = kick[_writable(state, kick, step)]
                np.add.at(state.v, kick, w_poi)
                _touch(state, kick)
            t6 = pc()
            T["poisson"] += t6 - t5
            if fired.size:
                state.v[fired] = p.v_rst_mV
                state.g[fired] = 0.0
            t7 = pc()
            T["reset"] += t7 - t6
            state.step += 1
            if state.step % check_every == 0:
                if act.size and not (np.isfinite(state.v[act]).all() and np.isfinite(state.g[act]).all()):
                    raise base.NumericalInstability(f"non-finite membrane state at step {state.step}")
                if budget:
                    budget.check()
            T["loop"] += pc() - t7
        spikes = np.concatenate(logged) if logged else np.zeros((0, 2), dtype=np.int64)
        trial = Trial(counts=counts, steps=end, spikes_logged=spikes, spikes_dropped=dropped, population_bins=pop_bins, bin_ms=bin_ms, active_neurons=int(state.active.size), total_spikes=int(counts.sum()))
        return trial, state

    return run


def median_ms(fn, k):
    t = []
    for _ in range(k):
        t0 = time.perf_counter()
        r = fn()
        t.append(time.perf_counter() - t0)
    return round(float(np.median(t)) * 1000, 3), r


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("workload", choices=ic.WORKLOADS[:-1])
    ap.add_argument("--seconds", type=float, default=5.0)
    ap.add_argument("--baseline", default="f540d35")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    base, info = ic.baseline_lif(args.baseline)
    if info["lif_sha256"] != PROFILED_LIF_SHA256:
        raise SystemExit(f"{args.baseline}'s lif.py is not the profiled f540d35 loop; this copy describes only that one")
    T = {k: 0 for k in PHASES}
    C = {"steps": 0, "active_steps": 0, "spikes": 0, "synaptic_events": 0}
    shim = types.SimpleNamespace(**{k: getattr(base, k) for k in dir(base) if not k.startswith("__")})
    shim.run = instrumented(base, T, C)
    setup = ic.Setup(args.workload, ic.data_root())
    r = ic.Runner(shim, setup)
    n = r.n_chunks(args.seconds)
    lat = []
    active = []
    t_all = time.perf_counter()
    for k in range(n):
        t0 = time.perf_counter()
        _, ro = r.step()
        lat.append(time.perf_counter() - t0)
        if args.workload == "sugar-fafb" or k % 100 == 0:
            active.append(int(r.state.active.size))
    wall = time.perf_counter() - t_all
    inside = sum(T.values()) / 1e9
    sim_s = C["steps"] * r.net.dt / 1000.0
    st = r.state
    ser = {}
    scratch = Path(args.out).parent if args.out else Path(".")
    ck = scratch / f"phase-profile-{args.workload}.npz"
    ser["save_checkpoint_ms"], _ = median_ms(lambda: base.save_checkpoint(ck, st), 5)
    ser["checkpoint_bytes"] = ck.stat().st_size
    ser["load_checkpoint_ms"], _ = median_ms(lambda: base.load_checkpoint(ck, r.net), 5)
    ck.unlink()

    def pack():  # PR 226's persistent.Brain.pack: compressed npz, SHA-256, base64
        buf = io.BytesIO()
        np.savez_compressed(buf, binding=np.frombuffer(b"[]", dtype=np.uint8), **st.to_arrays())
        data = buf.getvalue()
        return {"sha256": hashlib.sha256(data).hexdigest(), "data": base64.b64encode(data).decode()}

    ser["pr226_style_pack_ms"], pk = median_ms(pack, 3)
    ser["pr226_style_pack_base64_chars"] = len(pk["data"])
    if isinstance(ro, dict):
        ser["serve_response_json_encode_ms"], _ = median_ms(lambda: json.dumps({"t": 1.0, "window_ms": 10.0, "readouts": ro}), 50)
    out = {
        "schema": "fly-neural-phase-profile/v1",
        "lif": info,
        **setup.describe(),
        "simulated_s": round(sim_s, 3),
        "wall_s": round(wall, 3),
        "sim_s_per_wall_s": round(sim_s / wall, 5),
        "share_of_wall_inside_lif_run": round(inside / wall, 4),
        "phase_share_of_lif_run": {k: round(v / 1e9 / inside, 4) for k, v in T.items()},
        "phase_us_per_step": {k: round(v / 1e3 / C["steps"], 2) for k, v in T.items()},
        "mean_active_neurons": round(C["active_steps"] / C["steps"], 1),
        "integrate_plus_threshold_ns_per_active_neuron": round((T["integrate"] + T["threshold"]) / max(1, C["active_steps"]), 2),
        "spikes_per_simulated_s": round(C["spikes"] / sim_s, 1),
        "synaptic_events_per_simulated_s": round(C["synaptic_events"] / sim_s, 1),
        "active_neurons_sampled": active,
        "window_latency_ms": {q: round(float(np.percentile(np.array(lat) * 1000, x)), 3) for q, x in (("p50", 50), ("p99", 99), ("max", 100))},
        "serialization_at_end": ser,
        "machine": ic.machine(),
        "environment": ic.environment(),
    }
    text = json.dumps(ic.sealed(out), indent=1) + "\n"
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
