# Does a salon help?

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

Only scripted calibration runs. No provider or model is contacted. Both arms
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

This version has no v2 live runner. Interactive Studio sessions use a fixed
demonstration case and cannot be substituted. A future supervised run needs a
separately reviewed case adapter, human authorization and a local model.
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
