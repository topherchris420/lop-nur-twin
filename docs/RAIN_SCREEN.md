# What should R.A.I.N. measure next?

**Decision record · 13 December 2026 · proposed for review**

The original [autonomy controller](../src/rain/autonomy/controller.ts) shows the model a list of designs, checks its proposal against a charter, registers a host definition, runs matched worlds and replays them. Its analyst reads the result after execution. [The observation audit](../src/bethesda/rain/observationAudit.ts) then asks which past samples would have distinguished those worlds. Neither step fixes a sparse readout for a future run.

We added an optional policy between observation and the researcher call. It fits a readout from an admitted primary panel, freezes one eligible target in the append-only trace and restricts the model to that proposal or a stop. The model can still inspect records. Normal validation, admission, preregistration, preflight, replay and submission remain mandatory. The host scores the frozen readout only after successful replay and admission. The next iteration rebuilds its choices from sealed records.

The controller uses the measurements that the Bethesda protocol already registers. **The freeze is a prospective analysis plan in the local trace.** It is not an independently timestamped registry certificate. It cannot collect a new metric, skip a guard, change the primary outcome or shorten a simulation. A new intervention, seed panel or sensor needs its own reviewed authorization. The separate numerical compiler, generated discovery families, live city, Eva, ECHO and Blacksite stay outside this policy.

## Try it

Use a configured local model and an isolated research directory. Inspect the charter and preview the selected actions. A dry run has no new measurements to learn from.

```sh
bun install --frozen-lockfile
bun run rain:autonomous -- --charter --dir .rain-research
bun run rain:autonomous -- --evidence --dry-run --iterations 3 --dir .rain-research
```

For a live session, follow the [existing charter review](RAIN_LAB_BETHESDA.md#the-charter-a-persons-approval-given-in-advance). After authorization, run the following commands.

```sh
bun run rain:autonomous -- --evidence --json --dir .rain-research
bun run rain:autonomous -- --verify --dir .rain-research
```

In **Registry / Archive**, replay a completed Bethesda record. Open **Observation audit** and **Design the next observation**. Switch between one and two readings, expand a rival to see contrary seeds and compare candidate times. The preview cannot execute anything. It refuses to fit the reserved replication seeds. **Inspect the scripted study** opens a separate recorded comparison, including each pilot, held-out deltas, unresolved profiles, competing designs and the next action.

## What changes a decision

The four host-written profiles test different predictions about two selected readings. James predicts only the primary response, Jasmine neither, Luca only the alternative and Elena both. They are interpretations of simulator behavior. They do not represent four independent model calls. A contrary pair weakens a prediction, and disagreement remains visible. A missing channel cannot prove a match.

1. A pilot uses the charter's default direction and primary seeds. The planner reads prior pilots only when their record digest, replay artifact receipt, registry admission, design and cohort guards agree. It withholds failed or insufficient panels. A complete run can leave the registered hypothesis inconclusive and still contain useful observations.
2. Enumerate all single readings and, at budget two, every primary and secondary combination. Twelve times and seven metrics give at most 948 schedules. Exclude readings missing on any training seed. A crossing uses the absolute paired difference at the operational [floor](../src/bethesda/rain/discrimination.ts). A count of three people, one vehicle or ten metres is a screening threshold. It is not calibrated to field observations.
3. Maximize separated pairs of predictions out of six. Break ties by correct minus incorrect known training channel labels against sustained changes, then earliest finish, then the audit order. A sustained change needs adjacent crossings in a single metric. Secondary truth covers any nonprimary metric. A short spike can fool a single reading.
4. Rank eligible actions by discrimination units divided by forward ticks plus scalar reads. A primary split distinguishes four pairs. When one profile fits every pilot seed, replication challenges it against three others. Otherwise use all separable pairs. This is a deterministic priority rule, not expected information in bits. Report the raw numerator, cost and time. A fresh pilot can displace a unanimous replication. Interleaved holdouts can retire their own designs but do not train or tune schedules.
5. The controller reserves a researcher and analyst call, charges the experiment's forward ticks and obeys the tighter session ceilings, deadline, stop and lock. Programmatic callers can lower the session tick cap or choose one reading via `planning`. The CLI selects two per held-out panel. Trace entries `screen-plan`, `screen-result` and `screen-inconclusive` supplement the normal authorization and replay receipts. A digest links the training source, exact target, schedule, rival predictions and result. Digests detect changes, not identity.

## Reproduce the comparison

Use Node 24.24.0 and Bun 1.3.11. Run from a clean checkout. To reconstruct the recorded version exactly, use commit `369e9a8181ef138b643436d2b2225377376ff707`. The study uses local scripted attestations and disposable registries, and prints the run directory on standard error. Keep output outside the checkout.

```sh
node scripts/run-ts.mjs scripts/rain-screen.ts > ../comparison.json
```

At the current revision, use the emitted directory in place of RUN_DIRECTORY to check both arms and extract their common treatment-minus-control grid. Run the fast rescoring tests without a model, registry or browser.

```sh
node scripts/run-ts.mjs scripts/rain-screen-grids.ts RUN_DIRECTORY > ../grids.json
bun run test:run -- scripts/rain-screen.test.ts src/bethesda/rain/discrimination.test.ts src/rain/autonomy/controller.test.ts
```

Compare design IDs, grid digests, schedules, counts and verdicts. Clocks, pathnames, run IDs and their enclosing digests vary between runs. The study includes no neural updates and demonstrates no change in model ability.

[Protocol](benchmarks/rain-screen/protocol.md) · [Eligibility amendment](benchmarks/rain-screen/amendment.md) · [First stopped session](benchmarks/rain-screen/incomplete-v1.json) · [Matched results](benchmarks/rain-screen/results.json) · [Paired grids](benchmarks/rain-screen/grids.json)

## What improved, and what did not

The first policy stopped after 17 of 22 experiments. It excluded complete but inconclusive pilots. We refused that comparison, recorded the [correction](benchmarks/rain-screen/amendment.md) after seeing lifecycle labels and reran both arms. This is an amended internal evaluation on public simulation seeds. It tests screening for **any sustained response** across seven metrics, a broader question than each experiment's registered directional claim.

Both arms ran all eleven default interventions on primary seeds 101, 202 and 303 and replication seeds 404, 505 and 606. Each spent 44 scripted calls, 198,000 forward ticks and 198,000 replay ticks across 22 experiments. Every matched observation grid and original verdict agreed. Elapsed time was 115.21 seconds for the original controller and 116.08 seconds with planning enabled on this machine. The fixed two-reading comparator reuses the original runs.

| Held-out result                         | Primary aggregate | Primary at +600 and +1200 | Planned readings and order |
| --------------------------------------- | ----------------: | ------------------------: | -------------------------: |
| Detected sustained responses of 26      |                13 |                        15 |                         21 |
| Definite misses                         |                13 |                        11 |                          3 |
| Abstentions on known positives          |                 0 |                         0 |                          2 |
| Unknown reference of 33                 |                 7 |                         7 |                          7 |
| Correct by experiment ten               |                 7 |                         8 |                          4 |
| Experiment with first true detection    |                 2 |                         2 |                          8 |
| Seconds to that record                  |              9.18 |                      9.18 |                      41.46 |
| Mean final read tick                    |              1200 |                      1200 |                        600 |
| Scalar values read per correct decision |             55.85 |                      8.80 |                       6.29 |

The primary endpoint gives no credit for unresolved pairs. The planner gained 8/33 correct decisions (24.2 percentage points) over the original and 6/33 over the fixed sparse comparator. Resampling the three replication seed blocks across all conditions gives an exploratory 95% percentile range of +18.2 to +36.4 points versus original. With only 27 ordered triples this spans the observed block extremes. Generalization remains open. Read counts cover the held-out decision alone. Training, simulation, replay and reference construction still use the full grid.

In X9, vehicles held missed all three sustained responses. Adding pedestrians leaving at +100 found all three. X4 missed two responses, X10 missed one and X6 withheld two decisions. X3, X8 and one X4 pair had incomplete reference data. There were **no verified negatives** in the simulated comparison. Specificity and a field false-alarm rate cannot be estimated. Zero-delta copies triggered 0/33 alerts, but a single artificial spike aligned to a selected tick triggered **33/33 false alarms**. Check every alert against the full trajectory.

A single profile fit all three sampled pairs in eight of eleven replications. The first such match came at experiment four (X3), where the sustained reference was unresolved. A profile can describe the two selected ticks and still miss a sustained change elsewhere, as X4 illustrates. The original policy does not adjudicate these four profiles.

**Experiment ordering hurt early detection.** A post hoc replay of the frozen readouts in original order gives nine correct by ten and the first detection at experiment two. Every pilot still precedes its replication. This isolates ordering on the matched grids, without another run or refitting. The evidence favors the broader readout on this diagnostic. It gives no reason to prefer the new scheduling rule under a short deadline. Keep the policy opt-in pending fresh seed blocks, genuine negative scenarios and a prospective comparison of ordering rules.

## Validation boundaries

The local R.A.I.N. suites passed 563 tests across 28 files, with 11 conditional skips. The independent rescoring suite checks grid hashes, paired verdicts, pilot-only selection, held-out decisions and the ordering analysis. The production build includes strict TypeScript checks, the bundle secret scan and entry-size checks. The browser test in `tools/rain-lab.mjs` exercises keyboard selection and the separate recorded study after replay. Building the optional Noeterra engine locally requires the Rust WebAssembly target.

Separately, `bun run rain:fly:verify` on the recorded Node 24.19.0 runtime found five archived fly mismatches. The same five failed on the clean pre-integration commit `5a2823bcb1757d35e36271dd99b8c49e5915c224`. The planner never touches those records. Keep this issue separate from the matched Bethesda comparison and from the recorded calibration and component ablation findings.
