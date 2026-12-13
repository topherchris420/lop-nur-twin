# The wall test and the observation audit

**A single three-hour reading separated all nine changed pairs. It still missed a fly when we tested how the reading was chosen.**

Open **The wall test** from the field guide or go to `/collision-lab`.
At the first marked disagreement, change **At the wall** to **1.5 mm back**,
then to **From inside**. The point on the wall stays fixed. The last case
asks whether a body already inside a solid can get out.

Under **Paired trials**, toggle **With all seeds** and **Without 308**.
Follow row 308. The old run first entered a building at hour 89.238.
At hours 78–81 both runs recorded zero seconds inside. At hours 87–90
the old run recorded 2,744 seconds inside and the repaired run recorded zero.
The two flies ate the same number of meals over the full 96 hours.
[Read the old record](../../benchmarks/echo-collision/2026-11-03/flies/control-308.jsonl)
and [its paired repair](../../benchmarks/echo-collision/2026-11-03/flies/repaired-308.jsonl).

## What is being measured

The page keeps three kinds of evidence separate.

- [ECHO’s field guide](../../FIELD_GUIDE.md) shows the individual fly’s recorded
  exit. The lab never advances or edits that fly.
- The [paired study](../../benchmarks/echo-collision/2026-11-03/README.md)
  has independent research flies on seeds 301–312 under two engine versions.
  The [claims reader](../../../scripts/claims/bound/collision.ts) checks seed,
  filename, entry count and the sequence of 32 three-hour periods in each arm.
  Nine pairs differed on at least one interval reading. Three tied throughout.
  The total meal count alone tied on two of the nine, seeds 307 and 308.
- [New movement tests](../../../src/guide/collision/probes.ts) use the seven
  mapped building outlines named by the trials. These controlled comparisons
  isolate one possible error in using a ray as a movement rule. They do not
  replay the old engine or reconstruct a missing part of ECHO’s trajectory.

### Movement experiment

For each of 54 edges, place stations at fractions `k / (density + 1)`, excluding
vertices. The 7, 31 and 63 point grids are nested. Each prism is isolated
from other buildings, terrain, roofs and ground. A 3 mm perpendicular step
starts either just outside the wall, 1.5 mm outside it, or 1.5 mm inside
and facing out. Bisection using the simulator’s occupancy predicate locates
the outside bracket in the first case. An ambiguous bracket is excluded
from both denominators. No stations were excluded in this snapshot.

The contract blocks an entry and allows an exit. Compare a rule that stops
on any ray hit with the [existing movement sweep](../../../src/bethesda/fly/world.ts).
The reference and sweep share the simulator’s solid geometry. Agreement
checks internal consistency, with no external ground truth.

| Starting point            | Stations per edge | Steps | Ray rule errors | Sweep errors |
| ------------------------- | ----------------: | ----: | --------------: | -----------: |
| Outside bracket           |                 7 |   378 |              62 |            0 |
| Outside bracket           |                31 | 1,674 |             279 |            0 |
| Outside bracket           |                63 | 3,402 |             570 |            0 |
| 1.5 mm outside            |                31 | 1,674 |               0 |            0 |
| 1.5 mm inside, facing out |                31 | 1,674 |           1,674 |            0 |

The outbound row counts incorrect stops. The ray correctly reports a visible
surface. The error is treating that hit as a prohibition on leaving.
The sites were selected because an entry had already been observed. These
counts cannot estimate a citywide or real-world collision rate. Last-place
rounding can affect results near a wall. Keep the runtime and source snapshot
with a reproduction.

**Save probe data** exports full precision inputs, decisions, station counts
and source digests. The trial digest covers the files the reader consults
when selecting the 12 pairs. The map is © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).
**Verify a file** selects a known local design, recomputes the entire scan
and compares the serialized output. Even changed whitespace fails the check.
This verifies reproducibility in this build. It cannot establish authorship.

### Choosing a measurement schedule

For every metric and sample time, mark the seeds where the two arms differ
at stored precision. The [planner](../../../src/bethesda/rain/witnessPlan.ts)
finds the fewest readings whose union covers every marked seed at least once.
It retains the best coverage for each useful budget. With equal coverage and
cost it prefers the earliest finish, then uses stable traversal order.
The dynamic program has at most 4,096 coverage states for 12 seeds and accepts
at most 256 readings. Missing comparisons remain unknown.

The study has 64 candidate readings, two metrics across 32 periods. Seconds
inside during hours 87–90 was the earliest single reading to distinguish all
nine changed pairs. For each held-out seed, remove its column **before**
deduplicating readings, solve again, and score on the omitted pair alone.
Eight of the nine differing pairs were distinguished. Without 308, the
earliest one-reading solution ended at hour 81. Choosing the schedule after
seeing every outcome would have hidden that failure.

A single measured difference can be tiny, incidental or unrelated to the
primary hypothesis. This optimization does not preserve effect sizes or
establish statistical significance. Keep the full sampling protocol.
A prospective test could freeze a candidate schedule before fresh matched
runs, collect the full series, then compare what each would have missed.

### Inside R.A.I.N. Lab

In Bethesda’s [Registry](../../RAIN_LAB_BETHESDA.md#observation-audit), use
**Verify by replay (no model)** on a completed paired record. Expand
**Observation audit**. The same planner operates on seven recorded metrics
at relative ticks. Cohort readings with fewer than five people are unknown.
The [window analysis](../../../src/bethesda/rain/observationAudit.ts) separately
re-aggregates each eligible prefix from tick 300, then applies the existing
scoring criteria. The full window must reproduce the original status and
primary mean. Stability here means the last uninterrupted stretch of equal
statuses among the tested cutoffs. It cannot justify stopping a future run early.

The export includes the source record SHA-256, candidate differences,
coverage by budget, all held-out schedules and the cutoff results. It is
a derived diagnostic. Keep the sealed record for independent replay. The
audit has no path to authorize a run, alter a verdict or write to the registry.

## Where REA informed the design

SRI’s [division announcement](https://www.sri.com/press/story/sri-announces-its-newest-division-the-future-concepts-division-and-a-renewed-focus-for-the-parc-campus-that-draws-on-its-heritage/)
describes the PARC connection. We used [REA](https://github.com/morluto/rea)
7.1.0 on four public SRI descriptions. These are independent implementations.
No SRI product internals, private interfaces, proprietary algorithms or
product performance were observed. SRI and PARC have no role in this study.

| Public description                                                                                               | Idea observed                                                      | Application here                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [MakeSim](https://www.sri.com/fcd_technology/makesim/)                                                           | Map local constraints and detail lost at process resolution        | Show each station and refine sampling without losing earlier stations.                        |
| [MOXI](https://www.sri.com/fcd_technology/iiot-system-analytics/)                                                | Diagnose an anomaly over a selected interval                       | Compare the same location under three starting conditions and isolate a late entry.           |
| [Cyber-physical modeling](https://www.sri.com/fcd_technology/modeling-and-simulation-of-cyber-physical-systems/) | Construct a faulty variant from a nominal model                    | Substitute the ray decision in a bounded comparison while leaving the movement engine intact. |
| [JR East pilot](https://www.sri.com/fcd_technology/improving-railway-efficiency-with-iiot-system-analytics/)     | Start with available measurements and build a dashboard for review | Link a paired interval, its trial row and its building.                                       |

The minimum schedule search, omitted-seed tests and cutoff analysis are our
own design. [Evidence summary](evidence-summary.json) keeps REA record IDs,
capture limits and SHA-256 hashes of the selected accessible names in UTF-8.
The summaries describe what to look for if text or node IDs change. Raw page
captures and browser session data stay out of the repository.

For reproduction, use a fresh Chromium profile under your control with a
loopback debugging endpoint. Allow only the main document at the listed SRI
origin. For each page above, load the page, select its target from the list,
and use a distinct local output file. The captured sessions were attach-limited
and policy-filtered. Each bundle imported as one record with zero unknown
revisions. A successful import validates the bundle format only.

```sh
endpoint=http://127.0.0.1:9367
origin=https://www.sri.com
rea list-browser-targets "$endpoint" --allowed-origins "$origin" --json
rea inspect-web-page --detail complete "$endpoint" "$target" \
  --allowed-origins "$origin" --include-accessibility-text \
  --evidence_output "$output" --json
rea evidence-import "$output" --json
```

## Reproduce locally

From the repository root after [setup](../../../README.md), start the app with
`bun run dev` or run the following offline checks.

```sh
node scripts/run-ts.mjs scripts/observation-audit.ts --collision
node scripts/run-ts.mjs scripts/observation-audit.ts \
  docs/benchmarks/rain-discovery-validation/records/BX-86501be0327e-Rmv1ugddl1.json
node scripts/run-ts.mjs scripts/observation-audit.ts --chromium path/to/browser-record.json
npx vitest run scripts/collision-archive.test.ts src/bethesda/rain/witnessPlan.test.ts src/bethesda/rain/run.test.ts
```

The last replay command runs the repository verifier on an offline blank
page with Puppeteer. Set `PUPPETEER_EXECUTABLE_PATH` to the browser version
that created the record when needed. A Chrome 156 export verified in Chrome
156, while Node 24 and Chrome 157 rejected arm hashes. At tick 200 on seed
101 one position differed by one floating-point step between Chrome 156
and Node. Strict replay stops on any discrepancy. Check the original record,
build and engine version before interpreting a mismatch.
