# Which component earns its complexity?

This prospective, simulation-only study separates motion-based beat exclusion,
calibrated acceptance, and freshness. The protocol is committed before any new
evaluation outcomes are inspected. It extends the [compound-motion replication](../replication/)
and preserves the [negative assumption challenge](../assumptions/).

The exact local protocol and producer commits are retained in
[`source-history.bundle`](source-history.bundle). Its checksum, required base,
and contained revisions are listed in [`source-history.json`](source-history.json).
The publication connector creates new review commits, so this bundle preserves
the original commit identities without changing the protocol or run receipt.
After checking its SHA-256 against that metadata, recover those commits from a
clone containing the recorded base revision:

```sh
git bundle verify experiments/crosslab/component-ablation/source-history.bundle
git fetch experiments/crosslab/component-ablation/source-history.bundle refs/heads/codex/lop-nur-component-ablation:refs/remotes/research/component-ablation
```

## What this run found

The combined arm does not pass the registered usefulness screen in any of the
eight pulse-present generator/condition strata: its coverage is always below
25%. Zero observed accepted errors comes with substantial withholding. On the
alternative generator under motion, masking improves correct accepted yield
from 63.75% to 90%; adding the TRIAD gate then reduces it to 20%, while both
masked arms have zero observed accepted errors. The original CIRCLE waveform
shows a smaller, uncertain change in correct yield from masking, alongside
fewer incorrect accepted estimates.

Selected paired contrasts below use **percentage points per scheduled window**.
Intervals are the registered pointwise 95% percentile intervals over twelve
whole seed clusters. All arms, conditions, and contrasts remain in
[result.json](record/result.json); the generated [report](record/REPORT.md)
retains the absolute counts.

| Generator, motion-heavy | Contrast | Change in correct yield [interval] | Change in incorrect acceptance [interval] |
| :-- | :-- | --: | --: |
| CIRCLE | Add masking to reference | +0.83 [-1.67, +3.33] | -7.92 [-10.83, -4.99] |
| CIRCLE | Add gate to masked estimates | -69.58 [-73.33, -65.42] | -5.42 [-7.50, -3.33] |
| Alternative pulse | Add masking to reference | +26.25 [+23.75, +29.17] | -36.25 [-39.17, -33.75] |
| Alternative pulse | Add gate to masked estimates | -70.00 [-71.25, -68.75] | 0.00 [0.00, 0.00] |

With delayed delivery, both gated reconstructions accept nothing, so their
accepted-error risk is undefined. Freshness has no incremental effect after
that gate in this experiment. Without the gate, freshness rejects all 192
available masked CIRCLE estimates and all 195 available masked alternative
estimates. This documents a deadline/availability tradeoff; it does not establish
an accuracy benefit from freshness.

The fixed late probe adds 329 newly matched CIRCLE beat opportunities, with
three previously matched opportunities lost when the causal view expands,
for 326 fewer missed opportunities overall. The alternative generator adds
291 matches with none lost. All timely-delivery controls have zero new matches.
No-pulse traces yield no available or accepted rate estimates, although the
masked detector reports 85 false beat opportunities in each identical control.
The gate gets no incremental credit for those absent rate estimates.

Zero observed error and a degenerate empirical bootstrap interval do not imply
zero population error. The waveform dependence, severe gate withholding,
unidentified risk under complete abstention, and limited no-pulse fixture remain
unresolved. This result supports further independent investigation of the motion
masking mechanism; it does not justify advancing the combined gate as a generally
useful estimator or changing the archived negative conclusion.

## The comparison

CIRCLE creates estimates; TRIAD evaluates estimates and determines an acceptance
threshold. TRIAD alone is not a pulse detector. The four primary arms therefore
share a fixed CIRCLE detector and interval estimator:

| Arm | IMU beat exclusion | TRIAD calibrated gate |
| :-- | :-- | :-- |
| Reference | Off | Off |
| CIRCLE alone | On | Off |
| TRIAD with fixed estimator | Off | On |
| CIRCLE plus TRIAD | On | On |

Each arm is paired with freshness off and on. The common machinery is explicit:
the factorial comparison isolates these mechanisms, not whole-system independence.
Both existing pulse generators are retained. New fixed seeds exercise motion,
contact loss, a noisy trace, paired delayed delivery of the exact same noisy
samples, and a no-pulse false-positive control. The registered experiment is
descriptive; it has no asserted prospective power or physical validation.

Useful output is measured against **every scheduled window**. Coverage, correct
accepted yield, harmful acceptance, and error among accepted estimates are shown
together. No accepted estimates means undefined accepted-error risk. Uncertainty
resamples complete paired seed traces, never overlapping windows independently.

See [protocol.json](protocol.json) for the fixed seeds, factors, target, timing
rules, matching tolerance, and interpretation limits. It was committed in
`d1910f94068f9a939250d5407c2cbcd8d8bc2868` before the new implementation or outcomes.
This is local Git preregistration, not admission to the R.A.I.N. runtime registry.
The implementation must also be clean and committed before it may collect data.
The archived studies remain unchanged; new evidence belongs in a fresh directory.

## Reproduce

Use Python 3.12, NumPy 2.3.5, jsonschema 4.26.0, and Rust 1.100.0. The runner verifies the exact
revision and clean status of both sibling checkouts. The native TRIAD executable
is built with its committed Cargo lockfile; a Python approximation cannot replace
its receipt. From the repository root:

```sh
python -m pip install numpy==2.3.5 jsonschema==4.26.0
rustup toolchain install 1.100.0 --profile minimal
git clone https://github.com/topherchris420/circle.git ../circle
git -C ../circle checkout --detach 0f231ec41f3a1bd0cf47d347dc2b6068dc5fb7da
git clone https://github.com/topherchris420/triad.git ../triad
git -C ../triad checkout --detach 0b9867c280f1ffbc1b958eaae44b7e85988a8674
export OPENBLAS_NUM_THREADS=1
export RUSTUP_TOOLCHAIN=1.100.0
export CIRCLE_CHECKOUT=../circle
python -m unittest discover -s experiments/crosslab/component-ablation -p 'test_*.py'
python experiments/crosslab/component-ablation/run.py /tmp/component-ablation-new \
  --circle ../circle --triad ../triad --target /tmp/component-triad-build
python experiments/crosslab/component-ablation/run.py /tmp/component-ablation-new --verify
```

The output directory must not exist. Once a committed record is available,
`--verify` checks its source and artifact hashes, every scheduled denominator,
selected interval arithmetic, held-out split, paired delivery identity, native
TRIAD thresholds and operational counts, all factorial comparisons, and the
generated report. It needs no sibling checkout or Rust toolchain.

```sh
python experiments/crosslab/component-ablation/run.py \
  experiments/crosslab/component-ablation/record --verify
python experiments/crosslab/component-ablation/run.py \
  experiments/crosslab/component-ablation/record --replay \
  --circle ../circle --triad ../triad --target /tmp/component-triad-build
```

Full replay reacquires every trace through the pinned instrument, executes and
validates four native TRIAD reports, and compares all measurements and scientific
results to the record. Execution time and platform provenance are retained for
each run but are not claimed to be byte-identical. The CI job repeats this full
path and the archive mutation tests. Offline verification checks committed
measurements; full replay is the check on their acquisition.

## Reading the evidence

Each generator has four clean calibration seeds and twelve disjoint held-out
seeds per condition. Each seed contributes twenty scheduled, overlapping windows.
The resulting 2,560 records include 160 calibration windows and 2,400 test windows.
The 240 scheduled test windows in a condition are **twelve seed clusters** for
uncertainty, not 240 independent replications.

The noisy fixture adds seeded Gaussian noise with standard deviation 180 integer
sensor counts to the existing motion-heavy optical trace. Its delayed pair has
exactly the same channel values, sequence numbers, acquisition timestamps, and
reference target; only delivery shifts by three seconds. Estimation first filters
by availability at the original decision, then by the original acquisition
window. A second causal view at decision plus three seconds keeps that same
cutoff and reports newly matched reference beats. It is a late detection audit,
not a new estimate secretly substituted into the earlier decision.

The no-pulse fixture substitutes fixed optical DC levels plus the same seeded
noise. Any accepted rate is a false positive; there is no meaningful BPM target.
Detection diagnostics retain false, duplicate, missed, and late-matched beat
opportunities. Overlapping windows can count a reference beat more than once;
these are opportunity counts, not unique beats or independent trials.

The native TRIAD gate is calibrated separately for each generator and
reconstruction on the clean split, targeting 80% acceptance of available
estimates. This fits an acceptance cutoff on `1 - beat_coverage`; it does not
calibrate a probability of being correct. Boundary ties are accepted. A native
coverage denominator includes only available estimates; the host readout separately retains **all scheduled
windows** so missing estimates cannot disappear from the usefulness calculation.

The JSON includes all eight arms, every per-seed count, matched contrasts,
reconstruction-by-gate interactions, 1,000 deterministic paired seed resamples,
and counts of undefined risk replicates. If any bootstrap replicate has an empty
accepted set, that risk interval is withheld. These are pointwise descriptive
intervals, without multiplicity or power guarantees. Freshness effects under
timely delivery and the no-pulse control are explicit negative controls.

### Files

| File | Purpose |
| :-- | :-- |
| `protocol.json` | Prospectively fixed design, seeds, effects, decision rules, and limits |
| `acquire.py` | Actual CIRCLE acquisition and paired availability-filtered reconstructions |
| `analysis.py` | Denominators, beat matching, paired seed contrasts, and report rendering |
| `run.py` | Clean revision checks, immutable outputs, native receipts, offline verification, full replay |
| `test_components.py` | Hand-counted metrics, causal boundary cases, pairing, and archive tampering |
| `record/registration.json` | Protocol and source bytes, Git commits, dependency versions, and environment |
| `record/measurements.jsonl` | Per-window selected intervals, references, availability, and signal hashes |
| `record/*-input.json`, `record/*-triad.json` | Native evaluator inputs and validated receipts |
| `record/result.json`, `record/REPORT.md` | Recomputed machine-readable evidence and human readout |
| `record/sha256.json` | Byte hashes for every output artifact |

This follow-up does not erase the [refuted assumption study](../assumptions/).
The shared detector and acquisition grid limit attribution. A useful conditional
tradeoff remains a candidate for independent replication, not a physical result,
a safety certificate, or a deployment authorization.
