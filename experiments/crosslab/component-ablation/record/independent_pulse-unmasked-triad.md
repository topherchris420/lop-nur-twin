# Selective-risk evaluation

Status: descriptive / exploratory.

Model: `independent_pulse/unmasked`

Calibration-fixed threshold: 0.059654

| Scenario | Coverage | Selective risk | Abstention |
| --- | ---: | ---: | ---: |
| delayed_noisy_trace | 0.0 | null | 1.0 |
| motion_contact_loss | 0.38578680203045684 | 0.0 | 0.6142131979695431 |
| motion_heavy | 0.3125 | 0.0 | 0.6875 |
| noisy_trace | 0.3054393305439331 | 0.0 | 0.6945606694560669 |

`null` means insufficient information, never zero risk.

Validity:
```json
{
  "interpretation": "descriptive_exploratory; input attestations are not independently verified by the evaluator",
  "missing_required_evidence": true,
  "numerical_status": "not_applicable",
  "out_of_evaluated_distribution": [],
  "scientifically_unsupported": true,
  "statistical_status": "statistically_underpowered_or_unestablished",
  "validated_physical_confidence": false
}
```

Evaluation seconds: 0.050272998

Bootstrap intervals condition on fitted model and calibration threshold, assume independent sampled clusters, and do not cover model discrepancy or unseen shift. Sequence and spatial intervals are separate sensitivity analyses, not a crossed-cluster guarantee. Individual uncertainty scores are distinct from population metric uncertainty.
