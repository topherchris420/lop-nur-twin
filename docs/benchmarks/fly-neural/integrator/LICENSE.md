# Terms of the files in this directory

These JSON records measure the cost and the exactness of `lif.run`
([docs/NEURAL_INTEGRATOR_PERFORMANCE.md](../../../NEURAL_INTEGRATOR_PERFORMANCE.md)):
timings, latencies, memory, spike and synaptic-event counts, readout decisions,
state digests and differences between two implementations. They contain no
connectivity table, but they come from model runs on connectome data, so they
are offered on that data's terms, not under this repository's Apache License
2.0.

- **Rows for the `sugar-fafb`, `serve-fafb-v2` and `controls-fafb` workloads**,
  and every file named after one of them, come from FlyWire v783 and follow
  [the terms of the parent directory](../LICENSE.md): CC BY-NC 4.0, with the
  citations listed there.
- **Rows for the `banc-v3` and `banc-v3-pr226` workloads** (in
  `equivalence-5s.json`, `negative-control-5s.json` and
  `sustained-summary.json`) come from BANC v888 as published in the Lee Lab's
  public bucket (`storage.googleapis.com/lee-lab_brain-and-nerve-cord-fly-connectome`),
  read through `fly_neural/banc_public.py`. These are not the reviewed Codex
  bytes that `fly_neural/banc.py` pins. **BANC v888 data: CC BY 4.0**
  (https://creativecommons.org/licenses/by/4.0/). **Cite** Bates AS, et al.
  Distributed control circuits across a brain-and-cord connectome. Nature
  (2026), https://doi.org/10.1038/s41586-026-10735-w, and the deposit: BANC
  v888, Harvard Dataverse, https://doi.org/10.7910/DVN/7WTH1N.
- **The model** is Shiu P, et al. A Drosophila computational brain model
  reveals sensorimotor processing. Nature 634, 210-219 (2024),
  https://doi.org/10.1038/s41586-024-07763-9, whose code (MIT) is not copied
  here.
