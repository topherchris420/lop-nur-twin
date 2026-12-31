# Invention foundry

Open **Invention foundry** after a successful, human-approved replay of the blinded Palimpsest comparison. The chart uses the two verified excess pattern distances at 120 simulated seconds. Each value subtracts the mean distance within a tone order from the mean distance across orders, in plate radii. The blue circle marks the primary block and the red diamond marks the repeat.

## Inspect the decision rule

1. Start with the registered tolerance, ±0.000001 plate radii. The chart keeps the official outcome visible.
2. Move **Exploratory tolerance** to widen or narrow the shaded interval around zero. When both points lie outside, matching signs give a consistent pair and opposite signs a conflicting pair.
3. Choose **Inspect exact boundary**. The first tolerance that makes the pair inconclusive is the smaller absolute excess. The rule includes both endpoints. A zero excess stays inconclusive for every tolerance.
4. Choose **Reset to registered tolerance** to restore the original view.

Changing the tolerance reuses two numbers. It leaves the plan, comparison, bulletin and institutional memory unchanged. The shaded interval expresses a decision rule. It gives no statistical confidence level. A consistent sign can occur with two negative values. Neither direction establishes a physical effect.

## Reuse the instrument

**Save sensitivity chart as SVG** downloads a static image with both decisions, a full SHA-256 reference to the source report and the tolerance at export. The plotted values are rounded to five significant digits. The SVG metadata contains the exact numeric values, units, boundary, thresholds, outcomes and digest. The file excludes operator labels, private plans, notebook prose and model text. Keep the source report separately to check the reference.

The browser calls [exploreThreshold](../src/bethesda/rain/foundryInstrument.ts) with the in-memory report returned by the replay. It rechecks the seals and the report’s internal consistency without starting another simulation. The component accepts no uploaded chart as evidence or authorization. A digest identifies the source record but cannot authenticate a custodian.

[Tests](../src/bethesda/rain/foundryInstrument.test.ts) supply synthetic measurements, check both sides of the cutoff, cover positive, negative and zero readings, reject changed records and confirm that interaction never calls the simulator.
