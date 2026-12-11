# Persistent BANC control on the reviewed v888 export

Offline research review for Christopher Woodyard, December 11, 2026.

The exact [PR 251 integrator](https://github.com/topherchris420/lop-nur-twin/pull/251) was exercised inside the [PR 226 controller](https://github.com/topherchris420/lop-nur-twin/pull/226) on a shared Intel Xeon Platinum 8573C research machine. Both source gzip files matched the repository pins. Two independent imports produced the same ten compiled arrays and persistent model pin. The graph has 158,262 neurons, 3,037,361 directed pairs and 23,556,214 counted synapses.

## Sustained 10 ms windows

Each row below is a fresh process. Each repetition contains 1,000 windows. The first 200 are warm-up. A qualifying implementation must run at least at clock speed and complete its p99 window within 10 ms in every repetition. Ratios are candidate steady throughput divided by baseline steady throughput for that repetition.

| Path | Rep | Baseline sim s/wall s | Candidate sim s/wall s | Speedup | Baseline p99 ms | Candidate p99 ms | Candidate over 10 ms / 800 | Candidate max ms | Gate |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| pr251-workload | 1 | 0.247 | 0.813 | 3.30× | 64.562 | 20.200 | 798 | 36.392 | Miss |
| pr251-workload | 2 | 0.244 | 0.718 | 2.94× | 69.495 | 28.877 | 800 | 97.230 | Miss |
| pr251-workload | 3 | 0.237 | 0.733 | 3.10× | 56.953 | 27.469 | 800 | 93.238 | Miss |
| persistent-step | 1 | 0.224 | 0.634 | 2.83× | 67.494 | 42.410 | 800 | 62.299 | Miss |
| persistent-step | 2 | 0.222 | 0.698 | 3.15× | 74.497 | 28.542 | 800 | 44.545 | Miss |
| persistent-step | 3 | 0.224 | 0.643 | 2.87× | 61.610 | 35.035 | 800 | 58.763 | Miss |

Mean paired speedup was 3.11× in the PR 251 timing path and 2.95× through the actual persistent Brain.step method. Every candidate repetition exceeded 10 ms at p99. All 2,400 steady windows through the persistent controller exceeded their individual deadlines on this machine. Every repetition within each path reached matching final neural-state and readout digests. The PR 251 path also matched every window’s counts digest. The two paths use distinct seeded streams. Each times mapping, integration and decoding under repeated food contact and 0.25 m/s airflow. Body scheduling, IPC and checkpoint I/O were outside these timed windows. The original public-graph result was 3.34× with one candidate p99 of 10.10 ms on different hardware.

## Exact replay

| Workload | Simulated time | Windows | Ordered spikes | Cross-restores |
|---|---:|---:|---:|---|
| banc-v3-pr226 | 5.0 s | 500 | 252,232 | Both directions matched |
| banc-v3 | 5.0 s | 500 | 1,470,531 | Both directions matched |

At each 10 ms boundary the original and candidate matched every checkpoint array by bytes, each logged spike in order, population counts and decisions. Both implementations loaded the other's checkpoint halfway through and stayed identical. An in-memory reversal of delivery summation triggered the comparator in window one. Eleven conductances and twelve membrane voltages differed, even while the spikes and decisions still agreed.

| Research body | Body ticks | Neural steps | Fresh-process comparison |
|---|---:|---:|---|
| garden | 2 | 100,000 | Full runs, midpoints, candidate self-resume and both cross-version restores matched |
| city | 20 | 19,900 | Full runs, midpoints, candidate self-resume and both cross-version restores matched |

The garden fixture has a deterministic local ID and birth time and starts without an acquired sidecar. The city fixture is a seeded plasticity-era life. Comparisons cover body state, sensory history, decoder history, pending deliveries, refractory clocks, membrane and conductance values, active order and RNG state. Each city body seal and neural binding was verified before comparing simulation state across save histories.

## Behavior controls

Two paired research seeds per condition, ten consecutive 20 ms windows per seed. Each condition starts from rest. All 14 original/candidate pairs produced identical readouts and final-state digests. Readout counts describe correlated windows in a simulation.

| Stimulus | Escape windows | Feed windows | Active descending cells at last window, by seed |
|---|---:|---:|---|
| quiet | 0/20 | 0/20 | 0, 0 |
| airflow | 0/20 | 0/20 | 11, 9 |
| food_only | 0/20 | 0/20 | 6, 6 |
| food | 0/20 | 0/20 | 19, 17 |
| stationary | 20/20 | 0/20 | 12, 12 |
| size_matched | 18/20 | 0/20 | 16, 13 |
| expanding | 18/20 | 0/20 | 16, 15 |

Visual input elicited escape signals. Food alone activated six distinct descending neurons in the final trailing window in each seed, repeating that observation from PR 226, and triggered no feeding windows. Stationary and zero-expansion controls also elicited escape. PR 226 describes an earlier 10/10 result but omits its exact seed and full stimulus time series. This run used an explicit matched ramp and controls from the prior offline benchmark; it is a new test of the reported behavior.

## Refractory-mask cost

On a separate candidate replay after two seconds of warm-up, _writable took 0.432 s out of 4.123 s in the profiled integrator (10.5%). Its 99,857 calls included 19,857 delivery batches with 2,279,710 target entries and 80,000 Poisson masks, 26,016 of which were empty. The mask rejected 53,962 synaptic targets and 720 Poisson entries. Counts came from a separate instrumented replay with the same final trajectory.

The isolated prototype caches the first writable step in a dense int64 array and updates it on each spike. It includes the cost of rebuilding the cache at each request and of updating fired neurons. It uses last + max(ref, 1) so that zero-refractory neurons still reject writes on their firing step. The cache adds 1,266,096 bytes before temporaries. The controller exercised in the main validation retains the exact PR 251 source.

| Diagnostic repetition | Original mean ms | Dense-cache mean ms | Mean-time speed ratio | Original p99 ms | Dense-cache p99 ms |
|---|---:|---:|---:|---:|---:|
| 1 | 12.277 | 11.312 | 1.085× | 18.270 | 13.424 |
| 2 | 11.817 | 11.572 | 1.021× | 24.370 | 18.059 |
| 3 | 11.196 | 11.212 | 0.999× | 15.123 | 18.626 |

The dense cache reduced mean window time in two of three pairs. Its p99 exceeded 10 ms in all three, and worsened in the third pair. These exploratory pairs used 200 steady windows after 200 warm-up windows per run. All six matched every readout digest and final-state digest. They concern the measured seed and stimulus. The 800-window qualification runs above use the original PR 251 code.

## Review and reproduction

- The baseline and candidate Python neural suites each passed all 172 tests, including the saved Brian 2 conformance fixture. The repository's Bun build passed. A one-byte mutation of a same-size source gzip was refused before compilation.
- The tested patch applied cleanly to the PR 226 head. The only runtime source it changes is fly-neural/fly_neural/lif.py. Other additions are offline validation code and reproduction instructions. See [reproduction instructions](../../../../REVIEWED_BANC_INTEGRATOR_REPLAY.md) and the accompanying JSON records.
- Baseline commit `9edc52d5f4372270b97a56a6df5104fb60ff6624`. Candidate origin `e21dd4d89e7b26e26bcbd78b2f973d61bec5eb9a`. Integrated Git blob `1b1ed053c564d1755c10f1811404b1f203481ad2`. Model pin `e71bf27b8321814e26f2e13b1bd8f4d7d32ff2646da7effbfd3943ef26a04f59`.
- Python 3.12.16 on Linux x86-64, NumPy 2.4.6, Polars 2.1.0, one numerical thread. CPU scheduling on this shared machine affects tail latency. An original-host latency claim would also require representative host contention, IPC, body scheduling and checkpoint storage. Neither original individual's history nor either production environment was accessed.
- BANC v888 from FlyWire Codex, Bates et al. (2026), [paper](https://doi.org/10.1038/s41586-026-10735-w), [dataset](https://doi.org/10.7910/DVN/7WTH1N), CC BY 4.0. The machine-readable provenance includes both reviewed file hashes. The review contains no raw tables or body stores.
