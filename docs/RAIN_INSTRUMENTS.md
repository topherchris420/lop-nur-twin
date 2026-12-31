# Review a sensor export offline

Use `experiments/crosslab/bench/bench.py` with Python 3.10 or later to summarize one existing, single-channel CSV. A human reviews the source, calibration, file checksum, method and link to the completed Studio round before import. The tool cannot acquire data, control equipment, contact a service or publish a result. Acquisition and any physical experiment require their own prior approvals.

Keep files in a private directory outside the checkout. Keep recordings, plans and summaries away from the blind operator. Review the sensitivity of the data, including any identifying information, before sharing even a summary.

## Plan the import

Use the `digest` from the completed four-seat reveal for `ROUND_DIGEST`. Compare it with the custodian's copy. The tool checks digest syntax only and cannot authenticate the round. The input checksum binds approval to the exact existing CSV bytes. Use a checksum from custody or calculate it separately.

The following fixture has **synthetic** values only. From the repository root, set `ROUND_DIGEST` and use a fresh private directory.

```sh
bench=experiments/crosslab/bench/bench.py
work=$(mktemp -d)
printf 'time_s,value\n0,1\n0.5,-2\n2,1\n' > "$work/fixture.csv"
csv_digest=$(sha256sum "$work/fixture.csv" | cut -d ' ' -f 1)
python3 "$bench" plan --round-digest "$ROUND_DIGEST" --csv-digest "$csv_digest" \
  --source synthetic --source-id fixture-1 --kind accelerometer --unit m/s2 \
  --gain 2 --offset 1 --calibration 'Linear mapping for the synthetic fixture' \
  --out "$work/plan.json"
python3 -m json.tool "$work/plan.json"
```

The plan command receives no CSV path. For an existing recording, explicitly choose `--source recorded` and replace the fixture details with the actual source label, output unit, gain, offset and calibration reference. Use a local label for the device and channel. Include the raw units and calibration basis in the note. Without that information, leave the recording out. The tool cannot verify the sensor, its calibration or the operator's identity.

## Approve and summarize

Inspect the entire plan. Check the file checksum, method, calibration and study against the records in custody. If you approve this import, manually set `PLAN_DIGEST` to the full 64-character plan digest and run the command below. Any change to the data or plan requires fresh review. The role label and confirmation are local attestations. Anyone with access can invoke the command, so keep the workspace under human control.

```sh
python3 "$bench" import --plan "$work/plan.json" --csv "$work/fixture.csv" \
  --reviewed --approve "$PLAN_DIGEST" --operator Custodian \
  --out "$work/summary.json"
python3 -m json.tool "$work/summary.json"
```

The importer validates the plan and confirmation before opening the CSV. It checks the bytes against the plan before parsing. Both commands write only to new files and print the resulting digest. Repeating the approved calculation on identical inputs under the same label produces the same summary digest.

## Attach the summary in Studio

After the blind comparison, or when preparing an unreplicated draft, open **Optional sensor summary** in the custodian's review. Load `summary.json` and select **Attach sensor record**. Compare the displayed source, statistics and digest with the bench copy. A different study, altered plan or failed checksum prevents attachment. The browser checks both seals without opening any CSV. It cannot independently reproduce the statistics.

The private review archive retains the full summary. The bulletin includes the declared source, sensor, sample count, RMS, unit, limitations and digest. The [memory proposal](RAIN_STUDIO_MEMORY.md) includes only the digest in `sources` alongside the custodian’s own finding and dissent. Describe the source and limitations there, and check the text for private details before import. The record has no effect on the simulation verdict. Attaching it creates no journal entry or permission to run an experiment.

## File contract

- Use a regular UTF-8 CSV up to 4 MiB with header `time_s,value` and 2 to 100,000 rows. Elapsed seconds must be nonnegative and strictly increasing. Time, raw value, gain and offset use fixed-point decimals with up to 12 digits before and 12 after the decimal point. Exponents, missing values and a zero gain fail.
- Choose `accelerometer` with `m/s2` or `g`, or `microphone` with `Pa` or `FS` (full scale). Calibrated value equals `gain × raw value + offset`. Supply the calibration note on one printable line up to 300 characters. Source and operator labels begin with an ASCII letter or digit and allow letters, digits, dots, underscores and hyphens up to 64 characters.
- The `rain-instrument-summary/v1` record includes `round_digest`, `plan_digest`, `csv_digest`, the declared source, calibration, method, operator and `stats`. Count is an integer. Statistics use decimal strings rounded to 15 significant digits. Duration and the smallest and largest gaps describe sampling in seconds. Minimum, maximum, arithmetic mean and root mean square use the declared unit and give each sample equal weight. Inspect the gaps before interpreting irregular data.
- Each `digest` is SHA-256 of the UTF-8 JSON object excluding its own `digest`, with sorted keys, literal Unicode, compact separators and no trailing newline. Keep the plan and source alongside the summary. A checksum can detect differences against a trusted copy. It cannot prove origin or establish a scientific finding.

Run the synthetic contract tests with `python3 -B -m unittest discover -s experiments/crosslab/bench -p 'test_*.py'`.
