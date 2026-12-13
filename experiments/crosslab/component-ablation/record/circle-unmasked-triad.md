# Selective-risk evaluation

Status: descriptive / exploratory.

Model: `circle/unmasked`

Calibration-fixed threshold: 0.064662

| Scenario | Coverage | Selective risk | Abstention |
| --- | ---: | ---: | ---: |
| delayed_noisy_trace | 0.0 | null | 1.0 |
| motion_contact_loss | 0.2261904761904762 | 0.0 | 0.7738095238095238 |
| motion_heavy | 0.1645021645021645 | 0.0 | 0.8354978354978355 |
| noisy_trace | 0.10666666666666667 | 0.0 | 0.8933333333333333 |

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

Evaluation seconds: 0.10399538

Bootstrap intervals condition on fitted model and calibration threshold, assume independent sampled clusters, and do not cover model discrepancy or unseen shift. Sequence and spatial intervals are separate sensitivity analyses, not a crossed-cluster guarantee. Individual uncertainty scores are distinct from population metric uncertainty.
