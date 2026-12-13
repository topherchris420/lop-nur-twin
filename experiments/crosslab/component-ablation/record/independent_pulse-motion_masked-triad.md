# Selective-risk evaluation

Status: descriptive / exploratory.

Model: `independent_pulse/motion_masked`

Calibration-fixed threshold: 0.068535

| Scenario | Coverage | Selective risk | Abstention |
| --- | ---: | ---: | ---: |
| delayed_noisy_trace | 0.0 | null | 1.0 |
| motion_contact_loss | 0.3076923076923077 | 0.0 | 0.6923076923076923 |
| motion_heavy | 0.2222222222222222 | 0.0 | 0.7777777777777778 |
| noisy_trace | 0.2222222222222222 | 0.0 | 0.7777777777777778 |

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

Evaluation seconds: 0.028345449

Bootstrap intervals condition on fitted model and calibration threshold, assume independent sampled clusters, and do not cover model discrepancy or unseen shift. Sequence and spatial intervals are separate sensitivity analyses, not a crossed-cluster guarantee. Individual uncertainty scores are distinct from population metric uncertainty.
