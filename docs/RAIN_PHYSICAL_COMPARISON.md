# Palimpsest · compare a model with recorded plate patterns

Open **Center for Experimental Research → Palimpsest**. The question is whether reversing the first two tones changes the final grain pattern by the amount predicted in two simulation runs. The comparison uses spatial coordinates in plate radii. An amplitude or RMS value from the [sensor bench](RAIN_INSTRUMENTS.md) measures a different quantity.

The software reads files locally. It cannot acquire data, drive a plate, verify an apparatus or authorize physical work. Obtain separate human permission before any experiment. For a software rehearsal, select **Synthetic rehearsal only** at registration. The source declaration persists through the result.

## Register before collection

The **custodian** needs the comparison JSON saved after Studio's approved Palimpsest replay and its top-level `digest` from a trusted copy. Use **Register or compare as custodian**. Import checks both nested simulation records, their approvals, the criterion, the reported outcome and the digest. No simulation runs during import. A trusted copy matters because a person with write access can change a file and recompute its checksum.

Agree on a private setup and calibration record with an independent operator who has not seen the simulations or their predictions. Include the plate and imaging setup, coordinate frame, axis orientation, localization method, matching of initial conditions, allocation and acquisition order, quality checks, missing-data rules and the rationale for the two bounds. Keep simulation identifiers and outcomes out of this record.

| Input               | Meaning                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Setup digest        | SHA-256 of the exact setup record bytes, in lowercase hexadecimal                                                            |
| Position error `e`  | Maximum Euclidean displacement of a registered center, in plate radii, including calibration and rounding. Minimum 0.000001. |
| Model tolerance `t` | Largest acceptable absolute discrepancy in excess distance, in plate radii. Choose a value greater than `4e` and at most 2.  |

Use **Review criterion**. Approve only after checking the protocol and limits. Keep the registration file and its digest privately. Each registration binds the simulation, setup, criterion, a fresh private identifier and the custodian's review. Retain the original in independently dated custody if timing matters.

Send **only the blind task** to the observer, with its digest through a separate trusted channel. The task contains the setup values, fixed method, criterion and an opaque handle. It omits simulation seeds, results, report digest, study identifiers, role labels and research notes. Use separate workspaces. The observer knows the measurement protocol and remains blind to model outputs.

## Independent operator

1. Choose **Open an independent capture task**. Supply the task and separately received digest. Compare the setup record and its checksum. Decline if you have seen the prediction or either model result.
2. Choose a role label distinct from both simulation operators. Synchronize the operator clocks. Approval must be at or after registration and before collection. Save the approved assignment, its digest and the blank coordinate template. Resume later with the approved assignment and its digest.
3. Use the approved procedure for all 24 endpoints. Prepare six matched A/B blocks and six separate same-order control blocks. Every slot requires a distinct preparation and source recording. Preserve matching by block number even if recording order is interleaved.

| Slots | First 5 seconds | Next 5 seconds | Final 120 seconds |
| ----- | --------------- | -------------- | ----------------- |
| A1–A6 | 220 Hz          | 330 Hz         | 440 Hz            |
| B1–B6 | 330 Hz          | 220 Hz         | 440 Hz            |
| C1–C6 | 220 Hz          | 330 Hz         | 440 Hz            |
| D1–D6 | 220 Hz          | 330 Hz         | 440 Hz            |

Do not reset between tones within one preparation. Record the endpoint at the end of the 440 Hz hold. The C/D comparison checks whether the measurement process produces apparent separation even with identical tone order. It only checks that order.

Complete the template outside the browser. Keep its headers, assignment digest, source, units and slot ordering intact. Fill in exactly three fields per slot.

- `capturedAt` is UTC in `YYYY-MM-DDTHH:mm:ss.sssZ` format, between assignment approval and sealing.
- `captureDigest` is the lowercase SHA-256 of that original capture's bytes. Keep the source files and transform records available for audit.
- `xy` is one flat array of 1,024 integers for 512 distinct centers in alternating x, y order. Express each coordinate as the signed offset from the plate center divided by the calibrated plate radius, multiplied by 1,000,000 and rounded to the nearest integer. Use one axis convention. Each pair must satisfy `x² + y² ≤ 10¹²`. Do not clip invalid points, duplicate observations or drop inconvenient blocks.

Use plain UTF-8 JSON with decimal integers. The completed template and sealed return each have a 1 MiB limit. Other inputs have a 32 KiB limit. Duplicate fields, reused capture digests, identical clouds even with reordered grains, missing slots or mismatched assignments fail validation. Keep an incomplete study unresolved.

Choose **Check and seal observations**. This validates the supplied data without scoring it. Return the sealed file and send its top-level digest separately. The file includes the coordinates, role label, approval time and source references. Keep it private.

## Custodian review and interpretation

Resume with the private registration and its digest. Import the sealed return and its independently received digest. Check the capture log against the source files and procedure. **Compare and disclose** requires another explicit review of the exact registration and return. Save the diagnostics with both records.

The calculation uses the same eight equally spaced projections and mean one-dimensional Wasserstein distance as the simulation. It sorts the projected centers and averages absolute differences between corresponding ranks. For each of 15 distinct block pairs, it averages the two cross-order distances and separately averages the two within-order distances. The reported **excess** is the first average across block pairs minus the second. Same-block pairs are excluded. Controls use C and D in the same calculation.

A positive excess means that different orders are farther apart on average. A negative excess means that within-order variation is greater. Each endpoint participates in several pairs. The 15 contrasts are dependent.

The report repeats the arithmetic six times, each time leaving out a different matched block. It expands the range of the full and omitted-block estimates by `4e` on each side. Each projection changes by at most `e` under the declared localization bound. The distance between two sets can therefore change by at most `2e`, and subtracting two distances allows up to `4e`. This is a sensitivity range under the stated assumptions. It carries no probability or statistical confidence level.

| Outcome      | Registered rule                                                                                                                              |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Inconclusive | Simulations lack a common resolved sign, any absolute full or omitted control contrast exceeds `4e`, or the observation range includes zero. |
| Consistent   | After those checks, direction agrees and the whole observation range lies within `±t` of each simulation excess.                             |
| Conflicting  | After those checks, direction is opposite, or the entire range falls beyond both tolerance bands on the same side.                           |
| Inconclusive | All remaining partial overlaps or mixed comparisons.                                                                                         |

The diagnostic differences subtract each simulation from the observed distances. If the across-order discrepancy dominates, audit order labels and timing. If the within-order discrepancy dominates, check initial preparation and registration repeatability. The largest omission shift identifies a block to inspect. Keep it in the registered analysis. A changed method needs a new registration and fresh observations.

Checksums and review labels cannot establish authorship, the origin of coordinates, completeness, timing or independent custody. Even a consistent result only compares this endpoint under these conditions. The private record grants no execution permission, creates no journal entry and establishes no physical mechanism.

Run the synthetic contract tests with `node_modules/.bin/vitest run src/bethesda/rain/physicalComparison.test.ts`. Fixtures use artificial coordinate grids and mock the simulator.
