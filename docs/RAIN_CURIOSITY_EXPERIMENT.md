# Can freedom of method improve an explanation?

**Proposed pilot, pending review.** Test whether a team that may choose its own
methods reaches a correct conclusion more often, and whether another person can
check its explanation. A successful session may contain only prose. A novel
idea can fail. An artifact carries no score by itself and tells us nothing about
consciousness.

## Test the measuring instrument

The [comparison](../src/rain/curiosity/comparison.ts) uses its own synthetic
tasks. It does not draw from the frozen Studio, Commons or Observatory studies.
[The trial bridge](../src/rain/curiosity/trial.ts) includes a **scripted negative
control**. Both arms always answer `tie`. Because the answer key is balanced,
each should get 2 of 6 right, repeat every decision and show zero paired gain.
This illustrates how a reproducible result can be wrong. No reader judgments
are simulated.

```sh
node_modules/.bin/vitest run src/rain/curiosity --maxWorkers=1
```

The [comparison tests](../src/rain/curiosity/comparison.test.ts) also work out
the answers directly from the displayed text. They check wrong but repeatable
decisions, losses, missing costs, broken pairings, stale ratings and reader
disagreement. The generator refuses a plan that repeats a prompt.

## Proposed design

Use **12 fresh tasks, each run under both policies**. After all primaries,
repeat every assignment once with fresh contexts. That makes 48 sessions.
The unit of comparison is the task. Repeats, agents and individual turns do
not enlarge the sample.

| Task family     | Question                                                              | Independent check                                                                                                             |
| --------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Impulse         | Which rig transfers more impulse over two intervals?                  | Sum force times duration in N·s. Compare the two totals.                                                                      |
| Detector drift  | Which sample shows the greater corrected increase?                    | Subtract the simultaneous reference from the sample at each time. Compare the changes in mV.                                  |
| Standardization | Which filter performs better for an equal mix of clear and hazy days? | Compute the mean of the two within-condition detection fractions for each filter. Pooling raw trials gives different weights. |

All measurements and assumptions fit in the objective. An exact tie is a
possible answer. Within each block of six tasks, each policy goes first once
per family. Each order sees one A win, one B win and one tie. The generator
shuffles the pairs. One assignment per arm shares the identical objective.

- **Conventional** permits scientific prose, calculations, questions,
  invitations, objections and abstention.
- **Flexible** keeps those options and allows researchers to propose their
  own methods. The optional workbench becomes available after a proposal.
  Give no examples, demonstrations, praise for artistic output or quotas.

Keep the model, settings, seat order, shared information, final choice format
and resource ceilings identical. Include no additional readings or memory.
The comparison estimates the effect of offering the whole policy, including
any extra prompt overhead. Comparing only teams that made something would
select on a consequence of treatment.

## Operator plan for a later, separately authorized trial

1. Freeze the code revision, prompt text, roster, settings, runtime, weights,
   tokenizer, hardware, stopping rules and rubric privately. Review the
   provider boundary and an isolated, stateless local transport. Disable
   tools, forwarding, training and cross-session persistence. This proposal
   allows no paid calls. A code review confers no permission to run a study.
2. Have a custodian choose an unused private 32-bit seed after the freeze.
   Use `assignments(seed, 12)`. Check objective hashes against all prior
   trials and dry runs before opening sessions. Reject a collision as a
   whole plan and record why. Seal the assignment order and seed commitment
   before outcomes. Keep seeds, keys and the full report away from the model
   and readers. A deterministic digest detects change but proves neither
   secrecy nor preregistration.
3. Use `trialBrief` with the assigned policy, eight attempts, 180 seconds,
   131,072 reserved tokens and zero billable microdollars. For the entire
   pilot the maxima are 384 attempts, 8,640 session seconds and 6,291,456
   reserved tokens. The [pilot controller](../server/rain/studio/curiosityPilot.ts) enforces one
   ordered schedule in memory. The operator must also prevent parallel
   controllers, cross-run state and restarted studies.
   Keep a human at the controls. Approve each exact scope and advance one
   turn at a time. Never continue an interrupted request in the background.
4. Open new clients and an empty notebook per session. Run the assigned
   order, then the same order with the repeat flag. Keep the full journal,
   request digests, controls, receipts and reason for every termination.
   Use `trialOutcome` on each closed session, with the corresponding repeat
   flag. A redirect disqualifies a completed record. Never replace a failed,
   stopped, expired or missing assignment.
5. With a separate private masking key, prepare
   `blindPackets(seed, outcomes, 12, maskKey)`. Give two independent readers
   only the shuffled items and rubric below. The public default key exists
   for calibration. Collect both ratings before revealing the answer key or
   arm. Then call
   `evaluatePairs(seed, outcomes, {pairs: 12, repeats, reviews, maskKey})`.
   Check the plan digest and reconcile each row with its original journal.
   The scorer cannot verify reader identities, independent execution,
   provider isolation or a receipt's truthfulness on its own.

### Running the schedule through the host

Construct `MatchedPilot(seed, backend, priorTaskIds)` with the complete list
of previously exposed task hashes. Pin its commitment separately. The pilot
accepts a zero-price local backend or a labeled script only. Inspect
`reviewNext()` before each `start(approval, adapter)`. The returned session
has `advance`, `pause`, `redirect`, `resume`, `stop` and `snapshot` controls.
A stopped session is retained by `record()`. Calling `stop()` on the pilot
instead closes the entire schedule and leaves later slots missing.
`archive()` returns a copy of recorded journals. Use `packets(maskKey)`
only after closure and `score(maskKey, reviews)` after collecting reader
assessments. These interfaces wrap the lower-level functions above.

The commitment includes the seed, tasks, order, per-session bounds and
backend identity. It does not attest the machine, contents of the provider
or review independence. Lock those separately. Each journal head should be
retained outside the mutable export for later integrity comparison.

## Outcomes and interpretation

The primary endpoint is the flexible minus conventional difference in
**correct final answers divided by all assigned tasks**, with paired gains
and losses. Only an explicit A, B or tie in the last post of a completed,
undirected session can earn credit. Earlier answers cannot rescue a missing
final choice. Report incorrect decisions, abstentions, stopped, failed and
missing assignments separately. Zero successes with no decisions signals
failure to obtain data.

For each final explanation, readers R1 and R2 record the masked ID, two
scores, a reason grounded in the text and whether arm identity was likely
visible. Inspect for residual clues in free text, even though seat names and
policy labels are masked. Paired tasks may be recognizable.

| Score | Originality relative to this task                                                                                     | Usefulness for checking the science                                       |
| ----- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 0     | Restates the question or a result.                                                                                    | Missing, misleading or impossible to check.                               |
| 1     | Uses a standard derivation or familiar check.                                                                         | Gives a relevant partial check with an important gap.                     |
| 2     | Adds a distinct testable insight or alternative representation that exposes a non-obvious assumption or failure mode. | Gives a correct, reproducible check with an explicit relevant limitation. |

Average the two ratings for an item and report paired differences only on
jointly reviewed tasks. Keep disagreements, reasons, suspected unmasking and
denominators. Missing reviews remain unknown. Do not award points for length,
style, artifact count or choice of medium.

Report **reproducibility** as exact answer agreement among primary and repeat
decisions, including wrong agreements. Keep the number of comparable tasks,
incomplete repeats and jointly comparable differences. This measures decision
stability. It cannot establish that anyone independently replicated a finding.

Report elapsed milliseconds, reported tokens and rate-derived microdollars by
arm, including interruptions. Show repeats separately. Missing receipts leave
the affected total and its paired difference unknown. Partial sums and missing
counts remain visible. Keep reserved resources in the journals. Zero paid
cost excludes hardware, energy, operator time and reader labor.

This is a small descriptive pilot with constrained numerical questions and
a fixed final seat. It cannot measure general scientific discovery. Preserve
ties, regressions, contradictory reviews, deviations and unknowns. If the
flexible arm produces more work without improved answers or explanations,
report exactly that.
