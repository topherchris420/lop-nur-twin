# Feeding-readout specificity: proposed offline comparison (2027-01-01)

Status: **prospective protocol; no full-connectome results yet**. This is a separate
research-only benchmark on the pinned fly-neural backend, not a change to Eva,
ECHO, any live controller, or the underlying scientific results.

## Why this follow-up exists

The existing BANC v888 held-out report is more nuanced than a simple feeding
failure. At the unscaled 0.275 mV synaptic weight, labellar and tarsal sugar
activated MN9 in 0/30 trials. At the previously fixed density-scaled 0.723 mV
weight, labellar sugar activated it in 30/30 trials and tarsal sugar in 28/30,
but the tarsal weight-shuffle control still activated it in 25/30. A positive
readout alone therefore does not establish specificity to the observed wiring.
These numbers are from the existing
[BANC report](../../docs/benchmarks/fly-neural/banc/README.md), not new runs.

An independent author's preliminary [cross-connectome replication](https://github.com/brkh1222-byte/fly-connectome-replication)
(completed 18 December 2026, unreviewed, explicitly discloses AI assistance)
reports feeding-prediction failures on BANC and MaleCNS. This is motivation,
not independently verified biological evidence. The underlying graph versions,
population mapping and preprocessing may differ. See also [Shiu et al. (2024)](https://doi.org/10.1038/s41586-024-07763-9)
and [Bates et al. (2026)](https://doi.org/10.1038/s41586-026-10735-w).

## Frozen experimental arms

- `feeding-specificity-fafb-20270101.json`: FAFB v783, published Shiu IDs,
  original 0.275 mV input weight, including descriptive water-only conditions.
- `feeding-specificity-banc-unscaled-20270101.json`: BANC v888, unscaled.
- `feeding-specificity-banc-calibrated-20270101.json`: same BANC populations,
  conditions, trial counts, seeds, metrics and thresholds; 0.723 mV fixed
  density scaling from the earlier protocol.

Each condition uses 30 one-second trials, with separate dev and held-out seed
bases. The same seed derivation is used in both BANC configurations. It does
not pair neurons across different specimens. Sugar is fixed at 100 Hz per
selected neuron; zero-rate sham, shuffled weights, bitter alone and combined
sugar/bitter are included. The BANC tarsal sugar comparison has its own sham
and shuffled condition. FAFB water (100 and 200 Hz) is a descriptive control,
not assumed to be negative, since it may elicit MN9 activity. BANC currently
has no reviewed water population in the pinned resolver. Do not guess it;
water and male-CNS comparisons are held until mappings are reviewed. FAFB's
historical IDs and BANC's bilateral annotation rules are not equivalent.

## Eligibility and preservation

Use previously accepted, locally cached data only. Before a run, resolve each
named population against the exact compiled graph and confirm nonempty inputs
and MN9 output, record population counts, missing IDs, sign policy,
manifest hashes, connection threshold and parameter assumptions. Stop rather
than interpreting missing populations as zero activity. Never pool datasets,
reuse the old held-out seeds, or adjust a weight to obtain a positive result.
Run dev first; freeze code/config/manifest and mapping before a one-time
held-out run approved by the human researcher. Preserve all prior artifacts and
both positive and negative new outcomes. No data downloads, new licenses,
model training, or cloud spending are implied by adding these files.

## Metrics and acceptance

Record MN9 spike counts per trial, active fraction with Wilson intervals and
summed rates. Report the whole-network active-neuron count and total spikes,
not just the output. Apply F1–F3 jointly: sugar activation ≥0.95, sham ≤0.10,
shuffled ≤0.10; for BANC, T1–T3 similarly use ≥0.50 for tarsal sugar and ≤0.10
for each tarsal control. These are predeclared engineering thresholds for this
model, not estimates of real-fly sensitivity. Bitter and water readouts are
descriptive; no unadjusted across-condition significance claims. A silent
positive arm cannot pass specificity merely because the control is also silent.
A failed shuffle control is an informative negative outcome.

For each arm record wall seconds per simulated second (condition wall time
divided by trial count and one simulated second), CPU time, process peak RSS
and environment. The resource meter's peak RSS is process-lifetime high water,
not a condition-specific allocation; use equivalent fresh processes for fair
comparisons. A resume run records finished conditions and their resources;
do not interpret its shorter wall time as a faster engine. For a future engine
change, compare exact per-neuron spike counts and time-stamped spike logs on
the same pinned graph, parameters and inputs and verify checkpoint restore and
subsequent state/RNG equivalence; record any truncation. Synthetic conformance
and full-connectome performance must remain separate.

This design can isolate the effect of the two fixed weight scales within BANC
but cannot attribute cross-specimen effects to biology rather than graph
coverage, transmitter assumptions, synapse threshold, or population mapping.
MN9 activity is not feeding, nor an observation of a living fly.

## Usage after review

Run from the offline fly-neural directory, using the already installed
environment and local pinned graph, with explicit limits suited to the
research machine. For example (dev only, bounded; choose a new private output
directory outside the repository; no network use):

```sh
python -m fly_neural experiment feeding-specificity-fafb-20270101.json --split dev --out /tmp/feeding-specificity-fafb-dev --max-wall-s 900 --max-rss-mb 2048
```

An exit code 3 denotes one or more failed gates rather than a broken run.
A time or memory limit may interrupt the run; review the sealed progress
before resuming the same configuration and data with `--resume`.
Do not reuse the example output path for a different run, or place new
results in the prior BANC report directory. The explicit budgets are
illustrative caps; reduce them on constrained systems or leave the run
unexecuted. Never run in the live deployment.

Config/runner validation (synthetic only):

```sh
python -m unittest discover -s tests -p test_feeding_specificity_protocol.py -v
```

The test checks dataset-specific population keys and matched BANC controls,
runs all three configurations using deliberately shortened synthetic trials
and verifies condition-resume equality. It also verifies serialized
checkpoint restoration preserves exact spike logs and state on the toy network.
No full-connectome timing or feeding claims are made by these tests.
