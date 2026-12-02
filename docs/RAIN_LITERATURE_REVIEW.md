# R.A.I.N. Lab literature review and paper errata

**2026-11-28 · Evidence review, not new experimental findings.** The lab is an
open research notebook: a reader should be able to tell what was proved, what
only replayed, and what would change the conclusion.

This pass inventories all 17 documents in the [bundled corpus](../src/rain/data/corpus.json),
pinned in the [source manifest](../src/rain/data/source.json), and reviews the
main public research programmes in the [archive index](README.md). The list
includes a third-party manuscript and an institutional byline; it is not an
assertion that all the documents are peer reviewed or by one person. The rows
are a revision queue, not a line-by-line certification. Exact mathematics and
archival checks are separated from suggested tests. Sealed reports, imported
manuscript bytes, study criteria and outcomes remain unchanged.

## Corrections to prioritize

### Two state-space curvature manuscripts

In _Emergent Time and Quantum Correlations_ (§III.D–E) and _Geometric Dynamic
Location Theory_ (§III.C–D), the displayed Fubini–Study line element
`ds² = dα² + sin²(α)cos²(α) dβ²` becomes
`ds² = (dθ² + sin²(θ) dβ²)/4` under `θ = 2α`. It is locally the
round sphere of radius 1/2, with Gaussian curvature 4 and intrinsic scalar
curvature 8 under the paper’s normalization. The two-state Bell and GHZ
families shown use the same two-dimensional metric for every `N ≥ 2`. The
claimed sign reversal and inverse-size decay do not follow. The very
different product-state family is not a change of curvature within this
manifold. Retain the isometric-family result; mark any dynamical law
coupling curvature to a clock or rate as an additional hypothesis.
Compare the [state-space geometry](https://arxiv.org/abs/gr-qc/9706069)
and [quantum reference frames](https://doi.org/10.1038/s41467-018-08155-0),
which are related ideas, not tests of this coupling.

The dimensional argument in _Geometric Dynamic Location Theory_ §IV also
needs replacement: `Mₚℓₚ = ℏ/c`, so dividing by `Mₚ²ℓₚ²` does not
produce the stated tiny dimensionless number. In SI it has inverse
`kg² m²` units if the curvature is dimensionless. A measured bound
requires a dimensionally complete, identifiable response model.

### Finite-clock readout control

The [Emergent Time revision and numerical verifier](EMERGENT_TIME_CLOCK_READOUT.md)
show that clock-label noise can reduce conditional phase information while
leaving the prepared joint state and its curvature unchanged. For matched
noise, reported-label and system data alone cannot distinguish this from
physical dephasing. The note derives a separate joint measurement that can
under stated assumptions. This is a two-qubit model, not an atomic-clock result.

### Coherence Depth

- **Withdraw the pointwise bound in §V.B, Proposition 12, and any error
  percentages inferred from it.** With `T = 1`, let the signal be 1 on
  `[1−ε,1]` and 0 elsewhere. Its endpoint is 1 and its L² norm is
  `√ε`. Subtracting its limiting mean leaves endpoint error `1−ε`;
  small integrated residual does not control that point. A finite sampled
  inequality can be stated with its grid-dependent constant, or a continuous
  one with an explicit regularity/norm assumption.
- **Keep the finite multiplier analysis, with a scope correction.**
  Guard the zero-norm input to the depth ratio. The largest non-DC
  multiplier is a rate bound, not a required observed rate: a signal with
  no first-bin power cannot attain the first-bin rate. State whether the
  asymptotic quantity is power, norm, or residual to the DC limit.
  An off-grid or damped mode spills across bins. Equal spectra with
  different phases share the same norm-based depth profile; do not infer
  unique phase organization. Document how the reported α was selected
  relative to the grid and keep distinct held-out/null checks.
- **Do not replace a prime-counting identity by a heuristic.** Passing
  from ψ to π requires partial summation and the prime-power correction.
  The integral term contains a main contribution of order
  `x/log²(x)`, not a remainder of order `√x`. A clean alternative is
  to analyze an explicitly defined ψ signal with its summation convention.

The verified [Alpöge release](https://alpo.ge/remark.pdf) and the
[Lean FRO/Mathlib statement](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)
concern the classical Riemann Hypothesis. [Rubinstein’s independent checks](https://www.math.uwaterloo.ca/~mrubinst/alpoge_claude_grh/)
also document the compact formal development and the stated Dirichlet GRH
scope. That is not validation of this statistic, a numerical proof from
Coherence Depth, or a journal-review claim. No Lean proof was run for this
repository review. The [OpenAI math change history](https://github.com/openai/math/blob/main/history.md#october-7-2026)
also shows why a paper citation needs a revision and status; the current
bundled index already handles the previously withdrawn families.

### Finite geometric instructions: keep the exact toy result

In _Reality Built on a Finite Set of Geometric Instructions_, the displayed
shift gives the Schrödinger-form spatial term `+i c σz ∂x`, not the
opposite sign printed in Eq. (12). In units `ℏ = c = 1` a consistent
covariant convention is `γ⁰ = σx`, `γ¹ = i σy`, with signature
`(+,-)`. The printed identity matrix for γ⁰ cannot anticommute
as required. In the free 1+1-dimensional walk the step is unitary and
its exact trace gives `cos(E Δt) = cos(m Δt) cos(k Δx)`. Near zero
momentum and with `Δx = c Δt`, the energy approaches the free continuum
dispersion with a quadratic step-size error at fixed nonzero continuum
energy. The step also changes sign under `k Δx → k Δx + π`; describe
the zone-edge counterpart separately, not as another low-energy particle.

Use the [independent Dirac quantum-walk convergence result](https://arxiv.org/abs/1307.3524)
and the [Gupta and Short preprint](https://arxiv.org/abs/2601.15885) for
comparison. This is a positive, checkable spinor result. It is not a photon
or gauge-field calculation, does not imply a universal cutoff, and does
not predict a qubit ceiling. A state with `2ⁿ` nonzero amplitudes need
not be prepared using `2ⁿ` gates; `n` Hadamards already furnish a
counterexample. Section 5 should also correct the dimensional mismatch
in the photon-delay ansatz and the Schwarzschild area-law coefficient
(`S/kB = 4πGM²/(ℏc))); neither formula counts this model’s microstates.

## Paper-by-paper revision queue

The inventory counts documents in the frozen bundle, not independent
research results. The categories below are a reading guide; the original
files and source digests stay intact.

### Dynamic Resonance Rooting: which version to read

The [November 25, 2026 v3 manuscript, _Calibrated Resonance and Lead–Lag
Diagnostics for Complex Adaptive Systems_](https://github.com/topherchris420/dynamic-resonance-rooting/blob/1b1ab6b7372d3457c5a2760789f60d2def3dc49d/paper/drr-v3/main.pdf)
is the current public paper linked by the DRR project. The imported
_Computational Framework_ is a historical snapshot of the same research
line, not a second active paper. The Friction Mechanism paper develops a
separate optimization proposal and stays a distinct entry.

The [registered reconstruction and replay](https://github.com/topherchris420/dynamic-resonance-rooting/blob/715267186343866511dc2201548444a3e7707b76/results/expected/v3_reconstruction/README.md#replay-the-registered-study)
recovered the twelve preregistered findings. None of the 123 comparisons
was significant after correction; that does not establish equivalence,
and a separate long-run diagnostic missed its registered tolerance. The
manuscript also reports three external holdouts that did not support their
claims. Use v3's limitations when citing present-day results.

### Other research manuscripts and historical drafts

| Pinned manuscript                                       | What to keep, correct, or test next                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bidirectional Spiral Interference                       | Keep the geometric interference construction. Test on a dimensionless toy field with a declared domain and boundary condition, against phase-scrambled and single-spiral controls at matched amplitude. Distinguish structure set by the inputs from any emergent effect. Do not describe intensity maxima as gravitational attraction without a bridge to a physical observable.                                                                                                                                                                                                                                                                                                               |
| Bounding the Scalar Coupling Constant                   | Fix §II’s units. For a constant fractional frequency residual `y`, the phase is `2πν₀Ty` at carrier frequency `ν₀`; clock-ratio precision alone is not an interaction bound. The [Aeppli et al. ratio report](https://arxiv.org/abs/2512.21428) and the [2021 BACON comparison](https://www.nature.com/articles/s41586-021-03253-4) establish metrology, not this theory. Follow the discipline of a [model-specific clock analysis](https://arxiv.org/abs/2212.05721): identify a differential response, nuisances, data and interval construction before reporting a limit.                                                                                                                   |
| Coherence Depth                                         | Correct the pointwise bound, actual rate and prime-counting passage [above](#coherence-depth). Retain it as a finite signal diagnostic, not proof or verification of a number-theory theorem.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Dynamic Resonance Rooting (Friction Mechanism)          | Keep the periodic learning-rate rule as a testable optimizer variant, separately from the physical analogy. Table I gives 25% fewer reported steps on one toy benchmark, not global convergence or a universal efficiency result. Freeze objective-evaluation and restart budgets; compare with constant and [cosine-restart schedules](https://arxiv.org/abs/1608.03983), log failures and energy units separately, and include a matched randomized-phase control before attributing gains to phase.                                                                                                                                                                                          |
| Dynamic Resonance Rooting                               | The pinned _Computational Framework_ text is an earlier manuscript. Read the [25 November 2026 v3 manuscript](https://github.com/topherchris420/dynamic-resonance-rooting/blob/1b1ab6b7372d3457c5a2760789f60d2def3dc49d/paper/drr-v3/main.pdf) for the current method and results. Keep the oscillator example as a bounded demonstration. On new validation panels, score error and abstention separately for direct, observed-common-driver, and latent/ambiguous cases. Lead–lag is not causal identification.                                                                                                                                                                               |
| Location is a Dynamic Variable                          | In §§III–IV the proposed matrix element yields a multiplication kernel `ω(x)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ⟨ϕ(x) | ϕ₀⟩ | ²`, not generically a position operator. State the axis, units, and calibration; a constant kernel is the identity times a constant. Normalize the probability perturbation (subtract its baseline mean at first order), and separate explicit action terms from later assumptions. An unmodeled interaction is not evidence of relocation. |
| Project 33-N                                            | Classify as a preliminary engineering study, not a validated guidance, flight, or safety result. No implementation, performance improvement or additional technical review in this pass.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Reality Built on a Finite Set of Geometric Instructions | Keep the unitary [free walk correction](#finite-geometric-instructions-keep-the-exact-toy-result). Withdraw quantitative photon and hardware predictions from supported claims until independently derived and tested.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Recursive Resonance Stabilization                       | For a fixed finite discrete Fourier mask with `0 ≤ M ≤ 1`, iteration gives coefficients `M[k]ⁿ X[k]`. Only unit-gain bins survive the infinite limit; norm retention is an amplitude ratio (square for energy). A finite box-counting slope is not proof of a fractal attractor. Compare same-bandwidth filters and phase-randomized signals; the illustrative biosignal figures are not clinical evidence.                                                                                                                                                                                                                                                                                     |
| Resonant Dynamics of Sovereign Debt                     | Credit the printed Vers3Dynamics byline. For the February CBO vintage, Table 1-1 gives FY2030 debt held by the public as 107.7% of GDP and FY2036 as 120.2%; Table B-2 gives FY2026 nominal GDP $31.902T. The manuscript’s 132.5% toy recurrence is an illustrative +1 percentage-point interest–growth case, not CBO’s baseline. State nominal quantities, stock-flow exclusions, and release versus revision dates; do not splice later actuals into the baseline. See the [official printed tables](https://www.govinfo.gov/content/pkg/CMR-Y10-00199317/pdf/CMR-Y10-00199317.pdf) and the [October 2026 sensitivity study](https://www.cbo.gov/publication/62809) as a separate comparator. |
| Resonant Intelligence                                   | An independent arithmetic check reproduced the constructed common-input example: 64 of 64 picked lag 4, with median correlation about 0.9255 before and 0.0277 after oracle-driver residualization. Keep the narrow counterexample, not a DRR-wide error estimate. Score abstention alongside edge recovery, and distinguish measured external context from a measured variable affected by the system; compare [Popescu et al.](https://proceedings.mlr.press/v306/popescu26a.html).                                                                                                                                                                                                           |
| Temporal Re-Localization via Scalar Resonance           | Label the energy scaling and clock residual as ansätze. A clock with smaller residual noise cannot falsify a model without a specified nonzero response, and a phase shift is not motion through time. The [standard teleportation protocol](https://doi.org/10.1103/PhysRevLett.70.1895) transfers state using shared entanglement and a classical message; it does not move matter or permit signaling without that message.                                                                                                                                                                                                                                                                  |

### Quantum geometry: one research line, two retained drafts

These drafts share a curvature calculation rather than providing independent
evidence. Keep their distinct questions and original texts, and apply the
[common correction](#two-state-space-curvature-manuscripts) to both.

| Pinned manuscript                      | What to keep, correct, or test next                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Emergent Time and Quantum Correlations | Keep relational-time motivation and the exact metric. The positive intrinsic curvature [calculation above](#two-state-space-curvature-manuscripts) holds for the displayed family; the rate postulate and empirical implications need separate derivations. See the [finite-clock revision](EMERGENT_TIME_CLOCK_READOUT.md) for an explicit readout-control calculation. |
| Geometric Dynamic Location Theory      | Use the same positive-curvature correction, specify the dimensions of every coupling, and withdraw the numerical suppression estimate until it follows from a complete response law.                                                                                                                                                                                     |

### External reference, not a lab-authored manuscript

| Pinned manuscript      | What to keep, correct, or test next                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guarino Industries LLC | Correct attribution: _The Guarino Similarity Metric_, Brian Guarino (2026), third-party supplied text. [Buckingham’s dimensional analysis](https://journals.aps.org/pr/abstract/10.1103/PhysRev.4.345) provides a comparison. Dimensionless does not prove invariance under physical scale changes or validation on measured data. Tables using stipulated parameters remain illustrations. |

### Engineering disclosures, not research findings

| Pinned manuscript                                     | What to keep, correct, or test next                                                                                                                                                            |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Integrated Plasma Confinement                         | Mark inventor disclosure/proposed apparatus, not a peer-reviewed or measured result. Do not use it as supporting evidence for achieved performance. No engineering extension is in scope here. |
| System and Method for Active Environmental Modulation | Label as a proposed engineering disclosure, not observed performance or validated safety. No operational design or performance work in this review.                                            |

## Digital flies

The [claims register](RESEARCH_CLAIMS.md) now puts the outcome in the headline.
Its reduced FlyWire circuit held-out test compares **counts, not spike times**:
109 of 110 trials matched counts across kept neurons; 107 of 107 without a
closure violation matched. MN9 mean rates met the prespecified tolerance in
each condition. This compares two simulations, not feeding in living flies.
The separate synthetic integrator parity check does compare spike times.
The reviewed BANC v888 graph and the [public BANC import](BANC_PUBLIC_GENESIS.md)
are different projections; neither should be substituted for the archived FAFB
result. The [primary FlyWire paper](https://www.nature.com/articles/s41586-024-07558-y)
is anatomical evidence, not validation of this simulator.

[Minnick et al., November 19 preprint v2](https://arxiv.org/html/2610.33881v2)
shows behavior in one simulated connectome/body setup under fixed sensory and
motor rules; even its supplement has a fixed-valence rescue in one assay.
[Muñoz Arias, November 23 preprint v1](https://arxiv.org/html/2611.31644v1#S3.F7)
tests a rebuilt loop that did not reach its original fidelity criterion and
finds strong dependence on the engineered interface. Neither independently
validates EVA or ECHO. A clean next _research-copy_ test would distinguish
readout, fixed behavior rule and closed-loop contribution with matched
ablations. Choose metrics and seed panels before looking at the answers.
For a separate behavioral calibration, [Ispizua et al., preprint v2](https://www.biorxiv.org/content/10.64898/2026.05.03.722293v2)
offers a candidate for comparing speed-conditioned stance and leg timing;
verify species, raw-versus-retargeted measurements, access and terms first, and
hold out animals/sessions rather than interleaved frames.

The sealed metrology records also independently recompute to approximately
−0.0113 J for active minus baseline in weak legs, −0.675 meals, and −0.0429 J
in severe weak legs. These are re-derived paired means from the archived
simulations, not new runs or a beneficial effect. Leave the original
confidence intervals and prespecified decisions in the
[metrology report](ECHO_INTELLIGENCE_METROLOGY.md).

## Noeterra and the twin

The [Noeterra memory-ablation report](NOETERRA.md#first-results-simulated)
shows directional consistency on a second seed panel, not confirmation under
an identical frozen criterion. On `sim/2`, the [first report](benchmarks/noeterra-civilization/CV-e39cbe630deb5e6bb1e8b99c/report.md)
records a mean paired change of −3.667 with a minimum reduction of 1; the
[second report](benchmarks/noeterra-civilization/CV-42f24afb3263a942d293016d/report.md)
records −4.000 with a minimum reduction of 50. Each had six seeds in the
expected direction, but only the first met its own rule. The earlier sim/1
archive reuses seeds and does not count as an independent confirmation. Keep three checks distinct: replay the same
engine, independently implement a small rule fixture, and compare to external
observations if the work later makes an empirical claim. [Morris, White and
Crowther](https://arxiv.org/abs/1712.03198) provide a simulation-design
framework (aims, data-generating process, estimand, methods, measures).
[Antunes et al.](https://doi.org/10.1007/s40747-026-02546-3) give a recent
independent example of sensitivity to otherwise easy-to-miss implementation
choices. Consider fixed tie handling and update order, separate planning and
evaluation seeds, and per-seed outcomes with Monte Carlo uncertainty.

For the [white paper](WHITE_PAPER.md), validation of the evidence format, cited
source scope, and reproducibility of the visual model is not external
confirmation of historical, physical, or operational claims. The projections,
archives and the accompanying fictional experiences are separate evidence
classes. This review does not add site data or change the reconstruction.

## R.A.I.N. evaluation and lab handoff

[OpenAI PaperBench](https://openai.com/index/paperbench/) separates subcriteria
and independently evaluates its grading system. The
[ReplicatorBench camera-ready report](https://arxiv.org/abs/2602.11354v3) also
separates retrieving appropriate evidence, executing, and interpreting it,
including negative cases. Borrow the separation, not their scores. Passing
the native compiler and replay does not establish source entailment;
the frozen scripted draft’s citation to the lab’s debt manuscript is context
only, not support for the crowd-simulator interpretation. Its different seed
panels and absolute counts do not identify a population interaction.

The four-pair live learning preset could not pass its existing two-sided
exact sign-test threshold: four wins gives p = 0.125; the actual run
completed zero pairs. This is a feasibility result only. Future designs
should freeze rubrics, comparable budgets, corpus version, expected ties,
and how missing pairs are counted. The [Anthropic judgment-call study](https://www.anthropic.com/research/agents-judgment-calls)
motivates collecting a reviewer’s initial judgment before showing a model’s
preferred answer. It does not establish that this mitigation works in R.A.I.N.,
or make a separate call to the same model independent review.

An archive-verification gap predates this review: `rain:scientific:verify`
tries to rebuild the older Gemma graph with the current default corpus,
and reports a graph reconstruction mismatch on the unmodified base as
well as this change. Preserve the archive; restore verification in a
separate change using the historical pinned inputs rather than rewriting
the old graph.

The [collaboration guide](RAIN_COLLABORATION.md) assigns the review lanes.
For each paper or claim, keep a handoff with:

1. **James:** the exact claim, evidence class and version, with one rival explanation.
2. **Luca:** the smallest comparator or counterexample, one prespecified observable, and a decision rule.
3. **Jasmine:** the assumption most likely to fail, what is missing, and what result would reverse the decision.
4. **Elena:** the cited source span, the independently checked arithmetic or replay, the scope of that check, and any unresolved dissent.

The host and human operator keep their existing authority. This review is
shared reading material, not a loaded prompt, authorization to execute, model
training, or evidence that another seat has read it. Later passes should link
back to exact revisions, preserve null results and note what changed the
decision. A new finding goes in an addendum or a clearly versioned manuscript
revision, never into a sealed past result.
