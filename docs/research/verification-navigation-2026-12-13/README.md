# Draft review of the Lop Nur Twin verification and navigation work

[Verification index](INDEX.md) · [Changed implementation files](changed-files.json)

> **Inventory scope:** `changed-files.json` covers the 128 implementation paths changed between the baseline and the packaged source snapshot, including preserved concurrent decision-highlights work. This README and the other report-package files were added afterward and are excluded from that implementation inventory.

**Review date: December 13, 2026. Concurrent GitHub changes are preserved. The
current source is `c737a464`; four phase PRs were externally merged, and #262
remains a draft. The current source passes its remote production/type-build
container job and all nine focused tablet/menu checks. Its full CI remains in
progress. Earlier local and CI failures remain recorded. This evidence is prepared
for a separate report review draft.**

The current implementation snapshot is **`c737a464c0e2f0330d3c3d44c9e8bb112775cab5`**,
source tree **`8c50af4198e40d5c9a31061fbd21d543bc5d548b`**, checked out cleanly in
`lop-nur-claims` for report preparation. It is the observed head of Worlds PR
#262. A fresh snapshot at **20:05:38 UTC** records #257, #258, #259, and #261 as
merged, and #262 as open and draft. **This task did not issue those merges or the
concurrent Worlds commits.** The report will be proposed separately against the
Worlds branch, without overwriting its concurrent changes or assigning a report
PR number before creation.

Compared with earlier published head `f729dd4`, the current source changes
**12 paths**: it includes concurrent decision-highlights work, the independently
applied 899 px compact-toolbar breakpoint, and a smaller-screen label adjustment
from `md` to `lg`. The baseline-to-current implementation inventory is **128
paths**, including that concurrent work. The local CSS diagnostic commit
`af7af0a`, tree `5689a014d1b75388910c31a11d462b437f430778`, was **not published**;
its checks cannot be treated as exact-current-source checks.

The completed verification evidence below retains its producing source. The
pre-concurrency local source `f80bf2c352e471462d052c8e861d6f82801e879b`, tree
`55caaefa414b411d978de190fcd7405df5d72aa6`, was published as
`f729dd4756e1df4b838713767477fab157c66859`. All comparisons retain baseline
`5a2823bcb1757d35e36271dd99b8c49e5915c224`. See the
[current publication state](evidence/final-concurrent-publication-state.json)
and [concurrent source delta](evidence/final-concurrent-source-delta.json).

The current source has a successful frozen-Bun **production and strict TypeScript
build** in container job `151217201170`, run `49157092164`. Its actual Actions
checkout `e5ac5ece7e20bf3b8a83c1b9892b4fc243bded51` has the exact tree of
`c737a464`. Validators, asset scans, the static index, and nginx checks complete;
the image is not published. This current-source success is independent of the
two failed local `af7af0a` build attempts.

Five requested standalone commands now pass on clean `f80bf2c`: the exit figure,
claims, R.A.I.N. discovery record, model history, and all 48 Rust tests.
The earlier clean `aa0febb` source passed those five requested standalone commands,
including all 48 Rust tests, and is the producing source of the completed local
full check.
The normal production WebGL navigation gate passed **48 of 48 assertions** on clean
`8c01aaaf882979ceb2b6e18023d4c224c2f51f0e`, tree
`d7ce7e254a6ccb5773236803898661ab99bb6c7e`, as did the full production build.
The only diff from that tested source to `aa0febb` is two added `.dockerignore`
lines that include required schema imports in the container build context.
Those earlier build/browser receipts retain their actual revision labels.
The scalar-corrected final source also has a successful **remote production and
strict TypeScript build**, recorded by container job `151207194412` at published
PR head `f729dd4`. Its actual PR merge checkout, `b361f37`, has the exact tree of
both that published head and local `f80bf2c`.
The subsequent `aa0febb` to `f80bf2c` delta consists of nine claims schema, checker,
test, and generated-document files. It changes no UI, calibration, ablation, or
application runtime source. The scalar correction has been propagated to all five published
draft branches, with clean claims checks at each resulting phase source.

The `aa0febb` aggregate `bun run check` **completed with exit 1**. Formatting and
all **19 lint batches covering 1,171 configured paths** passed. Vitest reported
**263 of 264 test files and 2,917 of 2,924 tests passed**, with one unhandled
SIGKILL worker error in `src/bethesda/life/organism.test.ts`. No assertion failure
was reported; the cause of the termination is unconfirmed. The command stopped
before its evidence and build stages. Separate clean `f80bf2c` commands pass all
**37 evidence rules** and the complete production/type build.

The final-source remote main validation job independently **passes all 264 test
files and 2,926 tests**, the evidence checks, model history, and production/type
build. Its actual `b361f37` checkout has the same tree as `f80bf2c` and `f729dd4`.
This remote success is retained alongside the failed local execution. Earlier lint
interruptions and browser failures remain recorded. The phase 3 raw ablation
replay and all nine jobs in its main CI run succeeded. Both corrected phase 4
and phase 5 Docker jobs succeeded after the first job exposed omitted
`docs/interop` schema imports. The full workflow `49153739937` subsequently
**failed** in its broad browser/routes job: the Worlds gate passed 48/48, but
the existing route gate passed **182/183 checks**, finding an overlap between
the top bar and telemetry at tablet size. The successful main validation and
Worlds gates do not cover that failed layout assertion. The current `c737a464`
source independently contains a responsive correction and passes **9/9 targeted
tablet/menu checks**. The original overlap predicate now passes, with
**157.984375 px** between the telemetry’s right edge and the toolbar’s left edge.
The unpublished local `af7af0a` diagnostics remain separate. Earlier snapshots retain their own revisions. A fresh comparison finds
all **2,000 protected files byte-identical at current source `c737a464`**, with
zero changed or missing paths. The claims v2 and scientific evidence files are
unchanged by the recorded 12-path concurrent delta; earlier verification outcomes
are not relabeled as executions of the new tree.

The principal result is stronger traceability and more explicit limits. More
claims can be recomputed, the calibration audit rejects altered event populations,
and the component study reports coverage alongside conditional error. The work
retains the failed exact calibration replay and the ablation's substantial
withholding.

## Claims: complete classification with remaining evidence gaps

The unchanged numeric counting rule still finds **349 numeric occurrences** in the
register. These are occurrences, including repeated values in the summary, rather
than 349 independent hypotheses. The baseline recomputed 246. The new bindings
recompute **309**, converting **63 of the original 103 gaps**. All 103 original gaps
remain individually traceable in the checksum-pinned baseline receipt.

| Verification kind        | Numeric occurrences | Meaning                                                                                                             |
| :----------------------- | ------------------: | :------------------------------------------------------------------------------------------------------------------ |
| `script-derived`         |                 309 | A named computation reconstructs the displayed value from committed records or repository source.                   |
| `external-source-locked` |                  36 | A committed citation, checksum, and quoted context are pinned; scientific support has a separate resolution status. |
| `prose-only`             |                   4 | Explicit contextual identifiers counted by the original rule, rather than unsupported empirical values.             |
| Total                    |                 349 | The denominator is unchanged.                                                                                       |

The **25 register entries** and the **349 numeric occurrences** are separate
classification populations. The recorded `aa0febb` revision gives each numeric
occurrence a scalar kind, but its entry-level `verification_kind` is a set-like
array. The v2 correction at isolated claims commit
`4277c29a1819faea9cef47c2eec68edd4910e8b7`, tree
`ba0f14c16044e5e60748660df4ced957e5bca9ac`, makes the entry field literally one of
the three requested strings. It retains the complete mixed-kind set under
`verification_kinds`, with an explicit scope and reason. That correction is not
included in the earlier `aa0febb` receipts. It is included in the scalar-corrected
`f80bf2c` source and each published phase branch, with passing clean claims checks.
The current `c737a464` concurrent-source delta retains those exact claims files.

The v2 entry rule concerns numeric results, parameters, and thresholds. An entry
is `external-source-locked` if any such value is source-locked; otherwise it is
`script-derived` when all those values are rebuilt. `prose-only` is reserved for
an entirely contextual or narrative entry. Validated contextual identifiers
remain counted in the atomic inventory but do not lower an entry's scalar kind.

| Verification kind        | Entries under the v2 rule | Numeric occurrences |
| :----------------------- | ------------------------: | ------------------: |
| `script-derived`         |                        16 |                 309 |
| `external-source-locked` |                         9 |                  36 |
| `prose-only`             |                         0 |                   4 |
| Total                    |                        25 |                 349 |

The entry totals are verified at `f80bf2c`; the claims files are unchanged in `c737a464`. They must not be reported
as 16 recomputed quantities or as 309 independently classified register entries.
Scientific outcome, provenance kind, and unresolved verification status remain
separate. A bound negative result stays negative. The recorded checker reports
**120 of 120 bindings holding**, drawn from 104 record files. README coverage
remains **22 of 41** quantities; unbound README quantities are outside the
register's classification contract.

The four numeric prose-only cases are issue identifier 162, publication year 2024,
the digit in the name Brian 2, and the reference to Claim 24. None is a numerical
research result relabeled to increase coverage.

**Forty occurrences remain outside script-derived coverage. Twenty-nine remain
explicitly unresolved**, all within the source-locked bucket. The other seven
source-locked occurrences are declared setup or method parameters. The unresolved
items require specific evidence or scope clarification:

- Twenty-four occurrences concern original ECHO checkpoint chains, replay ledgers,
  the historical exit event, or the first-meal memory graph. The required original
  archives are absent from the local tree. A committed narrative cannot prove
  byte-exact replay, including the reported interval from checkpoint #2,566 through
  #2,927.
- Claim 16 retains three unresolved occurrences. Its near-zero learning statement
  needs an explicit statistic, split, and tolerance: the citation says within
  plus or minus 0.001, while held-out per-subject values include magnitudes above
  0.004. Its 25 to 45 times real-time cost omits the source's selected-readout
  exception; all held-out non-baseline ratios span approximately 7.54 to 44.61.
- Claim 23 retains two unresolved occurrences in the 20 to 28 times speed claim.
  The exact timing record, machine, scope, and rounding are not linked. The nearby
  35 to 46 ms statement alone implies about 21.7 to 28.6 times and cannot establish
  the stated lower bound.

The guard rejects invalid or missing classifications, stale generated summaries,
source checksum changes, occurrence reassignment, and derived-value drift. The
targeted claims and documentation suite passed 28 tests. The earlier standalone claims
command passed on clean `aa0febb`, with source tree and before/after cleanliness
recorded. The later clean `f80bf2c` check also passes and reports both entry and
quantity counts. Earlier standalone and aggregate-step receipts remain available. Both
the aggregate command and CI now run claims verification before the long suites.

For the v2 scalar correction, **30 focused tests across three files** and **six
actual CLI mutation cases** passed in the working tree that prepared the isolated
commit. The mutation cases reject a missing scalar, an invalid string, the old
array shape, an empirical value hidden as prose, an overstated mixed entry, and a
contextual identifier incorrectly downgrading a derived entry. On clean commit
`4277c29`, `claims:check` and the preservation audit both pass. Every atomic
quantity, source lock, original gap audit, and prior entry outcome, identifier,
count, unresolved item, narrative, and mixed-kind set remains unchanged. The
correction changes the schema/report scope without changing calibration or
ablation sources or exports. These are focused source-specific checks, not a new
full integrated-suite result.

Evidence: [classification audit](../../claims/verification.md),
[machine-readable classification](../../claims/verification.json),
[original 103-gap receipt](../../claims/coverage-baseline.json),
[final claims output](logs/final-claims.log),
[scalar-corrected source output](logs/final-scalar-claims.log),
[clean calibration-phase integration check](logs/claims-scalar-calibration-integration.log),
[clean ablation-phase integration check](logs/claims-scalar-ablation-integration.log),
[clean toolchain-phase integration check](logs/claims-scalar-toolchain-integration.log),
[earlier 28-test output](logs/claims-targeted-tests-final.log),
[v2 clean-commit checker](logs/claims-entry-scalar-check.log),
[v2 30-test output](logs/claims-entry-scalar-tests.log),
[six actual CLI mutation results](evidence/claims-schema-v2-tamper-results.json),
[exact preservation results](evidence/claims-schema-v2-preservation-results.json).

## Calibration: stronger verification, unresolved exact archive replay

The existing evaluator already calculated Brier and ECE. The new versioned audit
makes their populations, precision, missing values, bin counts, and signed
confidence gap inspectable. It evaluates scalar confidence against binary
correctness under the original scorer; it does not reconstruct a multiclass
probability vector. Brier, ECE, mean confidence, eligible accuracy, and the signed
gap use the same confidence-eligible observations.

The primary v2 export replays 24 development and 24 held-out seeds for three arms,
for **144 trials** under Node 24.24.0 on Linux x64. This characterization is
separate from the registered ECHO-02 result of 0.919 versus 0.537. Those registered
accuracies are not recomputed from, or pooled with, this audit's events.

| Exact comparison                       |          Result |
| :------------------------------------- | --------------: |
| Historical final state hashes          |  76 / 144 match |
| Historical complete legacy metric sets | 144 / 144 match |
| Historical rounded reliability groups  |     6 / 6 match |
| Exact archive gate                     |          Failed |

**The 68 historical state mismatches remain unresolved.** The v2 replay exits 1.
Both `--verify` and `--replay-check` also exit 1 with:

```text
Error: A replayed state or legacy metric differs from the archived evaluation
```

The strict replay check stops at this archive gate before further resimulation.
A separate repetition matched all 144 newly recorded trial states, metric sets,
and event arrays under the same Node 24 environment. Reading the metrics changed
none of those final states. That establishes repeatability of the fresh record in
that environment, while the historical mismatch remains unresolved. The v2 trial
records also compare exactly with the retained v1 records. A four-seed Node 22
subset demonstrates runtime sensitivity in tiny confidence differences; it does
not establish the cause of all 68 historical mismatches.

The pooled held-out populations expose the denominator distinction explicitly:

| Arm              | Confidence eligible / considered | Accuracy, considered / confidence-eligible | Mean confidence |    Brier |      ECE | Signed gap |
| :--------------- | -------------------------------: | :----------------------------------------- | --------------: | -------: | -------: | ---------: |
| Full             |                        139 / 149 | 0.879195 / 0.870504                        |        0.988318 | 0.121806 | 0.117814 |  +0.117814 |
| Motion-gated     |                        139 / 149 | 0.416107 / 0.374101                        |        1.000000 | 0.625899 | 0.625899 |  +0.625899 |
| No metacognition |                        139 / 149 | 0.778523 / 0.762590                        |        0.966751 | 0.214341 | 0.204161 |  +0.204161 |

Each held-out arm has 156 recorded events: seven misleading-sense observations
are excluded, leaving 149 considered observations, of which ten lack confidence.
The original obstacle rule can count a missed obstacle as correct because the
answer did not blame the body. That rule is preserved, so both accuracy
denominators are reported. JSON retains unrounded values; the table rounds only
for presentation. The development full arm has 161 eligible observations and ECE
0.013084. These are pooled event summaries with dependent observations within seeds.

Adversarial review found that aggregate agreement alone could admit a changed
cause or duplicated events. The v2 validator now rebuilds the seeded perturbation
schedule, requires every scored event exactly once and in order, and enforces
the unchanged cause/answer correctness rule. It also distinguishes a completed
no-change conclusion from an unfinished inquiry using conclusion latency.
Thirty-two targeted tests pass. Two CLI tamper reproductions with regenerated
manifest checksums are rejected before archive comparison.

The original v1 and Node 22 exports remain intact. Their pinned source revisions
remain the authority for their older schemas.

Evidence: [v2 report](../../benchmarks/fly-echo-calibration-v2/README.md),
[audit methods](../../ECHO_CALIBRATION_AUDIT.md),
[runtime investigation](../echo-calibration-replay/README.md),
[full v2 replay output](logs/calibration-v2-full.log),
[strict verification output](logs/calibration-v2-verify.log),
[strict replay-check output](logs/calibration-v2-replay-check.log),
[independent repetition output](logs/calibration-independent-replay.log),
[32-test output](logs/calibration-v2-targeted-tests.log),
[tamper rejection output](logs/calibration-v2-tamper-check.log).

## Component ablation: conditional error improves while useful coverage falls

The committed protocol separates motion-based beat exclusion, the native TRIAD
acceptance gate, and freshness. TRIAD is not itself a pulse detector. Its arm
uses a fixed unmasked CIRCLE estimator, making the common acquisition and rate
estimation machinery explicit. The four primary arms are reference, CIRCLE alone,
TRIAD with the fixed estimator, and CIRCLE plus TRIAD; each is paired with
freshness off and on.

The native gate targets 80% acceptance of available estimates on the clean
calibration split. It fits an acceptance cutoff, not a probability of correctness.
The host readout retains every scheduled window so unavailable estimates cannot
disappear from the coverage denominator.

The record contains **2,560 scheduled windows**: 160 calibration windows and 2,400
test windows over two existing generators and five test conditions. Each test
stratum contains twelve seed traces and twenty overlapping windows per trace,
for 240 scheduled windows. These are twelve clusters per stratum, not 240
independent trials. The protocol uses 1,000 paired whole-seed bootstrap draws
with pointwise descriptive intervals. Four native TRIAD receipts agree with the
independent host arithmetic.

**The combined arm fails the registered usefulness screen in all eight
pulse-present generator/condition strata because coverage remains below 25%.**
The following motion-heavy results show why zero observed accepted error is
insufficient by itself:

| Generator         | Arm                        | Accepted / scheduled | Correct accepted yield | Error among accepted |
| :---------------- | :------------------------- | -------------------: | ---------------------: | -------------------: |
| CIRCLE            | Reference                  |            231 / 240 |                 82.92% |               13.85% |
| CIRCLE            | CIRCLE alone               |            214 / 240 |                 83.75% |                6.07% |
| CIRCLE            | TRIAD with fixed estimator |             38 / 240 |                 15.83% |                0.00% |
| CIRCLE            | CIRCLE plus TRIAD          |             34 / 240 |                 14.17% |                0.00% |
| Alternative pulse | Reference                  |            240 / 240 |                 63.75% |               36.25% |
| Alternative pulse | CIRCLE alone               |            216 / 240 |                 90.00% |                0.00% |
| Alternative pulse | TRIAD with fixed estimator |             75 / 240 |                 31.25% |                0.00% |
| Alternative pulse | CIRCLE plus TRIAD          |             48 / 240 |                 20.00% |                0.00% |

For the alternative pulse generator under motion, masking improves correct
accepted yield by 26.25 percentage points, with the registered pointwise interval
from 23.75 to 29.17. Adding the gate to masked estimates reduces that yield by
70.00 points, with an interval from -71.25 to -68.75, while both masked arms have
zero observed accepted errors. For the CIRCLE generator, masking's correct-yield
change is +0.83 points, with an interval from -1.67 to +3.33, alongside fewer
incorrect accepted estimates. The result is waveform-dependent.

Under delayed noisy delivery, both gated reconstructions accept zero estimates.
Their accepted-error risk is undefined. Freshness therefore has no incremental
effect after that gate in this experiment. Without the gate, freshness removes
all 192 available masked CIRCLE estimates and all 195 available masked alternative
estimates. This demonstrates an availability/deadline tradeoff, not an established
accuracy benefit.

The three-second late probe adds 329 matched CIRCLE beat opportunities, while
losing three previously matched opportunities, for 326 fewer missed opportunities.
The alternative generator gains 291 with none lost. Timely-delivery controls gain
zero. These are opportunities in overlapping windows, not counts of unique beats,
and the late view never replaces the original decision's input. No-pulse traces
produce no available or accepted rate estimates, so the gate receives no extra
credit for their absence; detector false opportunities remain recorded.

Twenty-one tests passed, including record mutation tests. Full causal acquisition
and factorial replay also passed. The result remains synthetic, shares one
instrument pipeline across its arms, and has no hardware, human-participant,
independent-laboratory, power, or population-safety claim. The committed result's
scientific-review field remains `pending`. The earlier negative assumption
challenge is retained.

The phase 3 raw replay also completed successfully in GitHub Actions at published
commit `09a1939410a48b328a4387f35964a11ed864cb16`, run `49150525366`.
The retained job transcript verifies all 2,560 scheduled records, four native
receipts, and ten strata, followed by a matching full causal acquisition and
factorial replay. This is a remote reproducibility check of the committed record;
it does not change the coverage failure or complete the pending scientific review.
The separate phase 3 main CI run, `49150525421`, also has all **nine recorded jobs
completed successfully** in the retained API snapshot. That validates the phase 3
revision's software gates; it does not establish the later phases' status or turn
the experiment's usefulness failure into a positive result.

Evidence: [protocol](../../../experiments/crosslab/component-ablation/protocol.json),
[study interpretation](../../../experiments/crosslab/component-ablation/README.md),
[recorded report](../../../experiments/crosslab/component-ablation/record/REPORT.md),
[machine-readable result](../../../experiments/crosslab/component-ablation/record/result.json),
[21-test output](logs/ablation-unit-record.log),
[full replay output](logs/ablation-full-replay.log),
[successful remote replay](https://github.com/topherchris420/lop-nur-twin/actions/runs/49150525366),
[retained remote transcript](logs/ablation-ci-complete.log),
[remote result receipt](metadata/ablation-ci-complete.json),
[all nine phase 3 main-CI jobs](evidence/ablation-ci-full-success.json).

## Toolchain and workspace decisions

**The current project now uses `bun.lock` as its only JavaScript lockfile.**
The migration removes the root `package-lock.json` and its synchronization
workflow. Active installations use frozen Bun resolution, and the exact
**Bun 1.3.11** pin comes from `package.json`. No dependency versions or locked Bun
resolutions changed as part of this migration. Python environments, Rust's
`Cargo.lock`, and old releases' npm lockfiles retain their separate boundaries.

Node **22.18 or later** remains the explicit runtime for the existing TypeScript
launcher, validation scripts, and browser tools. A `bun run` invocation does not
replace an explicit `node` command inside the selected script. The preflight
checks the exact Bun runtime, declared Node minimum, a nonempty root `bun.lock`,
and absence of competing current JavaScript lockfiles. Six focused tests pass,
including future higher Node major and patch requirements. Frozen installation,
not the metadata check, validates declarations against dependency resolution.

| Consumer                              | Current installation and retained boundary                                                                                                                                  |
| :------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Development and current CI checkout   | Frozen `bun.lock`; workflow setup reads the central Bun pin.                                                                                                                |
| Evaluation image                      | Exact Bun binary installs frozen dependencies without lifecycle scripts; the existing Node builder and nginx runtime images are unchanged.                                  |
| Vercel                                | An exact-pin wrapper invokes frozen Bun installation and the existing build pipeline.                                                                                       |
| Dependabot                            | Native Bun version updates replace npm updates and lockfile synchronization.                                                                                                |
| Historical experiment or life release | A selected revision containing `package-lock.json` still uses its historical npm path and fixed Node runtime. A Bun-only revision uses its own Bun pin and frozen lockfile. |

The new `run-pinned-bun.sh` helper reads `packageManager` from the selected working
directory. It uses an installed Bun only when the version matches exactly.
Otherwise `npx` supplies that exact Bun tool through npm's separate tool cache;
npm does not resolve or install this project's dependencies. This also handles
a deployment host whose bundled Bun patch differs from the project pin.

The life release preparer selects the lockfile from Git `HEAD`, including when
the working tree is dirty. The replay preparer reads the selected release
directory. Historical npm locks take precedence when both locks exist. Missing
locks or a missing/invalid Bun pin fail explicitly. The cached-release early
return, fixed Node version and platform checksums, and service, controller, and
checkpoint behavior are preserved. Source-extracted selection fixtures verified
both-lock history, dirty-checkout decoys, selected-release pins, matching installed
Bun, bad pins, and missing locks. **These were isolated fixtures with mocked
installers. No VM, service, organism, checkpoint, full installer, or full replay
process was exercised.**

### SBOM and dependency review

Pinned **Syft v1.57.2** produced actual CycloneDX and SPDX JSON from the Bun-based
tree. The new CI coverage command then confirmed **487 distinct locked npm
package/version pairs in each report**. Separate mutation fixtures removed a
package from each format and confirmed rejection. Coverage means every resolved
package/version is represented; it does not establish complete dependency edges,
known licenses for every component, or absence of vulnerabilities. The local scan
reported a directory-source name/version warning. The committed workflow supplies
an explicit repository name and source revision.

Native Dependabot Bun version updates retain the existing groups and schedule.
GitHub's current ecosystem matrix does not support automatic Bun security-update
pull requests. The existing Bun production audit and Trivy checks remain the
explicit resolved runtime/transitive vulnerability gates. Dependency review is
retained for supported static manifests, including `package.json` and `Cargo.lock`;
it is not described as a Bun transitive-graph check. The workflow adds no
dependency-snapshot write tokens. These limits are documented in the toolchain
rationale with primary-source links.

Seven changed YAML files and 63 embedded shell steps parsed successfully.
The four changed shell scripts also passed syntax checks. Actual SBOM generation,
its coverage check, six Node/Bun guard tests, and release-selection fixtures all
passed before migration commit `ec502075a5360521ca3a1a1afaa1d194d8fc37b5`.
Their execution metadata records parent HEAD `6f5b0388` plus working-tree changes,
not a final integrated pass. No fresh migration-wide install or actual hosted
Vercel build is established by those receipts. Docker is unavailable locally;
a new read-only CI job builds the image and checks its static runtime, without
publishing or deploying it. Its first remote job, `151200338527`, failed because
`.dockerignore` excluded JSON schemas imported from `docs/interop`. The fix adds
only the two build-context inclusion lines, with no application-code change.
It is included in phase 4 local `9986061`, published as
`b076dde1d7e7fc82c2ad34e23fe5a90eda2d9e3e`, and phase 5 local `aa0febb`,
published as `197b033f185aab5b3129865abdcb0f23f372fd6a`. The failed log is retained;
the two corrected pre-scalar jobs and the later final-source job have successful
remote receipts:

| PR source / verified checkout                      | Workflow run | Container job | Recorded result    |
| :------------------------------------------------- | -----------: | ------------: | :----------------- |
| Phase 4 / #261 at `b076dde1`                       |  49152279756 |  151201795863 | Completed, success |
| Phase 5 / #262 at `197b033f`                       |  49152302520 |  151201862250 | Completed, success |
| Final PR head `f729dd4`; actual checkout `b361f37` |  49153739937 |  151207194412 | Completed, success |

The earlier phase 5 container transcript records a frozen Bun image build,
static-index smoke check, and nginx configuration check for published PR head
`197b033f185aab5b3129865abdcb0f23f372fd6a`. No image was published or deployed.
Those two earlier successful container checks resolve the missing-context failure;
they retain their pre-scalar source revisions separately from the final-source
job and the main/browser jobs.

The later final-source container job succeeds for PR head `f729dd4`. The transcript
records the actual checkout as merge commit
`b361f370f69bf0f82c1d6919c3d44843243d3b66`. A direct Git readback confirms its tree
is exactly `55caaefa414b411d978de190fcd7405df5d72aa6`, matching both published head
`f729dd4` and local candidate `f80bf2c`. The receipt preserves the checkout commit,
its parents, PR head, and three-way tree comparison without conflating their Git
identities.
Its actual logged build chain includes **`vite build` and `tsc --noEmit`**, followed
by the built-asset secret scan and front-door size checks. The chained commands
complete successfully, the image is assembled, its static index is present, and
nginx configuration validation passes. This establishes production and strict
TypeScript build completion on the final scalar-corrected source. It is a remote
build receipt, distinct from a local `bun run build` invocation or a full aggregate
test-suite result. The image remains unpublished.

### Bounded lint, unchanged rules

`bun run lint` now discovers the complete installed ESLint `eslint .` scope in a
short-lived Node child, then runs sequential fresh Node children with at most
64 files each. The discovery process exits before a lint child starts, and the
parent does not retain ESLint's discovery caches. The existing configuration and
type-aware rules remain in use. Ordinary lint diagnostics accumulate across
batches and fail the command; a fatal configuration error or killed child stops
with an incomplete failure. `lint:fix` keeps its original invocation.

The actual installed-ESLint discovery audit matched all **1,157 selected paths**.
Fourteen focused tests passed across batching and toolchain behavior. A deliberate
floating-promise fixture was rejected by the configured type-aware rule. The
64-file scope from the interrupted fourth batch passed when split into four
16-file children. Those were targeted validations on the earlier source.

The earlier native Bun ESLint probe was also killed, with exit signal 9 and a
recorded peak of 3,087,104 KiB. A full attempt using the final discovery-child
architecture stopped on batch 4 of 19 with SIGKILL, exit 2, after 60.38 seconds
and a recorded peak of 2,160,440 KiB. These signals do not prove their underlying
cause. Batching limits cache lifetime; it does not guarantee a fixed byte bound
for a TypeScript program.

On clean `aa0febb`, the completed aggregate check covered the entire
installed ESLint scope: **1,171 paths in 19 sequential batches**, followed by the
Vitest invocation. This is a completed lint stage within the aggregate command.
It has no standalone execution receipt and is not an overall
`bun run check` pass. The different path count from the earlier 1,157-file audit
belongs to a later source revision; it does not show that the earlier scope audit
omitted configured files. **The subsequent unit stage ended with one SIGKILL
worker error, and the aggregate exited 1.** The complete failure is described
with its actual source and counts below.
Discovery retains dotfiles, untracked configured files, and normal file-symlink
lookup. It documents one stricter requirement: an unreadable ignored directory
fails metadata traversal rather than being silently skipped.

The architecture map describes the TypeScript host, separate `fly-neural` and
`fly-physics` Python environments, Noeterra's Rust/WASM engine, and versioned
artifact interfaces. It includes a dependency graph and source/hash compatibility
plan. No files have moved into new workspaces. The model-history check on clean
`aa0febb` reproduced all five historical manifests.

Evidence: [toolchain rationale](../../TOOLCHAIN.md),
[component boundaries and pinning plan](../../architecture-workspaces.md),
[exact-pin helper](../../../scripts/run-pinned-bun.sh),
[guard output](logs/toolchain-single-lock-final-metadata.log),
[six guard tests](logs/toolchain-single-lock-final-tests.log),
[syntax and SBOM mutation fixtures](logs/toolchain-single-lock-final-syntax.log),
[isolated release-selection fixtures](logs/toolchain-single-lock-release-selection.log),
[actual Syft scan](logs/toolchain-single-lock-syft.log),
[actual SBOM coverage](logs/toolchain-single-lock-syft-coverage.log),
[CycloneDX report](evidence/single-lock-sbom.cyclonedx.json),
[SPDX report](evidence/single-lock-sbom.spdx.json),
[scope parity](logs/lint-child-scope-audit.log),
[14 focused lint/toolchain tests](logs/lint-batches-unit-child.log),
[type-aware diagnostic proof](logs/lint-type-aware-proof-lean.log),
[targeted smaller-batch proof](logs/lint-batch4-sixteen.log),
[incomplete full bounded lint](logs/lint-bounded-discovery-child.log),
[native Bun probe metadata](metadata/integrated-lint-bun.json),
[final model-history output](logs/final-model.log),
[first container CI failure](logs/toolchain-container-first-ci.log),
[successful integrated container transcript](logs/toolchain-container-integrated-ci.log),
[successful container receipt](metadata/toolchain-container-integrated-ci.json),
[final-source production and TypeScript build transcript](logs/toolchain-container-scalar-ci.log),
[final-source container receipt](metadata/toolchain-container-scalar-ci.json),
[phase 4 CI job snapshot](evidence/toolchain-ci-container-success.json),
[phase 5 CI job snapshot](evidence/worlds-ci-container-success.json),
[completed aggregate output, including all 19 lint batches](logs/final-check.log).

## Navigation: normal production WebGL gate passes

The accessible Worlds menu exposes Lop Nur, Bethesda, R.A.I.N. Lab, Noeterra,
Blacksite, Eva's garden, and ECHO. The production `bun run verify:worlds` gate
completed on clean `8c01aaaf`, tree `d7ce7e254a6ccb5773236803898661ab99bb6c7e`,
with **48 of 48 assertions passing**, **zero recorded uncaught browser errors**,
and **zero write attempts**. It exited 0 in **93.84 seconds**. This was the normal
renderer path using software WebGL in headless Chromium, with no fallback flags.
The later `aa0febb` change affects only Docker build-context exclusions; the
subsequent `f80bf2c` change is confined to nine claims schema/checker/test/report
files. The browser implementation is unchanged, and the browser receipt retains
its actual producing revision without relabeling it as a new run on `f80bf2c`.

The completed gate covers the seven-choice disclosure, current-world focus and
Tab order, Escape and outside-click restoration, modified link activation,
serious/critical axe findings, held and new camera inputs in both camera modes,
V panel hiding and focus transfer, and three narrow viewport sizes. Initial and
opened-menu checks confirm the city/lab chunks remain lazy. It reaches Noeterra,
Blacksite, and ECHO, and checks the city and lab history layers. Back returns from
the lab to its city layer; Forward and reload do not resurrect closed sessions.
Both existing console commands, `resolve bethesda` and `resolve r.a.i.n.`, pass,
as does the Site Index entrance at `38.9847,-77.0947`.

The garden check verifies its requested new-tab URL, focus behavior, and opener
isolation under network blocking. It does not claim the external service was
reachable. The axe check reports the configured serious/critical findings; it is
not a claim that every accessibility criterion has been independently audited.

Earlier failures remain part of the record. The first development-browser run
passed 43 assertions before a CDP Backquote dispatch timeout and exited 1 after
148.01 seconds. A development discovery retry passed `resolve bethesda`, then
failed at the same dispatch stage after 210.97 seconds. These receipts record
baseline HEADs with working-tree changes and precede the readiness-wait update.
The first production run at `0a84e22` included that update and passed 34 assertions,
then hit `Runtime.callFunctionOn timed out`, exiting 1 after 420.68 seconds.
Those partial runs did not establish a complete gate on their own.

A supplemental no-WebGL production probe at `7977e2c` passed four assertions,
including both console shortcuts, but exited 1 after 59.84 seconds while waiting
for `[data-bethesda="active"]`. Its frame detached after repeated GPU-process
exits and a fatal browser message. It omitted Worlds and Site Index by design,
so it could never replace the normal renderer/menu/coordinate gate. An argument
guard rejects `--no-webgl` without `--discovery-only`. The final 48-assertion pass
uses the normal WebGL path; no application change or environmental-cause claim
is inferred solely from the earlier browser failures.

The completed local result does not establish the final remote navigation job's
status. Final branch CI remains under review.

Evidence: [successful production transcript](logs/final-navigation.log),
[48-assertion result](evidence/final-navigation.results.json),
[source tree and clean execution receipt](metadata/final-navigation.json),
[development transcript](logs/navigation-browser-serial-dev.log),
[development discovery retry](logs/navigation-browser-discovery-dev.log),
[first production timeout](logs/navigation-browser-production.log),
[fallback transcript](logs/navigation-fallback-production.log),
[fallback result and browser stderr](evidence/navigation-fallback-production.results.json),
[fallback guard rejection](logs/navigation-fallback-guard-rejection.log),
[browser gate source](../../../tools/world-navigation.mjs),
[CI definition](../../../.github/workflows/ci.yml).

## Preservation and source-history recovery

The preservation requirement covers existing negative results, replay hashes,
archived checkpoints, Apache-2.0 headers, and Bethesda, FlyBody, FlyWire FAFB v783,
and BANC v888 attributions. A baseline SHA-256 receipt records **2,000 protected
paths**, including `LICENSE`, `NOTICE`, and archived evidence.

**Protected-file comparison at current source `c737a464`, tree
`8c50af4198e40d5c9a31061fbd21d543bc5d548b`: passed for all 2,000 inventoried files,
with zero changed or missing files.** The
[current-source preservation receipt](evidence/final-protected-archives-published.json)
retains the same baseline inventory checksum. Earlier `f80bf2c`, local diagnostic
`af7af0a`, `8c01aaaf`, and `ce9816d` comparisons remain separately available. Narrow checks also found no changes in the earlier crosslab assumption,
replication, and planning directories. Calibration review compared its simulator
and pre-existing reference/diagnostic exports with the preceding revision. These
focused checks are accompanied by the full protected-file comparison at `f80bf2c`.
Original ECHO checkpoint archives absent from the tree have not been locally
replayed or byte-verified by this work.

The publication connector creates review commits with different Git identities.
The exact local producer histories are therefore retained in two source-history
bundles, with checksums and required base revisions. Independent recovery tests
created separate `--no-local --no-tags --single-branch --branch main --no-checkout`
clones containing only baseline history, verified that all eight new commits
were absent, and then imported the bundles.

| Recovery           | Exact tip recovered                        | Source evidence checked                                                                                    |
| :----------------- | :----------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| Calibration        | `aee1a574e2ec131fc5c15f819d8f933dd8b2b05f` | All five history commits; all 43 file hashes for each of the v1, Node 22 subset, and v2 producer revisions |
| Component ablation | `5dc34312cba17b5ffdaf00e62574a2f6be20e717` | All three history commits; the original protocol hash; all five runner source-file hashes                  |

Both recovered worktrees were created successfully. Bundle bytes, sizes, refs,
commit chains, and producer file hashes matched their receipts. The ablation's
protocol remains an ancestor of its runner, which remains an ancestor of its
results commit. The disposable recovery clones were removed after validation;
the bundles, recovery script, receipts, and complete transcript remain. This
verifies recoverable code history; it does not resolve cross-runtime numerical
replay or certify a scientific conclusion.

Evidence: [protected-file baseline](evidence/baseline-archive-sha256.json),
[final 2,000-file comparison at f80bf2c](evidence/final-protected-archives-scalar.json),
[2,000-file comparison at 8c01aaaf](evidence/final-protected-archives.json),
[earlier comparison at ce9816d](evidence/protected-archives.json),
[narrow crosslab preservation output](logs/ablation-archived-evidence-preserved.log),
[calibration bundle receipt](../echo-calibration-replay/source-history.json),
[ablation bundle receipt](../../../experiments/crosslab/component-ablation/source-history.json),
[complete recovery transcript](logs/source-history-portability.log),
[per-file recovery results](evidence/source-history-portability-results.json).

### Publication receipts are historical snapshots

Publication creates different local and remote commit identities. The explicit
top-level `local_sha`, `remote_sha`, and `tree` fields in each retained receipt
describe that publication operation. Equal tree hashes identify identical
committed files despite different commit IDs; they do not establish working-tree
cleanliness during a particular check.

The nested `pr` objects in the original and container-fix receipts are **initial
publication snapshots**, including their initial branch heads and descriptions.
The scalar follow-ups explicitly retain that older material under
`initial_pr_snapshot` where applicable. A newer PR object describes its own
publication operation; it is not a live read of the branch. These nested fields
must not be read as current validation status, current mergeability, or approval to merge.
This report uses the explicit top-level revision fields for source equivalence
and separately dated CI receipts for job outcomes. The five scalar-corrected
publication receipts identify the following source revisions.

A historical readback captured at **19:33:32 UTC on December 13, 2026** recorded
all five PRs as **open, draft, and unmerged at that time**. That state has since
changed; the current observation appears below. The actual remote Git commit objects were
fetched, and each remote tree exactly matches its corresponding local source
tree; the remote parent IDs are also retained. This snapshot covers the published
implementation source before the later verification-report-only commit. It does
not claim completion of the CI reruns for those corrected heads.

| Phase at the 19:33 snapshot | Published scalar-corrected commit          | Canonical source tree                      |
| :-------------------------- | :----------------------------------------- | :----------------------------------------- |
| Claims / #257               | `e92f8a29231d98cbb536306d5e011ca26346ec39` | `ba0f14c16044e5e60748660df4ced957e5bca9ac` |
| Calibration / #258          | `b9d2cce9a8935aa8e54c2c53c1b59215bb39ce45` | `b550761b2915a0557327fdb6a81ea0e557aa1cf5` |
| Component ablation / #259   | `9849a5c77f471461a2923908b2332398ec78dd19` | `70c40cd5f5ad43ba10493cb1f5cbb97485f8e5ec` |
| Toolchain / #261            | `5a494da4e5851b31307401c0f796fb62b3281896` | `804da91a8d68c329efc259496531683b736b5a0e` |
| Worlds / #262               | `f729dd4756e1df4b838713767477fab157c66859` | `55caaefa414b411d978de190fcd7405df5d72aa6` |

Evidence: [initial phase 4 publication](evidence/toolchain-remote.json),
[phase 4 container-context update](evidence/toolchain-container-fix-remote.json),
[initial phase 5 publication](evidence/worlds-remote.json),
[phase 5 container-context update](evidence/worlds-container-fix-remote.json),
[scalar claims publication](evidence/claims-entry-scalar-remote.json),
[scalar calibration publication](evidence/calibration-entry-scalar-remote.json),
[scalar ablation publication](evidence/ablation-entry-scalar-remote.json),
[scalar toolchain publication](evidence/toolchain-entry-scalar-remote.json),
[scalar worlds publication](evidence/worlds-entry-scalar-remote.json),
[historical implementation-source PR and Git readback](evidence/final-source-publication-state.json).

### Current publication and concurrent source

The fresh **20:05:38 UTC** readback supersedes the earlier draft-state observation.
The following merges were observed externally; they were not issued by this task.

| Phase PR                | State at the current snapshot | Recorded merge time, UTC |
| :---------------------- | :---------------------------- | :----------------------- |
| Claims #257             | Merged                        | 19:57:53                 |
| Calibration #258        | Merged                        | 19:58:38                 |
| Component ablation #259 | Merged                        | 20:01:00                 |
| Toolchain #261          | Merged                        | 20:01:25                 |
| Worlds #262             | Open, draft; head `c737a464`  | Not merged               |

The current Worlds tree contains the concurrent decision-highlights integration
and responsive toolbar changes. Its **12-path delta from `f729dd4`** and **128-path
full inventory against baseline** are preserved as scope evidence, not attributed
to this task as newly authored work. Earlier successful checks on `f80bf2c` or
`b361f37` do not certify the added code. The local `af7af0a` CSS diagnostic is
unpublished and differs from the current source.

The evidence package is prepared for a **separate verification-report draft**
based on `c737a464`, targeting the Worlds branch. This avoids overwriting #262’s
concurrent implementation changes. Its proposed diff consists of report and
receipt files; no merge, deployment, tag, or release is performed by this review.
The [current state receipt](evidence/final-concurrent-publication-state.json)
and [source-delta inventory](evidence/final-concurrent-source-delta.json)
retain the exact head, tree, PR states, and changed paths.

## Required command status at this draft's snapshot

The current source is `c737a464`, tree `8c50af4198e40d5c9a31061fbd21d543bc5d548b`;
its targeted tablet/menu checks pass **9/9**. The unpublished `af7af0a` diagnostics
are separate and cannot establish a pass for this different tree. Five requested standalone
commands pass on the preceding clean `f80bf2c` source, tree
`55caaefa414b411d978de190fcd7405df5d72aa6`. The prior five
standalone checks pass on clean `aa0febb`, tree
`88fe35a7fc0583c553c33edd003c308877b4cc2f`, which is the source of the failed local
full aggregate. All six requested commands have completed: five standalone
commands pass, and the local aggregate fails. Their receipts retain the actual
source revision and an empty working-tree status before and after execution.

| Requested command                                                                   | Recorded status                                                                                                               | Exact output                                                                                     |
| :---------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| `node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check`                       | PASS at `f80bf2c`, exit 0; figure reproduces byte for byte                                                                    | [Log](logs/final-scalar-exit.log)                                                                |
| `bun run claims:check`                                                              | PASS at `f80bf2c`, exit 0; 120 bindings hold; 16/9/0 entries, 309/36/4 quantities, 29 unresolved occurrences                  | [Log](logs/final-scalar-claims.log)                                                              |
| `bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation` | PASS at `f80bf2c`, exit 0; both records, journal, artifact hashes and evidence bindings pass                                  | [Log](logs/final-scalar-discovery.log)                                                           |
| `bun run check`                                                                     | FAIL at `aa0febb`, exit 1; format and 19 lint batches pass; 263/264 test files and 2,917/2,924 tests pass; one worker SIGKILL | [Complete output](logs/final-check.log), [source/environment receipt](metadata/final-check.json) |
| `bun run model:verify`                                                              | PASS at `f80bf2c`, exit 0; all five recorded manifests reproduce byte for byte                                                | [Log](logs/final-scalar-model.log)                                                               |
| `bun run noeterra:test`                                                             | PASS at `f80bf2c`, exit 0; 48 Rust tests pass across the four nonempty groups                                                 | [Log](logs/final-scalar-noeterra.log), [earlier aa0febb log](logs/final-noeterra.log)            |

The completed local aggregate ran for **2,006.584465146 seconds** and recorded a
peak resident set of **2,960,752 KiB**. Its environment used
`NODE_OPTIONS=--max-old-space-size=4096` and `VITEST_MAX_WORKERS=1`. The sole
unhandled error reports that the worker running
`src/bethesda/life/organism.test.ts` exited with SIGKILL. That test file is unchanged
between baseline and `f80bf2c`, and it was also among the six killed workers in
the earlier baseline run. This overlap does not establish why the worker was
terminated. No out-of-memory diagnosis or passing local aggregate is claimed.
The aggregate stopped at the unit stage before its later evidence/build commands.

After advancing to clean `f80bf2c`, separate `bun run test:evidence` and
`bun run build` commands pass. All **37 validator rules** fire as documented.
The full build completes in **45.804748632 seconds**, with a recorded peak of
**1,892,168 KiB**, including validators, model history, Vite, strict TypeScript,
the 259-file built-asset secret scan, and the 140.8 kB compressed front-door check.
These are completed separate executions at the final source, not retroactive
completion of the failed aggregate. See the
[final-source evidence output](logs/final-scalar-evidence.log),
[final-source build output](logs/final-scalar-build.log),
and [build execution receipt](metadata/final-scalar-build.json).

The aggregate failure at `0a84e22` recorded a peak resident set of **3,016,136
KiB** and 58.630031062 seconds elapsed. Its environment set
`NODE_OPTIONS=--max-old-space-size=4096` and `VITEST_MAX_WORKERS=1`. The receipt
establishes the termination signal and incomplete gate, not its underlying cause.

The baseline `bun run check` retry terminated during ESLint with SIGKILL, exit 137. A separate baseline unit run completed with exit 1: **252 of 258 test files
and 2,843 of 2,868 tests passed, with six SIGKILL worker errors and no reported
assertion failures**. These incomplete results do not establish a passing suite.
The recorded signals do not prove an out-of-memory cause. See the
[baseline check retry](logs/baseline-check-retry.log) and
[baseline unit output](logs/baseline-tests.log).
Formatting passed at `0a84e22`. On clean `8c01aaaf`, before the container-context-only fix,
`bun run build` passed with exit 0 in **46.00 seconds**. The command includes data
and Bethesda validation, manifest generation, model-history validation, Vite,
strict TypeScript checking, the built-asset secret scan, and front-door size
checks. Its receipt records source tree
`d7ce7e254a6ccb5773236803898661ab99bb6c7e` and a clean working tree before and after
execution. The exact log retains Vite's future native-config-loader import warnings.
This is a completed build, not a full `bun run check` pass. See the
[final build transcript](logs/final-build.log) and
[tree and environment receipt](metadata/final-build.json).
The final scalar-corrected source independently completes the same production
build chain, including strict TypeScript checking and the built-asset checks, in
the successful remote container job for `f729dd4`, using actual merge checkout
`b361f37` with the identical tree `55caaefa`. Its
[exact container transcript](logs/toolchain-container-scalar-ci.log)
supports that final-source build result; it does not alter the local aggregate's
recorded failure.

The scalar-entry correction has its focused validation and clean claims checks at
every published phase, including `f80bf2c`. Its nine-file delta remains separate
from the failed `aa0febb` full check. Final-source full-suite coverage is supplied
by the successful remote main validation job below. Node,
Bun, and Rust are available locally; the requested conditional model-history and
Rust checks are not skipped for missing local toolchains.

### Current-source targeted tablet verification

A clean `c737a464` production preview passes **9/9 targeted checks** at a
**768 × 1024 touch viewport**, using software WebGL at quality 0. The exact command
completed with exit 0 in **29.469097743 seconds**, with an empty worktree status
before and after execution. The probe reuses the existing HUD overlap predicate;
no measured panel overlaps another or extends outside the viewport.

| Measured element |     Left edge | Right edge |
| :--------------- | ------------: | ---------: |
| Top bar          | 381.984375 px |     752 px |
| Telemetry        |         16 px |     224 px |

The horizontal clearance is **157.984375 px**. The probe also confirms the
pan-stick is offered, keyboard opening focuses the current world, all seven
choices are listed, V hides both trigger and menu, focus returns to Show panels,
and V restores the trigger with the menu closed. It records zero research-write
attempts and zero uncaught browser errors.

This is a focused regression check for the observed tablet defect and associated
menu controls. It does **not** rerun the full 48-assertion Worlds suite or all 183
route checks, and it does not certify the concurrent decision-highlights feature.
The earlier full navigation results keep their original source labels.

Evidence: [exact probe output](logs/final-published-tablet.log),
[execution and clean-source receipt](metadata/final-published-tablet.json),
[all nine results and raw geometry](evidence/final-published-tablet.results.json),
and [exact probe source archive](evidence/final-published-tablet-probe-source.json).
The source archive retains its UTF-8 contents, byte count, and SHA-256; it does not
modify the executed probe or its historical paths.

### Current-source CI status

The frozen-Bun container job for current PR head `c737a464` **passes**. Its actual
checkout is `e5ac5ece7e20bf3b8a83c1b9892b4fc243bded51`; Git readback verifies its
tree is `8c50af4198e40d5c9a31061fbd21d543bc5d548b`, identical to the published head
and report source. The completed chain includes production bundling,
`tsc --noEmit`, validators, built-asset secret/front-door scans, the static index,
and nginx configuration checks. The container image was not published.

The [exact current-source container transcript](logs/final-published-container-ci.log)
and [checkout/tree receipt](metadata/final-published-container-ci.json)
record that independent successful build. The log is 70,589 bytes with SHA-256
`32a993add6ee6d41203279e9002c62631384e84146b45d0d4c42b2540094a852`.
It does not alter either local `af7af0a` exit-137 outcome.

The [20:07 UTC current-source CI snapshot](evidence/final-published-ci-snapshot.json)
records **7/10 successful jobs and three in progress** in run `49157092164`.
The remaining jobs are main format/lint/unit/validation/build, the broad browser
and route gate, and Bethesda/R.A.I.N. Lab. CodeQL completed successfully in its
separate run `49157092192`. No complete current-source workflow or unit-suite pass
is claimed by this partial snapshot.

### Historical CI for the pre-concurrency source

**The pre-concurrency main validation job passed completely.** Job `151207194351`
in run `49153739937` uses actual Actions checkout
`b361f370f69bf0f82c1d6919c3d44843243d3b66`, whose verified tree equals local
`f80bf2c` and published head `f729dd4`. Its exact transcript reports **264/264 test
files and 2,926/2,926 tests passed**, with a unit duration of **746.81 seconds**.
All 37 evidence rules, model-history checks, validators, and the production/type
build also complete successfully. The two extra tests relative to the local
2,924-test run are the scalar-entry regressions added in the nine-file correction.
The remote result is a separate completed execution and does not overwrite the
local aggregate's exit 1 or resolve its unknown SIGKILL cause.

Evidence: [complete final-source CI validation transcript](logs/final-source-ci-validation.log),
[actual checkout and job receipt](metadata/final-source-ci-validation.json).

The earlier final-source API snapshot was captured at **19:39:23 UTC on December 13,
2026**, for published commit `f729dd4756e1df4b838713767477fab157c66859`, run
`49153739937`. It records **seven completed successful jobs and three larger jobs
then in progress**. Successful jobs include the production/type-build container,
SBOM, dependency review, vulnerability scanning, secret scanning, and Rust. The
main aggregate job, broad simulation/accessibility/routes job, and
Bethesda/R.A.I.N. Lab browser job were in progress in that snapshot. Successful
security gates are recorded gate outcomes, not a blanket claim of vulnerability
absence.

The earlier phase 4/5 snapshots, captured at **19:23:05 UTC**, retain the states
they observed. They do not describe the current scalar-corrected heads. The
previous `197b033f` run was superseded by final-source validation; its historically
pending jobs are not outstanding gates for the new source.

| Revision scope                          |          Run | Result in the retained snapshot                                                          |
| :-------------------------------------- | -----------: | :--------------------------------------------------------------------------------------- |
| Phase 3 main CI                         |  49150525421 | All 9 jobs completed successfully                                                        |
| Earlier phase 4 main CI                 |  49152279756 | Historical 19:23 snapshot: 7 successful jobs; 3 in progress                              |
| Earlier phase 5 main CI                 |  49152302520 | Historical 19:23 snapshot: 7 successful jobs; 3 in progress; source superseded           |
| Pre-correction source `f729dd4` main CI |  49153739937 | Completed failure: broad route gate finds tablet top-bar/telemetry overlap               |
| Same-source main validation job         | 151207194351 | Complete success: 264 files, 2,926 tests, evidence, validators, model history, and build |
| Same-source broad browser/routes job    | 151207194335 | Failure: Worlds 48/48; routes 182/183, tablet top bar × telemetry                        |

The [completed workflow snapshot](evidence/final-source-ci-completed.json)
records **nine successful jobs and one failed job** at **19:59:34 UTC**. The broad
browser/routes job completed with **failure**. Its normal
Worlds gate passed **48/48 assertions**, including both console commands and the
Site Index entrance. The existing route gate then reported **182/183 checks
passed**, with the failure `tablet: no HUD panel covers another` identifying
`top bar × telemetry`; `bun run routes` exited 1. The full workflow is therefore
**not green**. This is a concrete layout failure at actual checkout `b361f37`,
PR head `f729dd4`, and local source `f80bf2c`, which share tree `55caaefa`.

The route failure remains a historical result of that source. The unpublished
local CSS diagnostic `af7af0a` extends the compact-toolbar breakpoint through
899 px. Concurrent published source `c737a464` independently includes that
breakpoint and a label adjustment, along with decision-highlights changes.
Current-source targeted tablet/menu validation passes 9/9, as described above.
The prior successful main validation, local navigation, and Worlds step retain
their original scopes; no successful complete current-source workflow is inferred
from them. The exact
[failed broad-browser transcript](logs/final-source-ci-routes.log)
and [route-job source receipt](evidence/final-source-ci-routes.json)
preserve the failure. The earlier
[19:39 CI snapshot](evidence/final-source-ci-snapshot.json)
remains a dated observation, not the completed workflow outcome.

A separate [lower-phase CI snapshot](evidence/final-lower-phase-ci-status.json)
captured at **20:00:01 UTC** records the scalar-corrected ablation branch
(`#259`, `9849a5c`, run `49153506403`) with **8/9 successful jobs**, and the
toolchain branch (`#261`, `5a494da`) with **8/10 successful jobs**. Their city/lab
checks were still running. The toolchain route job had completed its substantive
checks, including routes, but cleanup was still finishing. Those dated partial
outcomes do not establish a completed workflow or supersede the Worlds branch
route failure. The later handoff below records their completed phase outcomes.

### Completed lower-phase CI handoff

The [20:08:12 UTC phase handoff](evidence/final-phase-ci-handoff.json)
records completed successful CI and CodeQL for the first four phase heads:

| Phase / source          | Completed CI run | Completed CodeQL run | Additional outcome                                                          |
| :---------------------- | ---------------: | -------------------: | :-------------------------------------------------------------------------- |
| Claims / `e92f8a2`      |      49153341540 |          49153341474 | —                                                                           |
| Calibration / `b9d2cce` |      49153457644 |          49153457682 | Guarded Dependabot workflow skipped                                         |
| Ablation / `9849a5c`    |      49153506403 |          49153506497 | Cross-lab replication run 49153506391 succeeded                             |
| Toolchain / `5a494da`   |      49153596282 |          49153596274 | Continuity regression 49153596404 and live fly replay 49153596280 succeeded |

These are completed outcomes for those exact phase heads. They do not describe
the current Worlds workflow or the proposed report draft, and they do not resolve
the scientific calibration mismatch or the ablation coverage failure.

### Local correction diagnostics retained separately

Both clean local `af7af0a` production-build attempts completed with **exit 137**.
The first ran for **9.266666304 seconds**, with a recorded peak resident set of
**1,176,908 KiB**. The bounded retry ran for **28.271569492 seconds**, reaching
**1,358,436 KiB**. In the retry, Vite completed and produced the fresh CSS bundle,
but `tsc --noEmit` was killed. Neither attempt is a complete production/type-build
pass, and no underlying cause is inferred from the signal. The logs remain
separate: [initial attempt](logs/tablet-fix-build.log),
[initial execution receipt](metadata/tablet-fix-build.json),
[bounded retry](logs/tablet-fix-build-bounded.log),
and [retry receipt](metadata/tablet-fix-build-bounded.json).

The superseded `af7af0a` navigation attempt was interrupted after **12 observed
passing checks**, with outer command exit **130**, to prioritize exact-current-
source verification. It is **not** a 48/48 pass; no underlying cause for its loss
of progress is established. Its [partial output](logs/tablet-fix-worlds.log)
and [interruption receipt](evidence/tablet-fix-worlds.interrupted.json)
remain preserved. The separate exact-`c737a464` probe passes nine bounded checks;
that focused result does not replace a complete new-source CI workflow.

### Remaining limits and route correction

1. Preserve the completed local aggregate failure and its unknown worker-kill
   cause. The final-source remote full validation succeeds separately; its result
   does not turn the local run into a pass. No additional local whole-suite rerun
   is part of this review.
2. Keep every result tied to its producing source. All five requested standalone
   commands, 37 evidence checks, the local production/type build, and the
   2,000-file preservation comparison pass on `f80bf2c`. Remote full validation
   passes on the identical `b361f37` checkout tree. The earlier normal local
   navigation gate retains its `8c01aaaf` source label.
3. Retain the completed exact-`c737a464` nine-check tablet/menu verification
   within its bounded scope. Current-source production/type-build and 2,000-file
   preservation results are also recorded, while the full current Worlds CI
   remains in progress. Propose the evidence as a separate report-only draft
   against the Worlds branch, preserving all concurrent changes and the four
   externally observed merges. The failed
   historical route receipt and prior source identities remain intact. Actual
   Vercel hosting and VM/service lifecycle runs are not claimed by local fixtures.

## Draft release changelog

This text is a draft for a future tagged release. No tag or release publication
is implied. Local validation is complete with the recorded aggregate failure.
The pre-concurrency source passes remote main validation but fails its overall
workflow at the tablet route-layout assertion. Current `c737a464` includes
independent responsive corrections and concurrent decision-highlights work;
its remote production/type-build container and 9/9 targeted tablet/menu checks
pass. The full current-source CI remains in progress. This review preserves that
work and the externally observed merges without claiming a new-source full-suite pass.

- Added atomic provenance classifications for all 349 register quantities, an
  immutable inventory of the original 103 gaps, and 63 additional derivations.
  Coverage is now 309 quantities, with 36 source-locked and four contextual
  identifiers; 29 occurrences remain explicitly unresolved. The validated v2
  entry correction exposes one scalar kind per register entry, retains mixed
  kinds separately, and distinguishes 16/9/0 entry counts from 309/36/4 quantity
  counts. The correction was propagated through all five published phase branches,
  and the clean `f80bf2c` claims check passes; the later CSS-only correction
  retains the claims files.
- Added a versioned ECHO confidence audit with comparable metric populations,
  full-precision ECE, signed confidence gaps, raw observations, and protocol-aware
  tamper rejection. Retained the unresolved 76-of-144 exact archive hash result.
- Added a prospectively committed CIRCLE/TRIAD component study with both pulse
  generators, paired noisy and delayed delivery, no-pulse controls, native TRIAD
  receipts, and full replay. The combined arm's insufficient coverage and all
  earlier negative results remain visible.
- Standardized current installations on the exact Bun 1.3.11 pin and a single
  `bun.lock`. Migrated SBOMs, Docker installation, deployment wrappers, and native
  Dependabot version updates. Retained recorded Node runtimes and historical npm
  releases, and documented Bun's automatic security-update limitation. Both
  actual SBOM formats cover all 487 distinct locked package versions.
- Added a Node/Bun preflight and isolated release-installer selection. Added
  sequential lint processes over the complete ESLint scope while preserving the
  existing type-aware rules. All 19 lint batches / 1,171 paths complete on the
  integrated source. The local aggregate later exits 1 after a SIGKILL worker,
  reporting 2,917/2,924 tests passed. Final-source remote main validation passes
  all 2,926 tests; both source-specific outcomes remain recorded.
- Mapped the existing Python, Rust, and TypeScript boundaries without moving
  source files or changing simulation ownership.
- Added recoverable bundles of the exact research producer histories, verified
  through clean baseline-only imports.
- Added the accessible Worlds navigation for Lop Nur, Bethesda, R.A.I.N. Lab,
  Noeterra, Blacksite, Eva's garden, and ECHO, preserving legacy shortcuts, layered
  Back behavior, and V panel hiding. The normal production WebGL gate passes all
  48 assertions, including both console shortcuts and Site Index coordinates.
- Added early claim verification to the aggregate check and CI, a separate
  `verify:worlds` browser gate, and a Docker build/static-runtime gate. The raw
  component replay and all phase 3 main-CI jobs pass remotely. Both corrected
  phase 4/5 Docker jobs succeed, and the scalar-corrected final source also passes
  the remote production/TypeScript build and container checks. Local navigation
  passes at its producing revision. Final-source local evidence/build checks and
  the complete remote main validation job pass; the local aggregate failure is
  retained. The same-source overall workflow fails the existing tablet route
  assertion because top bar and telemetry overlap. Its 182/183 route result
  remains recorded. A minimal CSS correction extends compact toolbar spacing
  through 899 px. That local `af7af0a` diagnostic was not published. Concurrent
  source `c737a464` independently includes the breakpoint, a label adjustment,
  and decision-highlights work. Its remote production/type-build container and
  all nine focused tablet/menu checks pass; full current-source CI remains in
  progress. The first four phase heads have completed successful CI/CodeQL,
  recorded separately from the current Worlds workflow.

The accompanying [check inventory](evidence/final-review-checks.json)
records meaningful completed checks, their exit codes, recorded Git heads, full
commands, log paths, and log hashes. A recorded Git head identifies the worktree's
HEAD at execution; phase checks performed before their implementation commit
may include working-tree changes and are labeled accordingly.
