# Validation and verification

Every check this repository can run, what it actually proves, and what it does
not. It is the companion to [`CONTRIBUTING.md`](../CONTRIBUTING.md), which says
when to run them.

## The gate

`bun run build` is the authoritative integration gate. It runs the offline data
validator, then Bethesda's (`scripts/validate-bethesda.ts`: the city's data,
the R.A.I.N. corpus, the DEMO recording and the mathematical substrate's index
and licence, each against its hashes),
regenerates the release manifest, checks it is the latest revision recorded in
`model-history/` (`scripts/validate-model-history.ts`: every recorded manifest's
bytes, the derived per-subject table, and the current model), produces the
production bundle, runs a strict
`tsc --noEmit` over every file in `src/`, `scripts/`, `server/` and `api/` — no
`any`, unused locals are errors, no exclusions — and finishes with
`tools/jev-secret-scan.mjs`, which fails the build if `dist/` contains the name
of any provider credential (`TYPESAFE_API_KEY`, `FASTINO_API_KEY`,
`LLM_API_KEY`, `RAIN_LLM_API_KEY`), anything shaped like one of their keys, or a
configured key's value when it is present in the build environment.

Last, `tools/front-door.mjs` reads the bundle it was just given and adds up what
every route loads before it can show anything: the scripts `index.html` names
and everything they import statically. It fails if the WebGL renderer is among
them, or if the set outgrows its ceiling. `/analysis` and `/compare` are the
routes that work without WebGL, and they once downloaded and compiled three.js
all the same, because React had been grouped into its chunk: 403 kB of
compressed script for `/analysis` where 163 kB does. The ceiling is a tripwire
with room in it, not a target.

`bun run check` composes the full quality gate:

```sh
bun run format:check   # Prettier
bun run lint           # ESLint
bun run test:run       # Vitest
bun run test:evidence  # the validator's own negative tests
bun run build          # validate (twin, Bethesda) → manifest → model history → bundle → strict typecheck → secret scan → front door
```

Nothing in that list re-runs a build operation the build already performs.

## Offline data validation

```sh
bun run validate:data
```

Checks sources, geometry, bounds, geodesy, the flight path and the evidence
ledger. It fetches nothing: every input is committed, so the validator is a pure
function of the repository and produces the same result offline, in CI, and on a
machine with no network at all.

The rules that make a claim fail the build are documented in
[`docs/DATA_PROVENANCE.md`](DATA_PROVENANCE.md) (classification, sourcing,
confidence, CRS) and [`docs/UNCERTAINTY_MODEL.md`](UNCERTAINTY_MODEL.md)
(envelopes, methods, bases, temporal bounds).

## The validator's own tests

```sh
bun run test:evidence
```

`validate:data` proves the ledger currently passes. That is half the claim: **a
validator that never fires is indistinguishable from one that has been quietly
disabled.** This feeds a deliberately malformed record through
`validateEvidenceLedger` for each of its **37 rules** and asserts the specific error
fires.

If you relax a rule, this file is where you have to say so out loud.

## Unit tests

```sh
bun run test          # watch
bun run test:run      # once
bun run test:coverage # with a coverage report over src/lib/
```

Unit tests cover the deterministic, non-rendering half: parameter validation and
hostile input, coordinate and bearing conventions, measurement summaries, the
evidence ledger and its classifications, evidence-mode nesting, uncertainty
derivation, the temporal ledger and snapshot comparison, manifest
canonicalisation and diffing, bookmark serialisation and migration, quality
tiers, timeline visibility and climatology normalisation.

Deliberately no browser environment and no Three.js. What a scene _looks_ like
and what the simulation _does_ need a real renderer and a real frame loop; the
tools below cover those, and re-testing them here through a mock would assert
the mock.

Coverage is reported over `src/lib/` only, so the number means something rather
than being diluted by scene code verified in a browser. It is a map of what is
tested, not a target to hit.

Spatial suites additionally cover WGS84/UTM/local round trips, oriented
footprint derivation, intersection and distance boundaries, query composition,
unknown uncertainty, temporal presence, canonical export determinism, malformed
responses and RFC 7946 coordinate/ring validity. `validate:data` gates catalog
completeness, evidence linkage, finite closed rings, live-entity exclusion and
representative repeated-query equality.

## The documents' own numbers

```sh
bun run claims        # every binding, and how much of each document it covers
bun run claims:check  # docs/claims/ is what the bindings give
```

The [claims register](RESEARCH_CLAIMS.md) and the README state numbers that
were copied from records, and a copied number can drift without anything
failing. A _binding_ (`scripts/claims/`) rebuilds one of their sentences from
the committed records: the words are quoted, and every number is computed from
the record that holds it. `scripts/claims/claims.test.ts`, part of the unit
suite, fails when a document stops saying what its records give. It also runs
each binding against a copy of its document with one computed number altered
and requires the check to notice, because a binding that cannot fail is not a
check.

[`docs/claims/`](claims/README.md) is the generated account: each sentence
with the records it read and their SHA-256, and for each entry of the register
how many of its quantities are recomputed and how many are still copied by
hand. What counts as a quantity is a rule in `scripts/claims/numerals.ts`, so
the denominators are a count and not a judgement.

This holds a document to its records. It says nothing about whether a record
is right or a claim follows from its numbers.

## Manifest reproducibility

```sh
SOURCE_DATE_EPOCH=1700000000 bun run manifest
```

`generatedAt` is the only field that moves between runs; everything else is a
pure function of the committed model data. CI generates the manifest twice with
the epoch pinned and diffs the two files, so a non-deterministic input reaching
a hash input is a failing build. Both the Bun and Node ≥ 22.18 paths must produce
byte-identical manifests.

See [`docs/MODEL_COMPARISON.md`](MODEL_COMPARISON.md) for diffing two of them.

`bun run model:verify` goes further back: it checks out every commit recorded in
`model-history/`, runs that commit's own generator pinned to its commit time, and
requires the recorded bytes. CI runs it with full history, so the model's record
of its own past is reproduced on every run rather than trusted.

## Accessibility and routes

Both need the **preview** server rather than the dev server, because they test
the artifact that actually ships — including its security headers.
`bun run routes` also reads the dev server's store (`:5173`) to check what state
parameters set; pass `-` as its second argument to skip that part.

```sh
bun run build && bun run preview &
bun run a11y     # axe-core on every route + CSP violations
bun run routes   # deep links, refreshes, hostile parameters, spatial queries,
                 # keyboard order, filtering, mobile reflow, reduced motion,
                 # what state parameters set, ?liveTraffic= staying opt-in,
                 # focus without WebGL, /live with and without its clay model
```

`bun run a11y` gates `/analysis`, `/compare` and `/evaluation` on serious and
critical axe violations, each in its fullest states as well as empty: `/analysis`
with a structure's and a measurement's claim inspectors open, `/compare` with two
recorded model revisions diffed, and `/evaluation` with an archived run open,
then an episode's decisions opened in place and one decision inspected. `/` and `/play` are
reported but not gated: their primary content is a WebGL canvas, and an axe rule
cannot inspect one.

`tools/routes.mjs` is where a URL-parameter regression shows up. It throws
`?quality=1e309`, `?at=1e308,-1e308`, `?snapshot=2025-02-30`,
`?evidence=not-a-mode`, `?structure=<script>…` and a 500-character id at the app
and asserts it renders normally with no page errors. For the parameters whose
job is state rather than rendering it goes further, on the dev build where the
store is exposed: hostile `?year=`, `?compare=`, `?night=`, `?uncertainty=`,
`?lens=` and `?at=` values must leave the defaults, out-of-range ones must clamp to the
timeline's ends and the site's edge, an invalid `?snapshot=` must fall through
to `?year=`, and `?at=` must frame after `?structure=` — with the expected
dates computed by `src/lib/temporal.ts`, so they move with the ledger. And it
proves `?liveTraffic=` stays opt-in: `?liveTraffic=1` must make the ADS-B
request (answered locally with an empty sky, so the suite never contacts the
third party), and `yes`, `TRUE`, `1e309`, a script, an empty value and a
duplicated parameter must make none. Finally it opens `/` and `/play` in a
browser that cannot start WebGL and walks the Tab order: every stop must be
something on screen, and the walk must reach the routes the fallback names. The
twin's controls once stayed in the Tab order behind its fallback, invisible.

Last it opens `/live`, answering for the observer itself (an `unavailable`
witness, so the check never reads the living fly and the page must say it draws
no fly of its own). The clay model has to reach its first picture with no page
errors; then the model's chunk is made to fail, and again WebGL is taken away,
and each time the page must keep its heading and its words and show the flat
map instead. That check exists because it once did not: a three.js release
reworded a shader line the clay material patched, the model's module threw as
it loaded, and with no boundary around it the whole page became the router's
error text while every check stayed green. `src/gfx/shaderPatches.test.ts` is
the other half: it runs every shader patch in the project against the installed
three in the unit tests, so the upgrade fails before it is merged.

The route suite has proved real bugs into existence: a manifest fetch whose
effect aborted its own request and left the panel reading "Reading the
manifest…" forever, and a shared bookmark link whose `?at=` camera target the
twin never read.

The route gate also loads canonical spatial-query links and checks keyboard
order, proximity ordering, result announcements, export availability, empty and
hostile filters, refresh stability, and mobile containment.

**Automated checks cover only part of WCAG 2.1 AA.** Screen-reader narration,
keyboard-only task completion, 200% zoom and colour-contrast review of the
canvas itself remain manual. This repository makes no Section 508 conformance
claim — see [`docs/ACCESSIBILITY.md`](ACCESSIBILITY.md).

## Worlds, the city and the lab

`bun run verify:worlds` owns an offline production preview of the existing build.
It checks the twin's eight-destination disclosure, focused keyboard behavior,
held-camera-key release, the first-person pointer-lock boundary, V hiding,
phone and landscape containment, the garden's new-tab target, the four route
destinations, city/lab history and the original resolver/coordinate entrances.
City and lab chunks must remain absent before selection, and navigation must
attempt no research writes. The focused disclosure has its own serious/critical
axe gate. External network access is blocked, so observer availability is outside
this regression. Pass `-- --dev` for a working-source pass, or
`-- --screenshots` for desktop and phone review images. Results go to
`shots/world-navigation/results.json`.

`bun run verify:worlds -- --discovery-only --no-webgl` is a supplemental
fallback probe with WebGL disabled at browser launch. It checks the native
console commands and coordinates entered through the telemetry resolver. The
twin deliberately omits its HUD when WebGL is unavailable, so this probe cannot
cover the Site Index control. Its separate report in
`shots/world-navigation-no-webgl/results.json` identifies the disabled renderer
and these coverage limits; it does not establish that the normal WebGL gate
passed. `--no-webgl` is rejected without `--discovery-only`. Both modes record
completion/failure and a bounded browser stderr tail for diagnosis.

Bethesda and the R.A.I.N. Lab have suites of their own, which build and serve
their own previews, so they run beside the dev server rather than against it.
CI runs the first two in the `bethesda` job and the third in `verify`.

```sh
bun run verify:bethesda    # both entrances, scenarios, the outage fallback,
                           # replay, a11y, CSP and a browser without WebGL
bun run verify:rain-lab    # OFFLINE, DEMO, authorization, a run, its replay, a
                           # tampered import, the tools, a11y, CSP, no WebGL;
                           # LIVE against the in-process runtime; a model
                           # meeting against tools/stand-in-model.mjs
bun run rain:conformance   # the lab's drafts and submissions through the
                           # runtime's own validators, evaluator and registry,
                           # one of them citing mathematics
bun run rain:math:verify   # the mathematical substrate's index: every check its
                           # readers apply; with -- --from <checkout>, re-derived
```

### The mathematical substrate

What proves that mathematics stays context and never becomes evidence:

| Check                                    | What it proves                                                                                                                                                                                                                                                                                                                                                                                         | What it does not prove                                                    |
| :--------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------ |
| `src/rain/mathematics/indexer.test.ts`   | the indexer is deterministic and sorts stably; duplicates and malformed entries are refused; missing metadata is unverified, never repaired; the index is pinned to a commit; any edit after generation is detected; the fixture's real families equal the pinned index's                                                                                                                              | that the repository's catalogue is right about its own mathematics        |
| `src/rain/mathematics/substrate.test.ts` | searches and inspections are bounded and exact, a missing family is NOT FOUND, every answer names its commit and index, the index cannot be changed through what it serves, nothing reads a file, fetches or executes, and basis entries obey their rules and the substrate                                                                                                                            | that a search finds every relevant result: it ranks shared words          |
| `src/bethesda/rain/mathematics.test.ts`  | a basis survives validation, pre-registration (the registry's definition holds it), sealing and replay; a changed revision changes the digest and voids the authorization; an edited basis fails replay; the outcome is identical with or without mathematics; the evidence library lists none; malformed answers are refused; the lab works end to end through the real route, and not at all OFFLINE | that a cited relation is true: it is a person's claim, recorded as theirs |
| `validate:bethesda`, `rain:math:verify`  | the bundled index passes every check and carries the licence it hashed; with `--from`, that it is exactly what that commit's catalogue gives                                                                                                                                                                                                                                                           | anything about a manuscript's correctness, or a Lean proof's              |
| `rain:conformance`, `verify:rain-lab`    | a basis travels through the runtime's registry and is refused from another commit; in a browser, a search, an inspection and a citation reach the protocol a person authorizes, with axe in each room                                                                                                                                                                                                  | that the mathematics bears on Bethesda                                    |

No check compiles Lean or runs a comparator: the lab indexes formalizations,
it does not verify them, and says so wherever it shows one.

`bun run test:bethesda` is the unit layer under them: the city's simulator,
effects, walking and presentation, the lab's protocol, records and authority
rules, the runtime, and the server routes. None of them calls a model.

## Simulation and audio

For Blacksite the look is only half of it, and the half a screenshot cannot
answer. These drive the real subsystems and assert numbers:

```sh
bun run smoke        # 22 checks: colliders baked, spawns clear, hits resolve
bun run engagement   # 15 checks: the opposing force finds its way and fights you
bun run gait         # 15 checks on the walk cycle
bun run verify:touch # a phone can walk, look, fire, pause and get out by touch
bun run audio        # renders each sound offline and measures peak + crest
```

### The player brains

```sh
bun run test:jev                    # unit: contract, schema, executor, motor
                                    # controller, fire gate, engagement axes,
                                    # authority, loop, providers, recorder,
                                    # metrics, endpoint, credential boundary
bun run jev                         # browser checks against the dev server,
                                    # Jev path against a fake endpoint — no API calls
JEV_LIVE_TEST=1 bun run jev:live    # the real TypeSafe API, through the dev server
bun run benchmark:random            # repeatable episodes, seeded random brain, direct
bun run benchmark:random:precision  # …the same brain through the precision controller
JEV_LIVE_TEST=1 bun run benchmark:jev            # Jev, direct control (the original)
JEV_LIVE_TEST=1 bun run benchmark:jev:precision  # Jev, precision control
bun run replay:jev -- trace.jsonl   # replay a recorded control stream
node tools/jev-benchmark.mjs --brain script --policy marksman --control precision
node tools/experiment.mjs tools/experiments/exposure.json   # a declared experiment + its evaluation
node tools/kill-anatomy.mjs --policy marksman               # what each victim was doing
bun run llm                         # the LLM seat end to end, against the offline test double
bun run glide                       # the Glide seat against an in-browser fake (25 checks)
FASTINO_LIVE_TEST=1 bun run glide:live        # Glide against the real Fastino API
FASTINO_LIVE_TEST=1 bun run benchmark:glide   # Glide, precision control
bun run test:eval                   # unit: evaluation core, seat, server handlers (Jev, Glide, LLM, R.A.I.N.)
```

### The evaluation harness

`bun run test:eval` covers what a result is made of, with synthetic inputs and
fake providers only: the statistics (intervals, percentile gating, paired
differences), calibration bins, Brier and ECE, pricing (a price needs a source
and a date; unknown cost stays null; no price anywhere else in the source),
the ledger, experiment contracts (malformed, misspelled or unregistered
definitions are refused; live arms need their flag; a remote model's latency
cannot be swept), outcome contracts, warnings (each fires on its signature and
not on its absence), contribution contrasts and interactions, the evaluation
schema and its determinism, revalidation of stale answers, outcome windows,
decision accounting for every brain, LLM output validation, and the LLM
endpoint: parity with Jev's question, both adapters (the Anthropic one through
the official SDK against a fake transport), refusals, malformed output, retries,
timeouts and key non-leakage. `bun run llm` then runs the real LLM endpoint and
adapter in a browser against the offline double and checks the records it
leaves (13 checks).

### Experiments

`tools/experiment.mjs` runs several seat configurations — brain, policy,
control, navigation, cadence, injected latency, staleness policy, motor
profile, option order — on the same seeds through `jev-benchmark.mjs`, then
builds a `blacksite-evaluation/v1` from the saved artifacts alone;
`--compare` diffs two evaluations, `--evaluate <dir>` re-scores saved
artifacts, `--archive <run> <dir>` copies a run with its decision records for
citation, and `--shadow <dir>` shows a run's recorded observations to the
scripted policies (`shadow.json`, `shadow.md`) without playing a match or
calling a model. An experiment file in `tools/experiments/`
declares its question, hypothesis, primary metric and outcome contract before
it runs, and a malformed one is refused (see
[`EVALUATION_PHILOSOPHY.md`](EVALUATION_PHILOSOPHY.md)). `--origin` points every
arm at another build (a worktree of an older commit on another port), which is
how "this change against the last one" is measured. Arms run one at a time:
each episode records how far simulated time fell behind real time, and a
lagged episode is flagged in the report rather than silently compared.

Same-seed episodes are not replicas — frame pacing is not deterministic, so
the bots diverge within seconds — which is why every table prints each seed.

`bun run jev` proves the pilot seat without spending anything: the random brain
moves, turns and fires through the real rig; seed 42 reproduces its frames;
errors, timeouts and an unconfigured service show ERROR, TIMEOUT and UNAVAILABLE
while the simulation keeps running and nothing stays held; invalid answers are
rejected; H hands control back; death and respawn leave the controller working;
under precision control the tracking controller binds only living enemies Jev
named, never measures one without a sight line, holds the chosen region, lets go
during an outage and on takeover, and labels its episode and trace; Elite
Operator switches on and off visibly and labels a human episode;
fallback and replay can never be labelled LIVE JEV; hostile `?brain=`, `?seed=`,
`?fallback=` and `?trace=` values fall back to defaults. Anything that calls the
real API requires `JEV_LIVE_TEST=1`. The headless tools stub the GPU draw and
explain why in `tools/jev-harness.mjs`. See
[`docs/JEV_BLACKSITE.md`](JEV_BLACKSITE.md).

Each exists because a still frame reported something false. `tools/gait.mjs`
steps one actor's animator across several stride cycles, because a headless
capture advances a handful of frames and a stride takes sixty — a knee that
bends backwards looks like a bent knee in a photograph, which is how it survived
several visual reviews. `tools/engagement.mjs` was written after a build in which
every check in `smoke.mjs` passed and the game was still unplayable: the player
was the one actor with no hitboxes, so bots acquired, aimed and fired perfectly
correctly and every round resolved against the concrete behind you.

## Visual verification

Shader and layout work is checked against captured frames rather than by eye.

```sh
bun run dev &
node tools/probe.mjs                    # → render_output.png
node tools/probe.mjs --focus "Main assembly hangar" --no-hud
node tools/probe.mjs --plan 700 --center "-20,-40" \
  --width 1000 --height 1000 --no-hud
node tools/frames.mjs --out shots/before # the canonical six-frame set
node tools/inspect.mjs                   # live camera, lights, colliders, actors
```

The probe prints mean luma, clipped and crushed percentages, saturation and a
luminance histogram, so exposure and bloom can be tuned against numbers.
`--plan` puts the camera straight overhead at the altitude that makes the frame
cover exactly the requested ground width and reports the resulting
metres-per-pixel, so a render and a satellite crop can be scaled to the same
m/px and overlaid — comparing an oblique render against a nadir image proves
nothing about whether a building is in the right place.

`tools/frames.mjs` captures the _same_ six views every run and prints the same
statistics for each. Pass `--compare shots/before` to diff against a previous
run. Visual work went in circles for a while because every review looked at a
different frame, and a shot into the sun disagrees with a shot away from it
about almost everything.

Captures are review evidence, not project assets: `shots/` and
`render_output*.png` are gitignored, and the no-binary-assets rule means they
must never be committed. `bun run shots` regenerates the documentation's
screenshots of the twin, Blacksite and the R.A.I.N. Lab and the white paper's
page image (the lab's four need the research runtime on, as the dev server and
a plain preview both have it), and
`node tools/bethesda-look.mjs` captures the two of Bethesda (its
`street-detail.png` and `survey-detail.png`); only commit their output when a
screenshot genuinely needs to change.

Authoring rules for this loop live in
[`.claude/skills/blender-hardsurface`](../.claude/skills/blender-hardsurface/SKILL.md).

## Supply chain

```sh
bun audit --prod --audit-level=high
```

Shipped code only: a development-only advisory should not block a documentation
change. Advisories in the toolchain still surface through Trivy and Dependabot.

CI additionally runs CodeQL (`security-extended`), Gitleaks over the full
history (default rules, plus the false-positive allowlist in `.gitleaks.toml`),
Trivy filesystem and configuration scans, GitHub dependency review on
pull requests, and generates CycloneDX and SPDX software bills of materials as
run artifacts. The SBOM describes a _resolved_ dependency tree, so it is
published per run rather than committed, where it would be stale the moment a
transitive dependency moved.

## What CI does, and how it targets the default branch

`on.push.branches` takes a literal list and the `github` context is not
available in an `on:` block, so "the default branch" is not expressible as an
event filter — and a hard-coded branch name silently stops matching after a
rename. The CI and CodeQL workflows therefore subscribe broadly and gate every
job on `github.event.repository.default_branch`, resolved at run time. The third,
`deploy-production.yml`, is the exception: it names `main`, runs only on a push
there or by hand, never on a pull request, and is the only workflow that reads
repository secrets (the Vercel token and ids it deploys with).

The gate fails open for anything that is not a branch push. Pull requests,
`workflow_dispatch` and CodeQL's weekly `schedule` always run; only a push to a
non-default branch is filtered out, and that is exactly the duplicate this
avoids, because its pull request runs the same checks. A scheduled event carries
no repository branch, so a ref comparison would have silently dropped the one
run whose purpose is to re-analyse unchanged code with newer queries.

## Repository settings this cannot configure

A workflow file cannot enable a repository setting. These have to be turned on by
an administrator, and workflow-based scanning is **not** a substitute for the
GitHub-native features with similar names:

| Setting                                     | Why it matters                                                                                                                                                        |
| :------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Branch protection** on the default branch | Without it, the checks below can be bypassed by pushing directly.                                                                                                     |
| **Required status checks**                  | CI running is not CI blocking. The `verify`, `browser`, `bethesda`, `secrets`, `vulnerabilities` and `sbom` jobs should be required.                                  |
| **Required CodeQL check**                   | Same distinction, for the security workflow.                                                                                                                          |
| **Native secret scanning**                  | Scans across the whole repository continuously and covers partner patterns. The Gitleaks job scans history in CI, which is a different guarantee.                     |
| **Push protection**                         | Blocks a secret _before_ it is committed. Nothing in a workflow can do this — a workflow runs after the push.                                                         |
| **Dependency graph**                        | The `dependency-review` job depends on it. If that job reports "not supported on this repository", this setting is off; fix the setting rather than muting the check. |
| **Dependabot security updates**             | `.github/dependabot.yml` configures version updates; security updates are a separate repository toggle.                                                               |
| **Default branch name**                     | Renaming it is a repository operation. The workflows resolve it at run time, so a rename needs no code change.                                                        |
| **Vercel production branch**                | Configured in the Vercel project, not in `vercel.json`.                                                                                                               |

## Shared place regressions

`node tools/places.mjs` runs eleven staged offline browser checks against the
dev server: field notes for a human, no movement or inference from reading
them, parity with the agent observation, navigation-only replay under direct
and precision control, release on takeover, hide on death, and page errors.
These fixtures are plumbing evidence, not model performance results.

`navigator.test.ts` additionally checks body-width corridors, obstructed
objectives, low ceilings, terrain slope, route budget, standing-eye concealment
and zero movement when every live feeler is blocked. The place-clearance
experiment measures the actual match separately, with matched seeds and an
unchanged steps arm.
