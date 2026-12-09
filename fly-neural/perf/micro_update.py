"""The update step alone, three ways, on a real active set: the prototype measurement behind the change.

    python perf/micro_update.py [--seconds 1.5] [--out FILE]

Steps serve-fafb-v2 with the baseline (f540d35) for ``--seconds``, then times
the refractory mask, exact linear update and threshold of that state's active
neurons as f540d35 does it (gathers and scatters through ``state.active``),
with temporaries reused in place, and with the active neurons' state held
contiguously in active order. All three must agree bit for bit over 50 decay
steps (no input) before any time is reported. Also times one gather, one
scatter and one contiguous multiply over the active set.
"""

from __future__ import annotations

import argparse
import copy
import json
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import integrator_check as ic  # noqa: E402


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--seconds", type=float, default=1.5)
    ap.add_argument("--baseline", default="f540d35")
    ap.add_argument("--out")
    args = ap.parse_args(argv)
    base, info = ic.baseline_lif(args.baseline)
    r = ic.Runner(base, ic.Setup("serve-fafb-v2", ic.data_root()))
    for _ in range(r.n_chunks(args.seconds)):
        r.step()
    state, net = r.state, r.net
    p = net.params
    v0, ev, eg, A, vth = p.v_0_mV, net.ev, net.eg, net.A, p.v_th_mV
    if A is None:
        raise SystemExit("prototype covers tau != t_mbr only")

    def gathered(s, step):  # f540d35
        act = s.active
        free = (step - s.last[act]) >= s.ref[act]
        idx = act[free] if not free.all() else act
        g = s.g[idx]
        u = s.v[idx] - v0
        s.v[idx] = v0 + (u - A * g) * ev + A * g * eg
        s.g[idx] = g * eg
        return idx[s.v[idx] > vth]

    def in_place(s, step):
        act = s.active
        free = (step - s.last[act]) >= s.ref[act]
        idx = act[free] if not free.all() else act
        g = s.g[idx]
        ag = A * g
        vn = s.v[idx] - v0
        vn -= ag
        vn *= ev
        vn += v0
        ag *= eg
        vn += ag
        s.v[idx] = vn
        g *= eg
        s.g[idx] = g
        return idx[vn > vth]

    class Contiguous:
        def __init__(self, s):
            self.act = s.active.copy()
            self.v = s.v[self.act]
            self.g = s.g[self.act]
            self.free_at = s.last[self.act] + s.ref[self.act]

        def __call__(self, _s, step):
            free = self.free_at <= step
            ag = A * self.g
            vn = self.v - v0
            vn -= ag
            vn *= ev
            vn += v0
            ag *= eg
            vn += ag
            np.copyto(self.v, vn, where=free)
            np.multiply(self.g, eg, out=ag)
            np.copyto(self.g, ag, where=free)
            return self.act[(vn > vth) & free]

    s1, s2, cont = copy.deepcopy(state), copy.deepcopy(state), Contiguous(state)
    for k in range(50):
        f1, f2, f3 = gathered(s1, state.step + k), in_place(s2, state.step + k), cont(None, state.step + k)
        if not (np.array_equal(f1, f2) and np.array_equal(f1, f3)):
            raise SystemExit(f"variants disagree on spikes at decay step {k}")
    for a, b in ((s1.v, s2.v), (s1.g, s2.g), (s1.v[cont.act], cont.v), (s1.g[cont.act], cont.g)):
        if a.tobytes() != b.tobytes():
            raise SystemExit("variants disagree on membrane or conductance bytes")

    def per_step(fn, s, reps=200):
        t = []
        for k in range(reps):
            t0 = time.perf_counter()
            fn(s, state.step + k)
            t.append(time.perf_counter() - t0)
        return round(float(np.median(t)) * 1e6, 1)

    def per_call(fn, reps=100):
        t = []
        for _ in range(reps):
            t0 = time.perf_counter()
            fn()
            t.append(time.perf_counter() - t0)
        return round(float(np.median(t)) * 1e6, 1)

    act = state.active
    x = state.v[act]
    y = np.empty_like(x)
    work = copy.deepcopy(state)
    out = {
        "schema": "fly-neural-micro-update/v1",
        "lif": info,
        "workload": "serve-fafb-v2",
        "after_simulated_s": args.seconds,
        "active_neurons": int(act.size),
        "neurons": net.n,
        "bit_identical_over_50_decay_steps": True,
        "update_and_threshold_us_per_step": {
            "gathered_f540d35": per_step(gathered, copy.deepcopy(state)),
            "in_place": per_step(in_place, copy.deepcopy(state)),
            "contiguous": per_step(Contiguous(state), None),
        },
        "memory_access_us_over_active_set": {
            "refractory_mask_two_gathers": per_call(lambda: (state.step - state.last[act]) >= state.ref[act]),
            "one_float_gather": per_call(lambda: state.v[act]),
            "one_float_scatter": per_call(lambda: work.v.__setitem__(act, x)),
            "one_contiguous_multiply": per_call(lambda: np.multiply(x, 0.5, out=y)),
        },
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
