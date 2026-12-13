# Component ablation: recorded synthetic results

Native TRIAD thresholds and operational counts agree with the independent host calculation.
These are pointwise descriptive comparisons over whole paired seed traces, not safety certificates.

## Four core arms, freshness off

All counts retain scheduled windows. Error risk is undefined when nothing is accepted or no pulse target exists.

| Generator / condition | Arm | Accepted / scheduled | Correct yield | Accepted-error risk | False accepted (no pulse) |
| :-- | :-- | --: | --: | --: | --: |
| circle/motion_heavy | Reference | 231 / 240 | 82.92% | 13.85% | undefined |
| circle/motion_heavy | CIRCLE alone | 214 / 240 | 83.75% | 6.07% | undefined |
| circle/motion_heavy | TRIAD + fixed estimator | 38 / 240 | 15.83% | 0.00% | undefined |
| circle/motion_heavy | CIRCLE + TRIAD | 34 / 240 | 14.17% | 0.00% | undefined |
| circle/motion_contact_loss | Reference | 168 / 240 | 61.67% | 11.90% | undefined |
| circle/motion_contact_loss | CIRCLE alone | 155 / 240 | 61.25% | 5.16% | undefined |
| circle/motion_contact_loss | TRIAD + fixed estimator | 38 / 240 | 15.83% | 0.00% | undefined |
| circle/motion_contact_loss | CIRCLE + TRIAD | 34 / 240 | 14.17% | 0.00% | undefined |
| circle/noisy_trace | Reference | 225 / 240 | 82.92% | 11.56% | undefined |
| circle/noisy_trace | CIRCLE alone | 208 / 240 | 81.67% | 5.77% | undefined |
| circle/noisy_trace | TRIAD + fixed estimator | 24 / 240 | 10.00% | 0.00% | undefined |
| circle/noisy_trace | CIRCLE + TRIAD | 21 / 240 | 8.75% | 0.00% | undefined |
| circle/delayed_noisy_trace | Reference | 211 / 240 | 78.33% | 10.90% | undefined |
| circle/delayed_noisy_trace | CIRCLE alone | 192 / 240 | 75.00% | 6.25% | undefined |
| circle/delayed_noisy_trace | TRIAD + fixed estimator | 0 / 240 | 0.00% | undefined | undefined |
| circle/delayed_noisy_trace | CIRCLE + TRIAD | 0 / 240 | 0.00% | undefined | undefined |
| circle/no_pulse | Reference | 0 / 240 | undefined | undefined | 0.00% |
| circle/no_pulse | CIRCLE alone | 0 / 240 | undefined | undefined | 0.00% |
| circle/no_pulse | TRIAD + fixed estimator | 0 / 240 | undefined | undefined | 0.00% |
| circle/no_pulse | CIRCLE + TRIAD | 0 / 240 | undefined | undefined | 0.00% |
| independent_pulse/motion_heavy | Reference | 240 / 240 | 63.75% | 36.25% | undefined |
| independent_pulse/motion_heavy | CIRCLE alone | 216 / 240 | 90.00% | 0.00% | undefined |
| independent_pulse/motion_heavy | TRIAD + fixed estimator | 75 / 240 | 31.25% | 0.00% | undefined |
| independent_pulse/motion_heavy | CIRCLE + TRIAD | 48 / 240 | 20.00% | 0.00% | undefined |
| independent_pulse/motion_contact_loss | Reference | 197 / 240 | 65.42% | 20.30% | undefined |
| independent_pulse/motion_contact_loss | CIRCLE alone | 156 / 240 | 65.00% | 0.00% | undefined |
| independent_pulse/motion_contact_loss | TRIAD + fixed estimator | 76 / 240 | 31.67% | 0.00% | undefined |
| independent_pulse/motion_contact_loss | CIRCLE + TRIAD | 48 / 240 | 20.00% | 0.00% | undefined |
| independent_pulse/noisy_trace | Reference | 239 / 240 | 63.75% | 35.98% | undefined |
| independent_pulse/noisy_trace | CIRCLE alone | 216 / 240 | 90.00% | 0.00% | undefined |
| independent_pulse/noisy_trace | TRIAD + fixed estimator | 73 / 240 | 30.42% | 0.00% | undefined |
| independent_pulse/noisy_trace | CIRCLE + TRIAD | 48 / 240 | 20.00% | 0.00% | undefined |
| independent_pulse/delayed_noisy_trace | Reference | 238 / 240 | 66.67% | 32.77% | undefined |
| independent_pulse/delayed_noisy_trace | CIRCLE alone | 195 / 240 | 81.25% | 0.00% | undefined |
| independent_pulse/delayed_noisy_trace | TRIAD + fixed estimator | 0 / 240 | 0.00% | undefined | undefined |
| independent_pulse/delayed_noisy_trace | CIRCLE + TRIAD | 0 / 240 | 0.00% | undefined | undefined |
| independent_pulse/no_pulse | Reference | 0 / 240 | undefined | undefined | 0.00% |
| independent_pulse/no_pulse | CIRCLE alone | 0 / 240 | undefined | undefined | 0.00% |
| independent_pulse/no_pulse | TRIAD + fixed estimator | 0 / 240 | undefined | undefined | 0.00% |
| independent_pulse/no_pulse | CIRCLE + TRIAD | 0 / 240 | undefined | undefined | 0.00% |

## Freshness and delayed detection

| Generator / condition | Combined accepted, freshness off → on | Newly matched beat opportunities at late probe (masked) |
| :-- | --: | --: |
| circle/motion_heavy | 34 → 34 | 0 |
| circle/motion_contact_loss | 34 → 34 | 0 |
| circle/noisy_trace | 21 → 21 | 0 |
| circle/delayed_noisy_trace | 0 → 0 | 329 |
| circle/no_pulse | 0 → 0 | 0 |
| independent_pulse/motion_heavy | 48 → 48 | 0 |
| independent_pulse/motion_contact_loss | 48 → 48 | 0 |
| independent_pulse/noisy_trace | 48 → 48 | 0 |
| independent_pulse/delayed_noisy_trace | 0 → 0 | 291 |
| independent_pulse/no_pulse | 0 → 0 | 0 |

The late audit is at decision time + 3 seconds with the original acquisition cutoff.
It never feeds the original decision. Beat counts are opportunities in overlapping windows, not unique events.

## What the readout can decide

The JSON includes every seed, all eight arms, and reconstruction, gating, freshness, and interaction contrasts.
Compare correct accepted yield with harmful acceptance. A smaller conditional error rate can reflect withholding useful answers.
An empty acceptance set identifies loss of availability; it cannot identify error among reported estimates.
The no-pulse control reports false accepted rates separately, since no heart-rate target exists.
No global winner or deployment readiness is declared from these pointwise intervals.

## Unresolved

- All arms share CIRCLE acquisition, beat detection and interval-rate machinery. This isolates named mechanisms, not entire branded systems.
- The alternative waveform retains CIRCLE's acquisition grid and IMU. It is a generator variation, not an independent instrument or laboratory.
- Twelve held-out seeds per stratum support a descriptive investigation, not a powered claim of safety or general robustness.
- No physical sensor, human participant, live model, original fly, or production runtime is involved.
- The archived negative assumption challenge remains unchanged and is not rescued by this follow-up.
