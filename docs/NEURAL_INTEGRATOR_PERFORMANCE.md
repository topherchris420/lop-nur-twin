# The connectome integrator's cost, and an exact speed-up

This page records what the spiking connectome model (`fly-neural/`) spends its
time on and which change was chosen to make it cheaper. It also records the
criteria the change had to meet, which were fixed before the change was written,
and its measured result. It changes no model: connectivity, weights, delays, the
integration step, thresholds, refractoriness, plasticity rules and the random
stream are the same, and the acceptance rule is bit-for-bit identity. Nothing
here touches Eva, ECHO, their stores, checkpoints or hosts.

## What runs, and what is experimental

| Component                                                                       | Status on `main` (f540d35)                                                                                                                                                              |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fly-neural/fly_neural/lif.py`: Shiu et al.'s LIF model, NumPy, one thread      | **The active integrator.** Every connectome run uses it: experiments, `bench`, `serve`/shadow, the closed loop, plasticity, the reduction study. It is held to Brian 2 spike for spike. |
| FAFB v783 (`fafb-v783-shiu`), `v1` and `whole-brain/v2` mappings                | Research subjects only.                                                                                                                                                                 |
| BANC v888 (`banc-v888-predicted-nt`, reviewed Codex bytes), `brain-and-cord/v3` | Research subjects only. Its motor readouts decide nothing.                                                                                                                              |
| BANC v888 public bridge (`banc_public.py`, `banc-v888-public-predicted-nt`)     | Research only. The bucket is mutable, and the bytes are not the reviewed pin.                                                                                                           |
| Persistent BANC control of Eva and ECHO (PR #226, `fly_neural/persistent.py`)   | **Experimental and unmerged** (a draft). It calls `lif.run` in 10 ms chunks on offline body copies. The production services still run their deployed controllers.                       |
| Eva and ECHO in production                                                      | No connectome in the loop.                                                                                                                                                              |

PR 226's own document measured a 500 ms interval under food contact and
0.25 m/s airflow at 1.39 s of wall time on its test CPU. That run was slower
than the live clock. The `banc-v3-pr226` workload below repeats that input.

## The measured workload (baseline f540d35)

All of these measurements ran on one machine:

| Item      | Value                                                                                      |
| --------- | ------------------------------------------------------------------------------------------ |
| CPU       | Intel Xeon @ 2.30 GHz, 4 logical CPUs, 16 GB RAM, Linux x86_64 (a cloud container, no GPU) |
| Software  | Python 3.13, NumPy 2.4.6, polars 2.1.0                                                     |
| Threads   | One NumPy thread, as the model always runs                                                 |
| FAFB v783 | The pinned Zenodo and Shiu et al. inputs, re-hashed and compiled here                      |
| BANC v888 | The **public GCS release** compiled by `banc_public.py`: 188,508 neurons, 3,638,916 pairs  |

The reviewed BANC export PR 226 used (158,262 neurons, 3,037,361 pairs) needs a
Codex sign-in, so it was not available here. Its BANC figures therefore show
the workload's shape on a slightly larger graph, not PR 226's exact bytes.

`perf/phase_profile.py` times each phase of a step inside an instrumented copy
of the f540d35 loop, with the same arithmetic in the same order. The four
workloads are the ways the repository calls `lif.run`
(`perf/integrator_check.py` defines them):

- **`sugar-fafb`** is `bench full-brain`: one 1 s run per trial.
- **`serve-fafb-v2`** is `shadow.serve` under `whole-brain/v2`: 10 ms requests
  with the state carried over. The synthetic, sensable input is airflow
  0.25 m/s, odour 0.5 and food contact, plus a looming object for 300 ms of
  every 2 s.
- **`banc-v3`** is the same loop under `brain-and-cord/v3`.
- **`banc-v3-pr226`** feeds `banc-v3` only PR 226's measured input (food
  contact and 0.25 m/s airflow).

| Workload        | Wall s per simulated s | Mean active neurons | Spikes per simulated s | Synaptic events per simulated s | Update + threshold | Synaptic propagation (gather + deliver) | Poisson input |
| --------------- | ---------------------: | ------------------: | ---------------------: | ------------------------------: | -----------------: | --------------------------------------: | ------------: |
| `sugar-fafb`    |                   3.34 |               8,771 |                  9,240 |                       1,395,975 |              80.3% |                                   12.1% |          5.3% |
| `serve-fafb-v2` |                  35.93 |             108,534 |                521,826 |                     131,532,863 |              84.9% |                                   12.7% |          1.8% |
| `banc-v3`       |                  22.06 |              66,082 |                374,539 |                      27,569,061 |              89.6% |                                    7.4% |          2.1% |
| `banc-v3-pr226` |                   2.67 |               6,442 |                 19,184 |                         411,370 |              69.7% |                                   16.2% |         10.1% |

The shares are of the time inside `lif.run`, which is 98.4–99.9% of the wall
time. Everything else is small:

- **Spike bookkeeping, resets, loop counters and per-call setup** take 0.6–4.0%
  together.
- **Checkpoint serialization** sits outside the step loop. At the end of
  `serve-fafb-v2`, `save_checkpoint` took 12 ms (10.9 MB) and `load_checkpoint`
  15 ms. PR 226's compressed, base64 package took 251 ms per checkpoint (3.3 MB),
  against about 360 s of simulation per checkpointed simulated 10 s.
- **The serve loop's JSON** encodes a response in under 0.01 ms. Building
  each request's stimulus and updating its readout fit inside the 0.1–1.6%
  of wall time spent outside `lif.run`.
- **Rendering**: `fly-neural/` draws nothing. The browser's renderer is a
  separate process that this loop never waits on.

The per-workload JSON files are in
[`benchmarks/fly-neural/integrator/`](benchmarks/fly-neural/integrator/) and
[`benchmarks/fly-neural/banc/integrator/`](benchmarks/fly-neural/banc/integrator/).

### What dominates, and why

The update of the active neurons costs **28–31 ns per active neuron per step**
in all four workloads. Arithmetic is not what costs: the update is about ten
floating-point operations. The cost is memory access through an index list.

- Each step gathers `last`, `ref`, `g` and `v` through `state.active`.
- It scatters `v` and `g` back the same way.
- It gathers `v` a second time for the threshold.
- It allocates about 15 temporaries of the active set's size, about 13 MB per
  step at 110,000 active neurons.

`perf/micro_update.py` ran twice on the real 110,251-neuron active set of
`serve-fafb-v2` at 1.5 s, and both runs show the gap:

- one float64 gather through the active list took **134–138 µs**, and one
  scatter **200–211 µs**;
- one contiguous multiply over the same number of values took **22–26 µs**.

The same timings vary up to twofold between runs on this shared virtual
machine, which is why the benchmarks below repeat and interleave.

The active set only grows. A neuron that has once left rest is integrated at
every later step, even after it has decayed back to exactly `v_0`. Under
sustained input it saturates within about a second of simulated time: 110,000
of FAFB's 139,255 neurons, and 70,000 of the public BANC's 188,508. In a
persistent run, cost therefore follows the size of the active set more than it
follows spikes. That differs from the per-trial picture in
[ECHO_CONNECTOME.md](ECHO_CONNECTOME.md#benchmarks), where cost follows the
synaptic events of short trials from rest.

### Conventional options compared

| Option                                                                                                                      | Measured or expected effect                                                                                           | Exactness                                                                                                                                 | Verdict                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **Contiguous active working set**: hold the active neurons' `v`, `g` and refractory end in arrays in `state.active`'s order | Update and threshold took 4,329 → 820 and 3,439 → 809 µs per step on the 110,251-neuron set (5.3× and 4.3×, two runs) | Same operations on the same values. Spikes are found, queued and delivered in the same order, so every floating-point sum keeps its order | **Chosen**                                                                               |
| Reuse temporaries in place and skip the second gather for the threshold                                                     | 4,329 → 3,783 and 3,439 → 2,188 µs per step (−13% and −36%)                                                           | Exact                                                                                                                                     | Subsumed by the chosen option                                                            |
| Update all `n` neurons with dense arrays (a neuron at exact rest stays there)                                               | Gains when nearly all neurons are active; slower than now at 6–9k active (`sugar-fafb`, `banc-v3-pr226`)              | Spikes come out in index order, not touch order, so they would need re-sorting to keep sums exact                                         | Rejected: regime-dependent                                                               |
| Sparse storage changes (CSR to another format, compressed indices)                                                          | Propagation is 7–16% of the time; CSR rows of the spiking neurons are already the minimal read                        | Exact if the delivery order is kept                                                                                                       | Not the bottleneck                                                                       |
| Batch the gather across the 1.8 ms (18-step) delay                                                                          | Amortizes Python overhead on at most the 3–10% gather share. Each step's thresholds still depend on the last          | Exact if each delivery is still applied, masked, at its own step                                                                          | Small; not first                                                                         |
| Compiled kernel (Numba, C extension)                                                                                        | Likely faster still                                                                                                   | Needs a check that no fused multiply-add is introduced                                                                                    | Deferred: a new native dependency for the pinned environment (Windows ARM64 as recorded) |
| Remove neurons that return to exact rest from the active set                                                                | Helps only after input stops; under sustained input they are touched again                                            | Exact for the dynamics, but changes `state.active`, which checkpoints and `neurons_touched` report                                        | Not taken: changes checkpoint contents                                                   |
| Threads, SIMD libraries, GPU                                                                                                | Not measured                                                                                                          | Reductions reorder sums                                                                                                                   | Out of scope: a change of execution model                                                |

## The new matrix-multiplication and tensor results

The task named two OpenAI preprints of November 24, 2026. Their manuscripts
and formalization scopes were read before this change was chosen.

- **[_The matrix multiplication exponent is nine fourths_](https://github.com/openai/math/blob/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026/README.md)**
  proves a matching lower bound: a formal arithmetic circuit multiplying two
  `n × n` matrices needs at least `⌈n^{9/4}/2⌉` multiplication or division
  gates, over every field. With the known upper bound this gives `ω = 9/4`. Its
  Corollary 1.3 bounds rectangular products below by
  `max{ab, bc, ca, (abc)^{3/4}}`. The Lean formalization
  ([scope](https://github.com/openai/math/blob/main/lean/docs/107.md)) covers
  the square, dual (`α = 1/2`) and rectangular exponents. It does so for
  division-free programs computing formal polynomial identities.
- **[_Euclidean geometry in the asymptotic spectrum of tensors_](https://github.com/openai/math/blob/main/preprints/Euclidean-geometry-in-the-asymptotic-spectrum-of-tensors-November-24-2026/README.md)**
  assigns prices to tensors whose indices sit in a Hilbert space. A shared bit
  costs the normalized mean width of its sites' convex hull. The companion
  papers use these prices to prove lower bounds. Its formalized part
  identifies that price with the mean width on a convex Euclidean chart.

Neither preprint fits this workload, for four reasons.

- **Shapes and sparsity.** One step multiplies the transposed synaptic matrix
  (FAFB: 139,255², 15.1 M nonzeros, density 7.8 × 10⁻⁴) by a 0/1 vector of
  that step's spikes: 0.9 spikes per step in `sugar-fafb` and 52 in
  `serve-fafb-v2`. The exact sparse cost is the out-degree of the spiking
  neurons: about 140 and about 13,000 synaptic events per step. The dense
  lower bound for an `n × n` by `n × 1` product is `n² ≈ 1.9 × 10¹⁰` per step.
  Batching the 18 steps the 1.8 ms delay allows still has the bound
  `max{n², 18n, (18n²)^{3/4}} = n²`. Even an acausal product over a whole
  simulated second (`c = 10⁴`) is bounded below by about 5.4 × 10¹⁰. That is
  400 to 40,000 times the 1.4 × 10⁶ to 1.3 × 10⁸ events per second measured
  above.
- **Arithmetic.** The results are asymptotic exponents with unstated
  constants (`O_{F,ε}(n^{9/4+ε})`). A bilinear algorithm combines entries
  before multiplying, which reorders and regroups floating-point sums. That
  would end exact replay and Brian 2 conformance even where it were cheaper.
- **Hardware.** The integrator calls no matrix product. It runs on one CPU
  thread, and its cost is memory access through index lists, which neither
  paper addresses.
- **Elsewhere in the backend.** The only dense products are small,
  rectangular and after the fact: the plasticity analysis (`selective.py`,
  `adaptive.py`) multiplies Kenyon-cell by readout-MBON arrays with one
  dimension in the tens. Its cost is dominated by reading its inputs, which
  is the regime where `ω(1, 1, t) = 2` for `t ≤ 1/2`.

**Conclusion:** neither result offers a concrete, implementable improvement to
this repository. That is a statement about these shapes, this arithmetic and
this hardware, not about the mathematics.

## Acceptance criteria (fixed before the candidate was written)

One thing ran before these criteria were written: a prototype of the update
step alone (`perf/micro_update.py`, and an earlier exploratory version of it).
It produced the 4.3–5.3× figures above and matched the baseline bit for bit
over 50 decay steps. The candidate itself, with deliveries, input,
write-back and checkpoints, was written after this section was committed.

The candidate is a change to `lif.py` only.

- **Spikes.** On identical seeded inputs, baseline (f540d35) and candidate
  produce the same spikes: every spike's step and neuron, in the same order
  within a step. The comparison is made with the spike log unbounded, after
  every request window.
- **Counts and readouts.** Spike counts, population bins and every readout
  are equal: the `whole-brain/v2` and `brain-and-cord/v3` trailing readouts
  with their decisions, and the sugar trials' MN9 rate.
- **State.** Every array of the checkpoint state is equal, compared after
  every request window:
  - membrane `v` and conductance `g`, by their bytes;
  - `last`, `ref`, `touched`, and `active` including its order;
  - the pending deliveries;
  - the PCG64 state.
- **Tolerance zero.** Any differing bit is a failure, reported with its size
  (largest |Δv| and |Δg|, the spikes present in only one implementation) and
  its first window. A candidate that is not exact is not adopted as a
  performance change. Changing arithmetic order would be a separate model
  experiment with its own criteria.
- **Checkpoint replay.** Mid-run, each implementation restores the other's
  checkpoint file. Each must then follow the uninterrupted baseline exactly.
  The checkpoint format (`fly-neural-checkpoint/v1`, `State.to_arrays`) does
  not change.
- **Workloads.**
  - `sugar-fafb`: 5 trials.
  - `serve-fafb-v2`, `banc-v3` and `banc-v3-pr226`: 5 simulated s each.
  - `controls-fafb`: weight-shuffled wiring, silenced neurons, deterministic
    kicks, population bins and a bounded spike log.
- **Brian 2 and the suite.** The Brian 2 conformance fixture still passes, and
  so does the whole `fly-neural` suite.

## Benchmark protocol (fixed before the candidate was written)

- **Runs.** `sustained` runs of each workload:
  - `serve-fafb-v2`, `banc-v3` and `banc-v3-pr226`: 10 simulated s each,
    with the first 2 s left out of the steady-state figures;
  - `sugar-fafb`: 5 one-second trials.
- **Repetition.** Three repetitions per implementation, each in a fresh
  process, run one at a time and interleaved (baseline, candidate, baseline,
  …). Nothing else heavy runs on the machine meanwhile.
- **Reported figures.**
  - Simulated s per wall s, overall and steady: mean, SD and range over the
    repetitions.
  - Per-window latency: p50, p90, p99, max, and the fraction of 10 ms windows
    that took longer than 10 ms.
  - Peak resident memory of the process, and the machine.
- **Equality.** Each pair of runs must also give the same final-state and
  readout digests.
- **Real-time claims.** A real-time claim is made only for a measured
  configuration: steady simulated s per wall s ≥ 1, and p99 window latency ≤
  the window. Other hardware, graphs or inputs are not covered by it.

## Reproduce

Data: follow [`fly-neural/README.md`](../fly-neural/README.md) to acquire and
compile FAFB v783 into `$FLY_NEURAL_DATA`. For BANC, run either the reviewed
import or `python -m fly_neural.banc_public fetch --accept-cc-by-4.0 && python
-m fly_neural.banc_public import`. The harness prefers the reviewed graph when
it is compiled. Then, from `fly-neural/`:

```sh
python perf/phase_profile.py serve-fafb-v2 --seconds 3 --out /tmp/profile.json
python perf/integrator_check.py equivalence --baseline f540d35 --seconds 5 --out /tmp/equivalence.json
python perf/integrator_check.py sustained --impl baseline  --baseline f540d35 --workload serve-fafb-v2 --seconds 10
python perf/integrator_check.py sustained --impl candidate --workload serve-fafb-v2 --seconds 10
python -m pytest -q
```
