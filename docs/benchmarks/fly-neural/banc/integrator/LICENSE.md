# Terms of the files in this directory

These JSON records measure the cost and the exactness of `lif.run`
([docs/NEURAL_INTEGRATOR_PERFORMANCE.md](../../../../NEURAL_INTEGRATOR_PERFORMANCE.md))
on BANC v888: timings, latencies, memory, spike and synaptic-event counts,
readout decisions and state digests. They contain no connectivity table.

Unlike the rest of the parent directory, they come from BANC v888 as published
in the Lee Lab's public bucket
(`storage.googleapis.com/lee-lab_brain-and-nerve-cord-fly-connectome`), read
through `fly_neural/banc_public.py`. These are not the reviewed Codex bytes
that `fly_neural/banc.py` pins. The bucket can change; each record carries the
graph's size.

- **BANC v888 data: CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/).
- **Cite** Bates AS, Phelps JS, Kim M, Yang HHJ, Matsliah A, Ajabi Z,
  Perlman E, et al. Distributed control circuits across a brain-and-cord
  connectome. Nature (2026), https://doi.org/10.1038/s41586-026-10735-w, and
  the deposit: BANC v888 — Brain-and-nerve-cord connectome (data and analysis
  code), Harvard Dataverse, https://doi.org/10.7910/DVN/7WTH1N.
- **The model** is Shiu P, et al. A Drosophila computational brain model
  reveals sensorimotor processing. Nature 634, 210-219 (2024),
  https://doi.org/10.1038/s41586-024-07763-9, whose code (MIT) is not copied
  here.
