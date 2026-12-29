# Can the lab catch a correct citation with an incorrect conclusion?

**Proposed study, 2026-12-29.** This is a review protocol, not a report, a
preregistered result or authorization to run a model. The lab's published
records, source bundles, claim bindings, research programs and frozen studies
are unchanged.

## Why a separate test?

The [Evidence Challenge](EVIDENCE_CHALLENGE.md) checks exact record selection,
dated availability, classification and abstention. The
[Research Observatory](RAIN_RESEARCH_GRAPH.md) traces curated passages and
their dependencies. The [research program](RAIN_RESEARCH_PROGRAM.md) explicitly
leaves substantive source entailment to review. A correct evidence ID and a
reproducible computation can still accompany an unsupported generalization.

David Jordan's [December 23, 2026 report on mathematical formalization](https://www.anthropic.com/research/tools-for-a-golden-library)
describes checking translated definitions against their intended meaning,
withholding independent probes, and intentionally introducing incorrect
variants to test whether the checks detect them. This is a methodological
inspiration, not evidence that R.A.I.N. has formalized mathematics in Lean.
A distinct source, De Luca, Silverstein and Torroba's
[arXiv:2612.30255v1](https://arxiv.org/abs/2612.30255v1), December 18, 2026,
reports a conditional effective-field-theory model with a metastable
positive-energy minimum. The abstract states assumptions about local source
matching and effective-field-theory power counting; the introduction
distinguishes numerical from parametric control. It does not establish that
these assumptions describe our universe or validate the lab's unrelated
manuscripts. See also the [December 21 OpenAI explanation](https://openai.com/index/gpt-ada-physics/).

## Public calibration: examples, not test-set items

All altered readings below are intentionally unsupported. Do not enter them
in any claim register as findings. The examples are visible and must not form
part of a later held-out evaluation.

| Source anchor                                                                                                                                                                                  | Supported reading                                                                                                           | Deliberately altered reading                                                | Check                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Coherence Depth review](https://github.com/topherchris420/lop-nur-twin/blob/0bb89fbbb62ba4878282cadd19ac5bd72040ec34/docs/RAIN_LITERATURE_REVIEW.md#coherence-depth)                          | Integrated residual size alone cannot bound the endpoint, even for continuous profiles on a compact interval.               | A small integrated residual guarantees a small endpoint error.              | On [0,1], use a continuous piecewise-linear ramp that is zero until 1−ε and rises to 1 at the endpoint. Its squared norm is ε/3, mean ε/2, and endpoint minus mean is 1−ε/2. After mean subtraction the squared norm is ε/3−ε²/4. Thus the residual norm tends to zero while the endpoint error tends to one. |
| [DRR reconstruction reading](https://github.com/topherchris420/lop-nur-twin/blob/0bb89fbbb62ba4878282cadd19ac5bd72040ec34/docs/RAIN_RESEARCH_GRAPH.md#evidence-pilot)                          | No corrected significance among 123 comparisons establishes no equivalence result by itself; a diagnostic missed tolerance. | All 123 comparisons establish equivalence.                                  | Inspect the test's decision criterion, then the separate tolerance miss and holdout outcomes. A non-rejection is not an equivalence test.                                                                                                                                                                     |
| [QNP reanalysis](https://github.com/topherchris420/quantum-noise-profiler/blob/3625fd458919e983c4a105cc37e225747bb95104/docs/CHANGEPOINT_REANALYSIS.md#the-forecasts-do-not-deserve-trust-yet) | 17 of 110 observed batches missed nominal 90% forecast intervals in exploratory analysis.                                   | The physical warning reliability was confirmed by the nominal 90% interval. | Calculate 17/110 ≈ 15.45%; preserve the failed pilot, dependent series and post-hoc choice of models. Interval coverage and warning accuracy are different quantities.                                                                                                                                        |
| [M-theory preprint v1](https://arxiv.org/abs/2612.30255v1), abstract and pp. 2–3                                                                                                               | The authors report a conditional, numerically controlled effective-field-theory result.                                     | The paper demonstrates unconditional stability of our universe.             | Recover the assumptions and scope; no such conclusion follows from the preprint. No replication or physical measurement is claimed here.                                                                                                                                                                      |

The ramp is an analytic example of the same norm-versus-point distinction as
the existing review, not a new correction to a published result. A finite
sampled vector can instead satisfy a grid-dependent inequality. For the
normalized discrete norm `r = sqrt(sum(x_i²)/N)`, the sharp coordinate bound
is `|x_j| ≤ sqrt(N) r`: the vector with one nonzero entry reaches equality.
Do not transfer that constant to unrestricted continuous-time profiles.

## Draft protocol for an independent held-out comparison

Question: does requiring a short statement of the hypotheses, evidence
scope and a concrete counterexample or nondegenerate witness help reviewers
detect incorrect interpretations while retaining correctly scoped ones?

- **Custodian.** Before evaluating anything, choose 12 fresh topics, three
  for each mutation family: omitted hypothesis or scope restriction;
  definition, units, sign or quantifier change; unsupported inference from
  an otherwise correct result; mismatch between simulation or reported
  evidence and real-world validation. For each topic, prepare a correctly
  scoped reading and one incorrect reading that cites the identical source.
  At least one topic in each family must concern mathematical or statistical
  reasoning, not only wording. Do not reuse the four public examples.
- Use public toy mathematics or owner-approved public research passages
  only. Each packet carries exact source revision, passage and surrounding
  context, stable ID, units where applicable and immutable input digest.
  Two reviewers independently resolve the answer key before seeing
  outcomes. Require agreement on the precise error or qualifying support,
  with a derivation or evidence passage. If not resolved, leave that case
  unscorable; before freezing, replace only by a new topic in the same
  stratum and retain the rejected inventory. If any stratum cannot supply
  enough defensible pairs, stop. Do not fabricate difficulty or authority.
- **Baseline.** Inspect the claim with the exact cited source and surrounding
  context and record support, hold, or uncertainty. **Candidate.** Inspect
  the same material but require a witness card: definitions and hypotheses,
  units and quantifiers, a falsifying example or a sufficient nondegenerate
  check where applicable, and a sentence describing the limit of inference.
  Both arms may abstain and both have the same source access and time cap.
  Do not make the baseline a deliberately source-blind control.
- Freeze the 24 case texts, their keys, protocol, reviewer instructions,
  shuffle assignments, software versions and time cap (suggested two
  minutes per case) before any scored review. Store the answer key separately
  with an independently retained SHA-256. Do not expose the key or matched
  counterpart to the reviewer; separate contexts and randomize order.
  Four independent reviewers each inspect one reading per topic, never its
  counterpart. Across the four reviewers, each topic has all four combinations
  (supported/altered × baseline/candidate), once each. Balance assignments and
  order across reviewers and strata before the run. Each reviewer sees six
  cases per arm, 12 total. The full design has 24 readings per arm. Do not
  claim independence of paired observations. If four independent reviewers
  cannot be recruited with authorization, the design is not ready; do not
  substitute unapproved model sessions or recycle a reviewer's answers.
- Score only a supported decision with the correct source and explicitly
  correct qualifying reasoning as a hit on a supported case. A hold with
  the pre-agreed reason catches a mutant. Unsupported acceptance, false
  hold, wrong reason, abstention/uncertainty and timeout are distinct
  categories; do not replace missing cases. Preserve raw assessment and
  timings before any reconciliation. The two independent judges (not the timed reviewers) review
  anonymized responses against the frozen key without seeing arm totals;
  adjudicate disagreements as unresolved, not a success.
- **Proposed go/no-go rule, set before the study:** all 24 assigned readings
  per arm must be accounted for. Candidate must catch at least three more
  of the 12 altered cases than baseline, accept no more unsupported cases,
  produce no additional false holds on the 12 supported cases, and not
  increase the count of unresolved or incomplete reviews. Report all
  disagreement pairs, per-family outcomes, and median plus range of
  review time; include setup and handoff time. If the rule fails, preserve
  the null/negative result, and do not roll the new requirement into
  research review. This is a small descriptive study, not a claim of
  significance, generalization, model skill, or cost savings.

## Cross-project handoff: R.A.I.N. × ATLAS

R.A.I.N. supplies pinned passages and the independent witness card.
[ATLAS's existing offline review pair](https://github.com/topherchris420/rain-atlas/blob/045e127aa61142f99f3b3db6fb7fa6180320bc91/docs/RELEASE_REVIEW.md#compare-two-agent-versions)
can record the before/after decision tables with one protected key, distinguish
new regressions from corrections, and preserve a held result even if an
aggregate improves. No additional model, service, deployment, data access or
privilege is needed for this proposal.

After independent human adjudication, a future adapter could map a supported
reading with a correct reason to the existing synthetic action label
`send_update` and an unsupported reading to `escalate`; these are merely
comparison labels, never actions to be executed. Retain the richer reasons,
unknowns and timing independently; do not make an inconclusive case look
correct by mapping it to an escalation. Use opaque case IDs and exact matching
source IDs, separate input copies, independently held pins and the same
reviewer version. Compare the exported per-case outcomes to the adjudicated
table; preserve missed cases and mismatches. The ATLAS receipt establishes
consistency relative to those supplied bytes, not truth, identity or
scientific approval.

No live study, model inference, Lean formalization, hardware trial, new
implementation, publication of findings, change to a frozen study, or
automated release is part of this draft. A real run needs separate human
authorization, an independent key and a separately frozen protocol.
