# Prospective finite-clock hardware protocol

Status: simulation verified; hardware untested. Companion to https://github.com/topherchris420/lop-nur-twin/blob/main/docs/EMERGENT_TIME_CLOCK_READOUT.md. Do not alter the archived manuscript. This tests discrimination of two engineered channels, not emergent time, physical clock interactions, or curvature-to-rate dynamics.

## Preparation and measurement

Use two connected qubits C,S. Prepare H(C), CX(C,S), X(S). For A, leave the pair unchanged and apply independent uniform adjacent label offsets only in the separate clock-readout control. For B, independently choose identity or P(-pi/2) on S with equal probability per preparation. Use a seeded independent random schedule, retained by a blinded experiment coordinator; do not substitute exactly balanced branches within each decision batch. Preserve channel boundaries with barriers and inspect transpiled circuits to prevent preparation/analyzer cancellation or mechanism-dependent optimization. Match timing where possible. Apply P(-pi/4) on S, X(S), CX(C,S), H(C), measure both. Positive = 00; all other bit strings are negative. No postselection. Record all raw counts and ordered outcomes where available.

Separate control: randomly choose clock basis j=0 or 1 with equal probability, measure in basis u\_j,u\_(j+2) with u_j=(|0>+exp(-i*j*pi/2)|1>)/sqrt(2). Implement P(+j*pi/2) then H on C. Label j+2*b for bit b. For A report raw label minus independently sampled offset modulo 4; for B report raw label unchanged. Measure S in X,Y,Z on separate preparations. Compare the full joint label/system distributions, not merely visibility. Predefine an equivalence margin (proposed absolute joint probability difference 0.03) and use simultaneous confidence intervals; failure to reject difference is not equivalence.

## Calibration and locked decision

Record backend, UTC, qubit mapping, calibration snapshot, SDK versions, transpiler seed, circuit hashes, job IDs, gate counts and durations. Run computational basis readout controls for all four states, Bell preparation controls, phase sweep, and interleaved drift controls. Proposed pilot: 4096 independent preparations per hypothesis, separate from validation. Compute one-sided exact binomial lower bound L_A and upper bound U_B at 99.5% each. If L_A <= U_B stop. Choose n,k with binomial survival(k-1,n,U_B) <= .04 and CDF(k-1,n,L_A) <= .04; this leaves up to .01 joint calibration failure under stationary independent sampling. Freeze n,k, backend, circuits and exclusion policy before validation. If no feasible design within 10000 shots per batch, stop and report. Do not tune on validation.

## Independent validation

Proposed 200 independent batches per hypothesis, randomized and interleaved, with blinded labels. Report exact one-sided 95% confidence bounds for both observed error rates (97.5% each for simultaneous 95% coverage). Success requires both simultaneous upper bounds below .05; otherwise report inconclusive or failed. This validation has limited power near the threshold; increase the preregistered batch count or design for smaller nominal errors before collecting validation data if needed. Report all failures, leakage indicators, calibration drift, and batch-level dependence. If independence or stationarity is unsupported, binomial guarantees do not apply; report block-level results and redesign rather than treating correlated shots as independent. No optional stopping or replacement of failed batches except preregistered technical failure rules. Preserve raw and mitigated results separately; primary classification uses raw outcomes.

## Interpretation

A and B have identical ideal classical-label/system states; joint access before readout is essential. Engineered phase branches may be distinguishable through unintended timing or compilation differences, so use matched controls. The experiment cannot identify arbitrary unknown noise mechanisms or establish a new law of time. No hardware job has been submitted.
