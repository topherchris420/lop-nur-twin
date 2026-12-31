# Project Resonance

Open **R.A.I.N. Open Studio → Research Center → Project Resonance**. The panel compares external Dynamic Resonance Rooting (DRR) transition forecasts with a fixed linear trend on the same held-out systems. It runs entirely on supplied records. It has no DRR implementation, model connection, data collection service or equipment controls.

Use a coordinator, a forecaster and an independent outcome custodian. Obtain human approval separately before any external experiment. Keep future samples away from the forecaster and predictions away from the outcome custodian. The panel requests a fresh human decision before it scores the comparison.

## 1. Freeze the design

Select **Save blank design**. Complete the JSON and choose **Freeze design** before requesting forecasts. Retain this plan and its digest.

| Field                        | Interpretation                                                                                                                                                                                                                    |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `study`                      | A fresh study ID. System and operator IDs follow the same format, with 1–48 letters, digits, dots, hyphens or underscores, starting with a letter or digit.                                                                       |
| `signal`, `cadence`          | Identify a normalized 0–1 signal, normalization rule and common sampling interval. Fix normalization without using any future observations.                                                                                       |
| `drrMethod`, `historySource` | Enter a descriptive `label` and lowercase `sha256` of each external artifact. Identify the DRR version, configuration and mapping to event probabilities in the method record.                                                    |
| `trainingIds`, `heldOut`     | List up to 64 system IDs used for training, tuning or threshold selection. An empty list means none. Confirm the test systems were unseen by setting `heldOut` to true. IDs must be unique across both lists, ignoring case.      |
| `systems`                    | Provide 2–24 distinct systems in fixed order. Each has an `id`, a one-based `cutoff` sample index up to one billion, and 2–24 consecutive `history` values ending there. Use equal lengths and only values below the event level. |
| `horizon`                    | Both methods get one decision per system over the same next 1–24 sample steps.                                                                                                                                                    |
| `eventLevel`, `alertLevel`   | Both thresholds are greater than zero and at most one. A future observation at or above the event level counts as a transition. The external DRR prediction alerts at or above the alert level.                                   |

Use plain UTF-8 JSON up to 64 KiB per input. Enter ordinary decimal numbers with up to six fractional digits. Counts and sample indices must be integers. All labels are single lines up to 120 characters. The importer rejects extra or duplicate fields, unknown IDs, nonmatching receipts and partial panels. Use the provided templates to retain the exact field names, schemas and row order.

## 2. Commit forecasts first

Give the forecaster the frozen plan and the **forecast template**. For each registered ID they supply one `probability` between 0 and 1 for the specified crossing within the horizon. They fill in `operator` and `source` with their role ID and the external forecast artifact's label and SHA-256. Both `onlyFrozenHistory` and `outcomesUnseen` require affirmative declarations. Use only a documented external method that actually provides these forecasts. Do not reinterpret a correlation, significance test or lag estimate as a transition probability.

Choose **Commit forecasts**. Preserve the private commitment and record its digest through a separate channel before requesting observations. For a later session use **Resume after committing forecasts** with the original file and that digest. A restored commitment carries no scoring consent.

## 3. Collect the independent outcome record

Send only the **outcome template** to the independent custodian. It contains the system IDs, cutoffs, signal, cadence, horizon and opaque commitment reference. It omits forecasts, method, prior samples and thresholds. Each `future` array must contain every sample from cutoff + 1 through cutoff + horizon, including observations after a crossing. Preserve the exact order. Use a distinct operator ID, describe and hash the original outcome artifact in `source`, and declare `forecastsUnseen` only when true.

## 4. Review and score once

Choose **Prepare human review**. Compare the source references against the original artifacts, check the commitment digest and inspect the complete request. A fresh review ID binds this attempt to both handoffs and the exact plan. Confirm review and type the displayed eight-character prefix before **Score paired forecasts**. The result includes the request, its digest, a local approval statement, paired decisions, limitations and a report digest.

For a history of length $n$, first value $a$, last value $b$ and horizon $h$, the trend alerts when $b+h(b-a)/(n-1)$ reaches the event level. The comparator uses integer millionths to handle exact equality. A transition is the first threshold crossing anywhere within the future window, even if the signal falls back. The report counts hits, misses, false alarms and correct rejections separately. A method wins a pair only when it alone was correct. Both shared errors and shared correct calls are ties.

Keep incomplete panels and failed forecasts in the external study log. The panel refuses to score partial cases. A panel with no observed transitions cannot assess detection, and one without non-events cannot assess false alarms. The comparison evaluates alert decisions on these systems only. It does not measure probability calibration, establish forecasting superiority or identify causal mechanisms. Digests check file consistency. The operator must independently check source integrity, method identity, split history, timing and custody.

The [synthetic tests](../src/bethesda/rain/transitionStudy.test.ts) check arithmetic and review boundaries without running DRR or a live experiment.
