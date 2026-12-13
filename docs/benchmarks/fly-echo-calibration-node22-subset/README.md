# ECHO confidence audit

Retrospective, simulated diagnostics. The original evaluation and registered results are
unchanged.

Reference: `docs/benchmarks/fly-echo/report.json`, SHA-256
`fb374eea08a60dfeaff8fb11052c5b2a0873d5dac440bb7efa93f3afd3e2debf`.

Replay source: `35b8e8461370f0afcf2b88573e00e411ec781b5c`; digital-fly/9,
echo-self-model/v3; v22.18.0 on linux/x64.

Archive comparison: 1/4 state hashes and 4/4 legacy metric sets match. Legacy reliability
comparison: 0/0 complete seed groups match, including the original rounding before ECE.
Seed subsets do not claim group-level parity.

## Comparable confidence populations

Confidence, eligible accuracy, Brier, ECE and signed gap use the same events. Positive
signed gap means overconfidence under the recorded scoring rule. JSON retains unrounded
values; this table rounds only for display.

| Cell / arm         | Eligible / considered | Missing | Excluded | Missed | Accuracy (all / eligible) | Confidence |    Brier |      ECE | Signed gap |
| :----------------- | --------------------: | ------: | -------: | -----: | :------------------------ | ---------: | -------: | -------: | ---------: |
| development / full |               29 / 29 |       0 |        0 |      0 | 0.965517 / 0.965517       |   0.994639 | 0.034117 | 0.036781 |   0.029122 |

## Legacy and full-precision ECE

The legacy ECE rounds each bin's mean confidence and accuracy to four significant figures
before aggregation, then rounds the result. The audit aggregates unrounded values. Both
are retained for a direct comparison; an arithmetic difference does not establish improved
calibration.

| Cell / arm         | Legacy rounded ECE | Full-precision ECE | Full minus legacy | Archive bin agreement |
| :----------------- | -----------------: | -----------------: | ----------------: | :-------------------- |
| development / full |           0.036820 |           0.036781 |         -0.000039 | seed subset           |

## Reliability by confidence bin

### development / full

| Confidence bin | Events | Mean confidence |  Accuracy | Signed gap |
| :------------- | -----: | --------------: | --------: | ---------: |
| [0, 0.7)       |      0 |       undefined | undefined |  undefined |
| [0.7, 0.9)     |      0 |       undefined | undefined |  undefined |
| [0.9, 0.97)    |      3 |        0.962978 |  1.000000 |  -0.037022 |
| [0.97, 1]      |     26 |        0.998292 |  0.961538 |   0.036753 |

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
