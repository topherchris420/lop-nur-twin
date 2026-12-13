# ECHO confidence audit

Retrospective, simulated diagnostics. The original evaluation and registered results are
unchanged.

Reference: `docs/benchmarks/fly-echo/report.json`, SHA-256
`fb374eea08a60dfeaff8fb11052c5b2a0873d5dac440bb7efa93f3afd3e2debf`.

Replay source: `ef545b555a156a26da898128d866bc9aa2e929b6`; digital-fly/9,
echo-self-model/v3; v24.24.0 on linux/x64.

Archive comparison: 76/144 state hashes and 144/144 legacy metric sets match. **Archive
gate: FAILED — exact archived replay remains unresolved.** Legacy reliability comparison:
6/6 complete seed groups match, including the original rounding before ECE. Seed subsets
do not claim group-level parity.

## Comparable confidence populations

Confidence, eligible accuracy, Brier, ECE and signed gap use the same events. Positive
signed gap means overconfidence under the recorded scoring rule. JSON retains unrounded
values; this table rounds only for display.

| Cell / arm                     | Eligible / considered | Missing | Excluded | Missed | Unconcluded / no-change conclusions | Accuracy (all / eligible) | Confidence |    Brier |      ECE | Signed gap |
| :----------------------------- | --------------------: | ------: | -------: | -----: | :---------------------------------- | :------------------------ | ---------: | -------: | -------: | ---------: |
| development / full             |             161 / 161 |       0 |        0 |      0 | 0 / 0                               | 0.981366 / 0.981366       |   0.994450 | 0.017777 | 0.013084 |   0.013084 |
| development / motion_gated     |             161 / 161 |       0 |        0 |      0 | 0 / 0                               | 0.515528 / 0.515528       |   1.000000 | 0.484472 | 0.484472 |   0.484472 |
| development / no_metacognition |             161 / 161 |       0 |        0 |      0 | 0 / 0                               | 0.987578 / 0.987578       |   0.979612 | 0.012532 | 0.007966 |  -0.007966 |
| held-out / full                |             139 / 149 |      10 |        7 |     10 | 0 / 0                               | 0.879195 / 0.870504       |   0.988318 | 0.121806 | 0.117814 |   0.117814 |
| held-out / motion_gated        |             139 / 149 |      10 |        7 |     10 | 0 / 0                               | 0.416107 / 0.374101       |   1.000000 | 0.625899 | 0.625899 |   0.625899 |
| held-out / no_metacognition    |             139 / 149 |      10 |        7 |     10 | 0 / 0                               | 0.778523 / 0.762590       |   0.966751 | 0.214341 | 0.204161 |   0.204161 |

## Legacy and full-precision ECE

The legacy ECE rounds each bin's mean confidence and accuracy to four significant figures
before aggregation, then rounds the result. The audit aggregates unrounded values. Both
are retained for a direct comparison; an arithmetic difference does not establish improved
calibration.

| Cell / arm                     | Legacy rounded ECE | Full-precision ECE | Full minus legacy | Archive bin agreement |
| :----------------------------- | -----------------: | -----------------: | ----------------: | :-------------------- |
| development / full             |           0.013110 |           0.013084 |         -0.000026 | true                  |
| development / motion_gated     |           0.484500 |           0.484472 |         -0.000028 | true                  |
| development / no_metacognition |           0.007975 |           0.007966 |         -0.000009 | true                  |
| held-out / full                |           0.117800 |           0.117814 |          0.000014 | true                  |
| held-out / motion_gated        |           0.625900 |           0.625899 |         -0.000001 | true                  |
| held-out / no_metacognition    |           0.204200 |           0.204161 |         -0.000039 | true                  |

## Reliability by confidence bin

### development / full

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |     13 |        0.948869 |  0.923077 |   0.025792 |
| [0.97, 1]      |    148 |        0.998454 |  0.986486 |   0.011967 |

### development / motion_gated

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |      0 |       undefined | undefined |  undefined |
| [0.97, 1]      |    161 |        1.000000 |  0.515528 |   0.484472 |

### development / no_metacognition

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |     43 |        0.931626 |  0.953488 |  -0.021862 |
| [0.97, 1]      |    118 |        0.997098 |  1.000000 |  -0.002902 |

### held-out / full

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |     22 |        0.941540 |  0.590909 |   0.350631 |
| [0.97, 1]      |    117 |        0.997114 |  0.923077 |   0.074037 |

### held-out / motion_gated

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |      0 |       undefined | undefined |  undefined |
| [0.97, 1]      |    139 |        1.000000 |  0.374101 |   0.625899 |

### held-out / no_metacognition

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |     65 |        0.934861 |  0.630769 |   0.304092 |
| [0.97, 1]      |     74 |        0.994763 |  0.878378 |   0.116384 |

## Limits and next decision

- Retrospective simulator diagnostics on already examined evaluation seeds; not a new
  confirmatory experiment.
- The reference is fly-echo/report.json, not the registered ECHO-02 run with accuracy
  0.919 versus 0.537.
- Brier scores confidence in correctness under the existing attribution rule, not a full
  multiclass probability vector.
- Misleading-sense events are excluded. Missing confidence is never imputed; accuracy and
  confidence metrics expose their different denominators.
- The legacy rule can count a missed obstacle as correct because it did not blame the
  body. That scoring rule is unchanged.
- A completed no-change explanation may have confidence. It is counted separately from an
  inquiry without a conclusion, using the recorded conclusion latency.
- Pooled changes within a seed are dependent. These descriptive metrics have no
  independence-based significance claim or confidence interval.
- ECE is bin-dependent and unsigned. The signed gap can cancel between bins; inspect the
  bin counts and signed gaps.
- A manifest detects changes relative to its recorded hashes. It is not a signature or
  proof of authorship; replay-check tests the recorded events against the current pinned
  code.

Use these diagnostics to identify confidence strata worth investigating. Any change to the
controller or a fitted calibrator needs a separate development set and a new evaluation
protocol; this audit does not authorize tuning on these seeds.
