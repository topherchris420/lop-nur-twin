# ECHO confidence audit

**Current result, December 13, 2026: exact archive replay failed.** The complete
Node 24.24.0 run matches all 144 archived legacy metric sets and all six rounded
reliability groups, but only 76 of 144 final state hashes. The
[primary v2 diagnostic export](benchmarks/fly-echo-calibration-v2/README.md) preserves
the 68 mismatches. `--verify` and `--replay-check` both return nonzero for this
export; no archived result was overwritten. The
[runtime investigation](research/echo-calibration-replay/README.md) records what
was tested and what remains unresolved.

The v2 replay reproduces all 144 complete trial records from the
[original v1 investigation](benchmarks/fly-echo-calibration-v1/README.md) exactly
under Node 24.24.0. The stronger verifier accepts their event identities,
populations, ordering and correctness relationships; the historical state mismatch
remains unresolved. Neither version is a successful exact archive replay.

The audit asks whether confidence in a concluded attribution is consistent with
its recorded correctness. It adds a versioned, reproducible diagnostic export to
the ECHO evaluation tooling. It leaves the simulator, controller, scorer,
registered experiments, archived reports, and replay hashes unchanged.

This is retrospective analysis of a deterministic simulator. It does not measure
animal behavior, hardware performance, consciousness, or an improved controller.
The reference is the 24-seed characterization in
[`benchmarks/fly-echo/report.json`](benchmarks/fly-echo/report.json), using
`digital-fly/9` and `echo-self-model/v3`. The registered ECHO-02 accuracy result,
0.919 versus 0.537, belongs to a different run and source revision described in
[`PROJECT_ECHO.md`](PROJECT_ECHO.md). These populations must not be combined.

## What already existed, and what the audit adds

`attributionMetrics` in `src/rain/scientific/flyEcho.ts` already calculates a
scalar Brier score. `reliability` in `flyEchoReport.ts` already calculates ECE.
The audit preserves both implementations and their outputs. Adding the same
names again would not resolve the interpretation and precision issues.

| Quantity                   | Legacy evaluation                                                                                                     | Versioned audit                                                                                                                                       |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attribution accuracy       | Includes scored changes without a confidence value; excludes `misleading_sense`                                       | Preserves this accuracy and also reports accuracy on the confidence-eligible population                                                               |
| Brier score                | A squared error between conclusion confidence and binary correctness, excluding missing confidence                    | Same target and exclusions; full precision, explicit event count, and per-trial archive comparison                                                    |
| ECE                        | Four confidence bins; rounds bin means and accuracies to four significant figures before aggregation, then rounds ECE | Same bins and eligible population; aggregates unrounded values and retains the exact legacy calculation for comparison                                |
| Signed confidence gap      | Not a named output                                                                                                    | Mean confidence minus accuracy on the same eligible population; positive means overconfidence under the existing scoring rule                         |
| Missing or excluded events | Recoverable from other outputs, with different metric denominators                                                    | Counts total, excluded, considered, eligible, missing confidence, missed changes, inquiries without a conclusion, and completed no-change conclusions |
| Event evidence             | Archived report retains rounded per-seed metrics and final state hashes                                               | Fresh deterministic replay exports every scored change, including raw confidence and correctness                                                      |

The current version tags are `echo-confidence-events/v2`,
`echo-confidence-audit/v2`, `echo-confidence-report/v2`, and
`echo-confidence-manifest/v2`. Version 2 adds protocol-derived event identity,
count and ordering checks, enforces the existing correctness rule, and
distinguishes a completed no-change conclusion from an unfinished inquiry.
A future change to these semantics needs a new version and a separate output
directory. Existing ECHO versions remain unchanged.

The original v1 export and the Node 22 subset remain investigation records.
Their schema and verifier are pinned to each export's `source.commit`; verify
them from those producing revisions. The v2 verifier deliberately does not
reinterpret those files under the stronger event contract.

## Probability and population semantics

`scoreChanges` pairs a known change with the first inquiry noticed within six
seconds and then with that inquiry's conclusion. A confidence value is the
probability attached to the chosen explanation. The audit evaluates that scalar
against the existing binary correctness rule. It does **not** reconstruct a
multiclass probability vector or claim a multiclass Brier score.

Every observation is validated before exclusions: probability must be `null` or a
finite number in `[0, 1]`, and correctness must be boolean. Missing conclusions
cannot acquire invented probabilities. The answer `none` has two meanings in
the original scorer: a noticed inquiry that never concluded, with `latencyS: null`,
or a completed explanation of no change, with a finite conclusion latency.
The latter may carry a confidence and enters confidence metrics when it does.
The report counts these cases separately. `misleading_sense` is excluded to match the
legacy evaluator. Other observations with `null` confidence remain in overall
accuracy but do not enter confidence metrics. Undefined metrics are `null`, not
zero error.

The inherited obstacle rule requires particular care: a missed obstacle can be
counted as correct because the fly did not blame its body. That event has no
confidence. The audit preserves the rule and displays both accuracies so the
difference remains visible; it does not silently reinterpret the original claim.

For the eligible events, with confidence `p`, correctness `y` in `{0, 1}`, and
count `N`, the metrics are:

- Brier: `sum((p - y)^2) / N`.
- Signed confidence gap: `mean(p) - mean(y)`.
- ECE: `sum(n_bin / N * abs(mean(p_bin) - mean(y_bin)))`.

The bins are `[0, 0.7)`, `[0.7, 0.9)`, `[0.9, 0.97)`, and `[0.97, 1]`.
Every valid confidence belongs to exactly one bin. Bin means, accuracies, counts,
and signed gaps are included so cancellation is visible. ECE depends on the bin
choice; a zero signed gap alone is not proof of calibration. JSON keeps floating
point results without deliberate rounding; Markdown rounds only for display.

Group metrics pool scored changes across the selected seeds. They are not means
of the archived, rounded per-seed metrics. Both per-trial and pooled metrics are
exported. Changes within a seed are dependent, so the report makes no
independence-based significance claim and supplies no unsupported confidence
interval. Repeated observation of the same seed is a reproducibility check, not
an additional independent sample.

## Run and verify

Run from the repository root with installed dependencies and the supported Node
runtime. Commit source changes before replaying: the command requires a clean
working tree so its source revision is meaningful.

`bun run echo:calibration --` exposes the same options. The command uses the
existing Node TypeScript runner so replay keeps the legacy execution path.

```sh
node scripts/run-ts.mjs scripts/echo-calibration.ts --replay --output /tmp/echo-confidence-new
node scripts/run-ts.mjs scripts/echo-calibration.ts --verify /tmp/echo-confidence-new
node scripts/run-ts.mjs scripts/echo-calibration.ts --replay-check /tmp/echo-confidence-new
```

The default design replays the first 24 archived development seeds and all 24
archived evaluation seeds, for `full`, `motion_gated`, and `no_metacognition`:
144 attribution trials. It does not rerun the much larger impairment, retention,
and busy-fly characterization. Arms use paired seeds and the unchanged
attribution salt. The held-out label identifies the archived condition set; these
already examined seeds are not a new holdout for this analysis.

A smaller diagnostic run uses an explicit prefix of the same seed domain:

```sh
node scripts/run-ts.mjs scripts/echo-calibration.ts --replay --output /tmp/echo-confidence-smoke --cells development --arms full,motion_gated --seeds 2
```

Output directories must be new, and their parent must already exist. The command
refuses to overwrite any directory, including an archived result. Every export
contains:

- `events.json`: run selection, source commit and runtime, source-file hashes,
  pinned reference-report checksum, unchanged legacy per-trial metrics and
  final state hashes, and raw scored observations.
- `report.json`: independently recomputed per-trial and pooled metrics,
  reliability bins, archive agreement, provenance, and interpretation limits.
- `README.md`: a readable report with population counts, both accuracy
  denominators, confidence metrics, bin detail, and the next research decision.
- `manifest.json`: SHA-256 hashes for the three files above.

`--verify` is inexpensive and offline. It validates the event schema and finite
values, rebuilds the seeded perturbation schedule to require every scored change
exactly once in its original order, and enforces the existing cause/answer
correctness rule. This rebuild uses the experiment's schedule generator and
scorer without running a fly. It also checks seed pairing and the exact archived seed prefixes, checks source
and reference hashes, recalculates metrics and Markdown, and compares final state
hashes and the complete legacy metric sets with the original report. Per-event
accuracy, Brier, and missed counts must also agree with each trial's stored legacy
metrics. For a complete 24-seed group, the original rounded reliability bins and
ECE must match too; a subset explicitly cannot claim this group-level agreement.

`--replay-check` additionally resimulates every recorded trial and compares all
exported scored changes, metrics, and final state hashes exactly. This addresses
the limit of file checksums: a hash manifest alone is neither an authorship
signature nor proof that the events arose from the simulator. A modified record
with recomputed hashes must still satisfy the arithmetic, archived results, and,
when requested, fresh replay.

Archive agreement is a required gate: if it fails, `--replay-check` stops before
resimulation. The attached runtime investigation uses a separately retained
diagnostic script to examine fresh-event repeatability without representing that
diagnostic as a successful archive check.

The existing transitive simulator-source digest must match the legacy report
before replay. The export also pins the audit implementation, its runner,
dependencies lockfile, and the simulator's source files, including its imported
JSON data. Verify an older export from its recorded source revision if these
files have since changed. The source commit is the code revision before adding
the generated evidence, so the evidence commit itself will have a different hash.

## Decisions this supports

The report identifies confidence strata where mistakes concentrate, whether
missing confidence changes the apparent accuracy, and whether the direction of
miscalibration differs across arms or conditions. A smaller signed gap or ECE in
this replay is a description of the same evidence, not proof of a better model.

If a controller or calibrator is changed later, keep fitting and threshold choices
inside a separate development protocol, predeclare the new evaluation, and use
new evaluation seeds. The current audit supplies the measurements and a testable
record; it does not fit a calibrator or tune the controller on these results.
