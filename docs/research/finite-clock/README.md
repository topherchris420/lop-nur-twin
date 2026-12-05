# Finite-clock discrimination: power-aware design

This is an offline companion to the [original prospective protocol](../../finite_clock_hardware_protocol.md). It tests how well a joint measurement could distinguish two engineered qubit channels. It does not test a theory of time, establish device performance, or alter the archived manuscript. No hardware jobs were submitted.

## Decision rule

The original 200-batch design allows three wrong classifications per arm. If both true error rates are 4%, each arm has a 3.95% probability of passing and, under between-arm independence, both pass about 0.156% of the time.

Use an independent pilot of 4,096 preparations per hypothesis. Assign B's phase independently for each preparation. Form one-sided 99.5% exact pilot bounds for the probability of a raw `00`: a lower bound for A and an upper bound for B. Stop if the bounds overlap. For each candidate batch allocation, search integer batch lengths and thresholds using the conservative pilot bounds. The chosen design must have at least 90% conditional probability of passing both validation bounds, using the union bound across arms. This still assumes independence and stationarity **within** each arm and that the pilot bounds cover the true probabilities. The two pilot bounds jointly cover with at least 99% confidence under their assumptions; the conditional power calculation is not a guarantee against drift or pilot failure.

Freeze the candidate batch count, pair cap, integer selection rule and exclusion policy before validation. The example compares candidates; it does not choose the hardware configuration. Interleave and blind validation independently from the pilot. Require both one-sided 97.5% exact upper bounds on error to lie strictly below 5%. No optional stopping or tuning on validation. If the ordered data or independence assumptions fail, do not report binomial confidence bounds as valid.

| Illustrative noise                             | Pilot + validation pair preparations, 200 batches/arm | Threshold in each batch | Conditional power floor |
| ---------------------------------------------- | ----------------------------------------------------: | ----------------------: | ----------------------: |
| Ideal                                          |                                                27,392 |                34 of 48 |                  91.19% |
| 0.5% one-qubit depolarization, 2% readout flip |                                                35,792 |                45 of 69 |                  90.54% |
| 1.5% one-qubit depolarization, 4% readout flip |                                                51,792 |               65 of 109 |                  90.94% |

The illustrations apply three times the one-qubit depolarization strength to CX gates and symmetric independent classical readout flips to both qubits. Pilot counts are rounded expectations from Aer density-matrix probabilities, not measured data. This is not a backend-specific noise model and omits relaxation, leakage, calibration drift and correlated readout. See the notebook for alternative batch counts and pilot sizes. Pair counts exclude the separate equivalence experiment, readout and Bell preparation controls, phase sweep, and drift controls. They are not QPU-time estimates. The smallest allocation shown allows zero errors per arm; it is sensitive to one drift event or anomalous batch.

## Reproduce locally

Tested with Python 3.12, Qiskit 2.6.3, and Aer 0.18.4. From this directory:

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
OMP_NUM_THREADS=1 python -m unittest -v
OMP_NUM_THREADS=1 python finite_clock.py
python finite_clock.py --export /tmp/finite-clock-demo --batches 2 --pairs 8 --seed 327
```

The exporter writes logical QPY circuits and an ordered, coordinator-only schedule to a new directory. The small schedule above exercises the format, not statistical acceptance. Do not share the manifest with a blinded scorer before predictions are locked. The circuit's phase selection reveals the branch to anyone inspecting the circuit; separate circuit operation from scoring. Decode raw two-bit records in manifest order, with no postselection. The tests compile and sample a small batch in Aer and check ideal probabilities, plan integrity, acceptance boundaries and malformed inputs.

For reproducible notebook execution, install `nbformat==5.11.1` in the same environment and run `python run_notebook.py`. It writes an executed copy to a **new** directory. The runner executes the bundled plain Python cells in order without a listening kernel.

## Before any device run

A device operator must separately authorize vendor submission, choose a connected qubit pair, inspect transpiled channel boundaries and match branch timing, reserve budget for the controls in the [original protocol](../../finite_clock_hardware_protocol.md), and freeze the compiled circuits, calibration record, job partition and exclusion rule. Confirm that the provider preserves independently interleaved preparation order across any subdivisions, and archive raw bitstrings and execution spans. If hardware scheduling cannot preserve or substantiate the assumed independence, redesign the procedure rather than pooling counts. QPY export is an offline handoff, not a validated QPU integration. Do not count separate conditional-state equivalence tests as part of this classifier's validation.

References: [Qiskit local testing](https://quantum.cloud.ibm.com/docs/en/ibm-quantum-compute/local-testing-mode), [Qiskit bit ordering](https://quantum.cloud.ibm.com/docs/en/guides/bit-ordering).
