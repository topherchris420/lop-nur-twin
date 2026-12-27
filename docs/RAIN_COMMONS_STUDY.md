# Does a salon help?

For the separate comparison of fixed roles with voluntary changes of
responsibility, see the [Observatory study](RAIN_OBSERVATORY.md#compare-fixed-and-flexible-teams).
It keeps this protocol, its calibration and its reserved cases separate.

The [v2 protocol](../server/rain/studio/commons-study-v2.json) compares
conventional technical discussion with the open salon. It leaves the
[Open Studio v1 study](RAIN_OPEN_STUDIO.md) intact. The canonical SHA-256
is `e51bdbe13458f39447e4120c44d923912dcb6f74a140cd2cba38dd30931be6d9`.
The [scorer](../server/rain/studio/commonsStudy.ts) checks the protocol,
roster and inherited study and generator settings before drawing cases.
The digest detects drift. It cannot establish independent preregistration.

## Try the measuring instrument

From the project root with existing dependencies, review the exact scope.
The second command takes the full approval digest printed by the first.
Keep stdout in a private location outside the repository.

```sh
node scripts/run-ts.mjs scripts/rain-commons-study.ts --scripted
node scripts/run-ts.mjs scripts/rain-commons-study.ts --scripted --approve 'FULL_APPROVAL_DIGEST'
```

These commands only run scripted calibration. They contact no provider or model. Both arms
read the latest finite-window verdict, even when it misleads. The scripted
salon adds an invitation, acceptance and measured-ratio label. A tie is expected.
This exercises recording, citation and scoring. It gives no evidence for
better reasoning, the originality of an artifact or a new scientific result.

The JSON Lines stream contains the reviewed scope and case digests, all 32
assigned rows with raw session records or explicit missingness, then totals.
Compare `report.normalized` across runs on the same platform. It covers ordered
per-arm outcomes, posts and completed numerical summaries. Timestamps, elapsed
time and time-dependent record IDs and hashes are outside this comparison.
Each accepted run passes the existing numerical replay verifier. Matching
across arms tests repeatability in one implementation. Independently calculate
the steady ratio from the rounded parameters as a further check:

```text
D(w) = (stiffness - mass * w²)² + (damping * w)²
steady A/B = sqrt(D(B) / D(A))
```

For each arm report supported corrections, regressions, abstentions and
incompletes over 16. Report false final directions both over 16 and over
`decided` (undefined if zero). Use `falsePosts / posts` to expose intermediate
errors even on incomplete records. A supported correction requires the long
criterion **and** agreement with the separate analytic answer. A paired
comparison requires both completed arms and identical numerical evidence.
Report both directions of disagreement. Preserve partial streams after a crash
and mark every absent assignment incomplete. Never replace a failed case.

## Before any live comparison

The [supervised adapter](../scripts/rain-commons-live.ts) is separate from
the scripted command and from the fixed interactive Studio demonstration.
A run requires separate review of the implementation, explicit authorization
for the reserved study and a trusted local model. Approving a code change
does not authorize a study.
Seal the implementation, prompt templates, runtime, weights and settings first.
Reject repeated seeds or rounded systems across prior, dry and live sets.
Use the reserved live split and reset context between every arm. Advance
each turn by hand. Keep redirects and interruptions as deviations and stop.
Never send the independent answer or the other arm's record to the model.

Each arm gets eight attempts, 180 seconds, 131,072 reserved tokens, at most
512 output tokens per turn and four numerical runs. A full split allows 256
attempts, 5,760 session seconds, 4,194,304 reserved tokens and 128 runs.
Report actual time, reservations, reported tokens, steps, incomplete usage
and reasons for failure. The longer salon contract can consume more of its
allowance. The comparison concerns the full policy, including that cost.

Two independent readers use the frozen discovery, assertion, question and
artifact rubrics before seeing paired outcomes. Keep item-level rationales
and disagreements. Credit requires the same item from both readers. Score
the final explanation in **both** arms to avoid rewarding access to the
artifact field. Log when the writing reveals the condition despite masking.
Missing review stays unknown. An unexpected question can be useful even
when the test refutes its premise. This small synthetic pilot is descriptive.

## Operator procedure

The calibration remains a scripted tie. It establishes neither a salon
advantage nor the quality of a model. Keep its errors, abstentions and
negative findings separate from any later study.

1. Review the exact commit and its prompts. Use a dedicated clean checkout,
   a private terminal and the [local Studio settings](RAIN_OPEN_STUDIO.md#one-interactive-session).
   Set `RAIN_MEETING_PRIVACY=local` explicitly. Use a stateless, isolated,
   already running loopback service. Disable proxies, tools, forwarding,
   automatic downloads, fallback and persistent conversations. Confirm
   tokenizer fit, the temperature-zero configuration and the response cap.
   The adapter starts no service.
2. In a private directory outside the checkout, prepare a JSON object with
   exactly six fields, each a lowercase 64-character SHA-256 digest.
   Use `weights` for the exact weights or an ordered shard manifest,
   `tokenizer` for the tokenizer bundle, `template` for the chat template,
   `runtime` for the provider and dependency manifest, `settings` for all
   effective inference settings and `hardware` for the machine configuration.
   Archive what was hashed privately. Do not put credentials in the file.
   These are human attestations. The client can check for a changed file,
   source tree or reported model ID. It cannot inspect a running service's
   weights, isolation or actual compute.
3. Review the complete scope privately. This invocation reads configuration
   and prints a digest. It draws no cases and makes no requests.

   ```sh
   node scripts/run-ts.mjs scripts/rain-commons-live.ts --review /private/study/manifest.json
   ```

4. Only after explicit study approval, the operator may replace `--review`
   with `--local` and enter the full reviewed digest at the terminal. No
   argument, pipe, scripted approval or interactive Studio grant can supply
   consent. A digest records an attestation and cannot identify the person.
   The adapter creates `commons-v2-live` beside the manifest exclusively.
   It checks the entire inventory for collisions and reproduces the analytic
   answer on rounded inputs before starting any session. A discrepancy in
   direction or ratio beyond `1e-10 * max(1, ratio)` stops preflight.
   This numerical cross-check leaves both decision thresholds unchanged.
5. Review each displayed state and type the current challenge to authorize
   one seat. Human deliberation consumes session time. The first step
   authorizes the short measurements and the third authorizes the long ones.
   Any other input stops, including a redirect attempt. Ctrl+C interrupts
   pending work. Never resume, reroll, replace or move to a new directory
   to repeat an assignment. Keep the original output even after failure.

### Records and independent reading

Keep `private.jsonl` and both `private-key-*.json` files with the custodian.
The first line assigns every slot as incomplete. For each slot use its final
result line when present. After a crash retain the last intact pending record
or checkpoint, account for all recorded reservations and partial posts,
and treat pending usage as unknown. A missing result stays incomplete.
Do not treat a checkpoint as a completed arm. Never import transcripts into
the scorer. `reported` is usage accepted by Studio. `providerTokens` also
includes parseable totals on rejected calls. Do not add these counts.
`missingUsage` counts dispatches with no usable reported total. Times include
host overhead. Preserve failed evidence checks and unmatched pairs.

Give each independent reader only their own shuffled `reader-*.json` copy.
Keep readers separate from the operator, each other and the outcome stream.
The packet removes condition labels, identity fields and seat names. Style,
invitations and matching measurements can still reveal a condition or pair.
Log suspected unmasking. Audit every accepted turn, including partial work.
Use the embedded rubrics. Record exact quotations, turn and measurement
references, item IDs, judgments and reasons. Preserve original packets,
both independent responses, missing items and disagreements before unmasking.

Reconciliation is manual. Use the private keys to align the same work and
compare exact items, never just totals. Require agreement on the same
discovery or question and all rubric criteria for that credit. Count each
at most once per case. Separate unsupported from contradicted assertions,
report distinct audited assertions and coverage, and keep each reader's
four explanation scores and optional artifact scores. Use only jointly
reviewed complete matched pairs for paired means. No automatic credit or
imputation occurs. The machine report always leaves `humanReviews` null.

For a regression check with no model or evaluation draws, run only the
[fixture suite](../server/rain/studio/commonsLive.test.ts).

```sh
node_modules/.bin/vitest run server/rain/studio/commonsLive.test.ts --maxWorkers=1
```
