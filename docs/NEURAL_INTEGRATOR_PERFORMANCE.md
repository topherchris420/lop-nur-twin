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
[ECHO_CONNECTOME.md](ECHO_CONNECTOME.md#cost-on-this-machine), where cost follows the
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

## Result

The candidate is commit 2cf54d4 (`lif.py` only; `git diff -w f540d35 2cf54d4`
shows it without the re-indentation under `try`/`finally`). Every record below
names a clean tree at that commit, or at ba00f8f, which adds only harness code
(the drift measurement and the summary); `lif.py` is the same file in both
(SHA-256 777b26af…).

### Equivalence: identical, bit for bit

`perf/integrator_check.py equivalence --baseline f540d35 --seconds 5`
([record](benchmarks/fly-neural/integrator/equivalence-5s.json)):

| Workload        | Windows compared | Simulated s | Spikes compared | Readout decisions taken (true windows)                           | Identical | Cross-restore at window 250, both ways |
| --------------- | ---------------: | ----------: | --------------: | ---------------------------------------------------------------- | --------- | -------------------------------------- |
| `sugar-fafb`    |         5 trials |         5.0 |          46,199 | (MN9 rate compared)                                              | yes       | n/a (independent trials)               |
| `serve-fafb-v2` |              500 |         5.0 |       2,611,436 | feed 275, escape 91, land 172, turn 464; walk, backward, groom 0 | yes       | identical                              |
| `banc-v3`       |              500 |         5.0 |       1,878,284 | escape 73, backward 478, land 101, turn 444; others 0            | yes       | identical                              |
| `banc-v3-pr226` |              500 |         5.0 |          95,500 | none taken                                                       | yes       | identical                              |
| `controls-fafb` |            1 run |         1.0 |           7,611 | (population bins compared)                                       | yes       | n/a                                    |

4,639,030 spikes, every one at the same step in the same neuron and the same
order; every count, population bin and readout; and after every window every
checkpoint array, membrane and conductance by their bytes, the active list in
its order, the pending deliveries and the PCG64 state. Each implementation
restored from the other's checkpoint file followed the uninterrupted baseline
exactly. The 24 sustained runs below add a further check over 10 simulated s:
for each workload, all six records, baseline and candidate, end in the same
state digest and the same digest of every readout and every window's counts.
The fly-neural suite passes (169 tests), Brian 2 conformance included.

Exact replay is therefore unchanged: a checkpoint written by the old loop
continues under the new one exactly as it would have under the old.

**The comparison can see a last-bit change.** A negative control reverses the
order of each delivery's additions in the baseline (`np.add.at(g, tgt[::-1],
w[::-1])`: the same sums, regrouped; a local commit, never pushed). The harness
flags it in the first window: the first 10 ms, or the first trial of
`sugar-fafb`.

It is an equivalence run of that commit against the candidate
([record](benchmarks/fly-neural/integrator/negative-control-5s.json)); since
the candidate equals the baseline bit for bit, this is in effect the baseline
against its own regrouped sums. In every workload the state differs from the
first window: 161 membrane values by at most 1.1 × 10⁻¹³ mV in `sugar-fafb`,
79 by at most 3.6 × 10⁻¹⁴ mV in `serve-fafb-v2`, 14 by at most 2.8 × 10⁻¹⁴ mV
in `banc-v3` and one by 1.4 × 10⁻¹⁴ mV in `banc-v3-pr226`. Cross-restores at
window 250 fail in both directions. Over the 5 simulated s, no spike moved and
no readout decision changed in any workload.

That is what a change of arithmetic order would have cost: exact replay. A
checkpoint resumed under the other loop would no longer reproduce the
uninterrupted run bit for bit, although behaviour over 5 s stayed the same. In
a threshold model a last-bit difference moves a spike once a membrane lands
within rounding of the threshold, and the runs then part. That did not happen
within 5 s; longer horizons were not measured. The candidate changes no sum's
order, so it pays none of this.

### Sustained cost

`perf/integrator_check.py sustained`, three repetitions per implementation,
each in a fresh process, interleaved, nothing else running; steady state is
after a 2 s warm-up (summary:
[`sustained-summary.json`](benchmarks/fly-neural/integrator/sustained-summary.json);
records: [FAFB](benchmarks/fly-neural/integrator/sustained/),
[BANC](benchmarks/fly-neural/banc/integrator/sustained/)). Mean ± SD (range)
over the three runs:

| Workload, simulated          | Baseline, simulated s per wall s | Candidate, simulated s per wall s | Speed-up per interleaved pair | Candidate wall s per simulated s | Peak memory, baseline → candidate |
| ---------------------------- | -------------------------------: | --------------------------------: | ----------------------------: | -------------------------------: | --------------------------------: |
| `sugar-fafb`, 5 × 1 s trials |      0.329 ± 0.033 (0.292–0.354) |       1.768 ± 0.036 (1.741–1.809) |       5.42 ± 0.68 (4.96–6.20) |                            0.566 |                      351 → 351 MB |
| `banc-v3-pr226`, 10 s        |      0.400 ± 0.037 (0.363–0.437) |       1.325 ± 0.047 (1.272–1.360) |       3.34 ± 0.36 (3.08–3.75) |                            0.755 |                      234 → 238 MB |
| `banc-v3`, 10 s              |  0.0364 ± 0.0012 (0.0354–0.0377) |   0.1251 ± 0.0054 (0.1191–0.1295) |       3.44 ± 0.07 (3.37–3.51) |                              8.0 |                      238 → 243 MB |
| `serve-fafb-v2`, 10 s        |  0.0258 ± 0.0014 (0.0245–0.0273) |   0.0691 ± 0.0027 (0.0675–0.0722) |       2.68 ± 0.19 (2.47–2.83) |                             14.5 |                      411 → 411 MB |

Latency of each request window (10 ms of simulated time; one trial for
`sugar-fafb`), steady state, per repetition:

| Workload        | Implementation | p50 (ms)              | p90 (ms)              | p99 (ms)              | max (ms)              | Windows longer than simulated |
| --------------- | -------------- | --------------------- | --------------------- | --------------------- | --------------------- | ----------------------------- |
| `sugar-fafb`    | baseline       | 3,516 / 3,208 / 2,580 | 4,072 / 3,627 / 3,470 | 4,093 / 3,808 / 3,604 | 4,095 / 3,828 / 3,619 | 100% / 100% / 100%            |
| `sugar-fafb`    | candidate      | 563 / 582 / 565       | 590 / 623 / 597       | 606 / 640 / 602       | 608 / 641 / 602       | 0% / 0% / 0%                  |
| `banc-v3-pr226` | baseline       | 30.5 / 25.7 / 20.6    | 32.1 / 30.8 / 30.6    | 33.2 / 32.6 / 35.4    | 34.0 / 39.6 / 46.3    | 100% / 100% / 100%            |
| `banc-v3-pr226` | candidate      | 7.40 / 7.83 / 7.41    | 8.06 / 8.49 / 8.12    | 9.29 / 9.77 / 10.10   | 11.2 / 13.9 / 21.6    | 0.50% / 0.75% / 1.25%         |
| `banc-v3`       | baseline       | 271 / 262 / 279       | 366 / 353 / 363       | 400 / 374 / 453       | 467 / 404 / 512       | 100% / 100% / 100%            |
| `banc-v3`       | candidate      | 77.1 / 75.4 / 85.9    | 99.7 / 105.6 / 106.1  | 105.7 / 120.4 / 115.6 | 110 / 124 / 117       | 100% / 100% / 100%            |
| `serve-fafb-v2` | baseline       | 331 / 380 / 406       | 496 / 499 / 511       | 527 / 635 / 620       | 641 / 670 / 686       | 100% / 100% / 100%            |
| `serve-fafb-v2` | candidate      | 160 / 135 / 161       | 174 / 168 / 178       | 247 / 183 / 213       | 311 / 210 / 238       | 100% / 100% / 100%            |

The gain is largest in `sugar-fafb`. Its trials start from rest, so the active
list grows throughout each trial, and the baseline copied the whole list each
time it grew (`np.concatenate`); the candidate appends in place. How much of
the gain that accounts for was not measured separately. The gain is smallest
under the heaviest input (`serve-fafb-v2`, 0.5 M spikes and 131 M synaptic
events per simulated second), where synaptic propagation, which this change
leaves as it was, is a larger share.

A sampling profile of the candidate shows where the time now goes (py-spy
0.4.4 at 250 Hz over 4 simulated s after a 1 s warm-up; shares of the samples
inside `lif.run`, not timings; records:
[FAFB](benchmarks/fly-neural/integrator/profile-candidate-serve-fafb-v2-pyspy.json),
[BANC](benchmarks/fly-neural/banc/integrator/profile-candidate-banc-v3-pr226-public-pyspy.json)):

| Phase of the candidate's step                     | `serve-fafb-v2` | `banc-v3-pr226` |
| ------------------------------------------------- | --------------: | --------------: |
| Integrate and threshold                           |           53.0% |           38.1% |
| Deliver: refractory mask and scatter              |           25.4% |           11.7% |
| Gather the spiking neurons' synapses              |           11.9% |           14.3% |
| Poisson input and kicks                           |            5.2% |           23.0% |
| Build and write back the working set, once a call |            3.0% |            4.5% |
| Spike bookkeeping, resets, other                  |            1.6% |            8.5% |

Integration is now about ten contiguous NumPy passes over the active set.
Fusing them into one would need a compiled kernel, the option deferred above.
Most of delivery's share is the refractory check (`_writable`, 11% on
`serve-fafb-v2`), which still gathers `last` and `ref` for every target of
every due delivery. Answering it from the working set is the next exact step;
it is not taken here. On `banc-v3-pr226` the Poisson draws themselves are a
fixed cost, because the random stream must not change. None of this is a
matrix product.

### Real-time, only as measured

By the rule fixed above (steady simulated s per wall s ≥ 1 and p99 window
latency ≤ the window):

- **Met:** `sugar-fafb` — FAFB v783 with Shiu et al.'s signs, the 20 sugar
  GRNs at 100 Hz, independent one-second trials from rest, one NumPy thread,
  on this Intel Xeon 2.3 GHz virtual machine: 1.74–1.81 simulated s per wall
  s, every trial done in at most 641 ms. The baseline averaged 2.8–3.4 s per
  trial, up to 4.1 s.
- **Not met:** `banc-v3-pr226` — PR 226's input on the public BANC graph. Its
  steady throughput exceeded the clock in every repetition (1.27–1.36), but
  p99 latency was 10.10 ms in the third, over the 10 ms window, and 0.5–1.25%
  of windows ran long (up to 21.6 ms). With the warm-up included it ran at
  1.13–1.22. This is not a real-time result, and it says nothing about the
  reviewed BANC bytes, PR 226's hosts, or either original's hardware.
- **Not met:** `banc-v3` (8.0 s per simulated s) and `serve-fafb-v2` (14.5 s).

### Eva, ECHO and the persistent runner

Nothing here ran on, read or wrote either original, their stores, backups or
hosts; every subject was a seeded research run on synthetic sensable input.
PR 226's persistent runner calls `lif.State`, `lif.run` and
`State.to_arrays`/`from_arrays`, whose interfaces, checkpoint format and
results this change leaves identical, so its paired checkpoints would resume
the same under either loop. When PR 226 is rebased onto this, its own
reset-and-resume comparison should be rerun on its research copies, as its
document already requires before any live use.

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
perf/run_sustained.sh /tmp/sustained f540d35
python perf/summarize_sustained.py ../docs/benchmarks/fly-neural/integrator/sustained/*.json ../docs/benchmarks/fly-neural/banc/integrator/sustained/*.json --out /tmp/sustained-summary.json
py-spy record -r 250 -f raw -o /tmp/pyspy.txt -- python perf/integrator_check.py sustained --impl candidate --workload serve-fafb-v2 --seconds 4 --warmup 1
python -m pytest -q
```

py-spy is not a project dependency; install it separately to repeat the
sampling profile. `perf/run_sustained.sh` is the protocol above as it ran for the committed
records: all 24 runs, one fresh process each, baseline first in the first and
third repetitions and candidate first in the second. Each record carries the
final-state and readout digests that the summary compares.

The negative control is the baseline with one line changed. In a scratch
worktree of f540d35, replace `np.add.at(state.g, tgt, w)` in `lif.run`'s
delivery with `np.add.at(state.g, tgt[::-1], w[::-1])`, commit it there without
pushing, and pass that commit to `equivalence --baseline`. The run must report
differences; if it reports none, the comparison is blind.
