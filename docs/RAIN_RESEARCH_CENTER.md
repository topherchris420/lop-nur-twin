# R.A.I.N. Center for Experimental Research

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Research Center** outside a live meeting. The center works with files chosen by the operator. It keeps the active bench in memory as you visit other Studio tabs. Save exports before leaving a bench or closing Studio. Returning to the program menu discards unsaved work after confirmation.

## What the plate remembers

Choose **Open tone studies** to inspect [four proposals from James, Jasmine, Luca and Elena](RAIN_TONE_STUDIES.md). The lead experiment asks whether a decoder can tell apart two histories with the same counts of every one-, two- and three-tone pattern. Read the prediction, control and failure rule before freezing a plan. Primary runs, blind repeats and paired replays each require fresh human approval.

## Choose a question

| Program                                   | Required input                                                                                                      | What the result tells you                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| [Palimpsest](RAIN_PHYSICAL_COMPARISON.md) | A replayed simulation comparison, setup record and observations from a separate operator                            | How the supplied plate patterns compare with the simulated contrast, accounting for controls and the declared localization bound |
| [Resonance](RAIN_TRANSITION_STUDY.md)     | Held-out histories, externally produced DRR forecasts and later outcomes                                            | Where DRR or the fixed trend baseline was right, where both failed and how often either gave a false alarm                       |
| [Emergence](RAIN_EMERGENCE.md)            | A blinded roster, four separately sealed judgments per completed case, later group decisions and an independent key | How many decisions improved or regressed, which cases were missed, and whether the pattern changed across periods                |

The browser never drives equipment or runs DRR. A recorded comparison can be informative even when it disagrees with a prediction. Keep the raw inputs, original decision records, exclusions and adverse results in separate private custody. These workflows do not modify the frozen [Commons study](RAIN_COMMONS_STUDY.md).

**Human approval stays local to the reviewed operation.** Get separate authorization before collecting observations, running a model, conducting any experiment or sharing anything. A proposal, registration, score or file alone grants no authority. A digest can detect a difference from a trusted copy. Establish identity, timing, independence and source quality separately. Keep the operator and answer custodian in different workspaces. Never bring previous answers to a test designated as unaided or blind.

## Build a private research history

1. Start with [Independent studies](RAIN_INDEPENDENT_STUDIES.md). Each participant opens only their own packet under **Respond to a brief**. The private history section is optional. Load the prior volume for the assigned researcher only, using a separately retained digest when possible.
2. Seal the reply. Enter a research topic, position, reason and optional evidence reference. A position may be proposed, revised, retained or withdrawn. Use the same topic to continue an earlier question. Additions quote the original conclusion and its falsifier, retain declared authorship and reference the original reply. The history never enters the returned reply.
3. Choose **Append private entry**, then **Save updated history**. Preserve old copies separately. A new volume links to the prior digest after 16 entries or when the next export would exceed 64 KiB. Keep earlier volumes for review. The page can check the active volume only. A copied file cannot detect a later withdrawal, superseding volume or fork.
4. For a supervised [single-seat local model request](RAIN_INDEPENDENT_ADAPTER.md), the optional final argument is `{json, digest, reply}`. Provide the volume JSON, a separately verified volume digest and the digest of a selected earlier reply. The adapter accepts the latest statement on that topic in that volume, including a withdrawal with its stated reason. It rejects the wrong researcher, the current round and superseded answers. Review the exact prompt before allowing a model call. No selection is made by default.

These are records of reasoning and revision. They do not train a model, measure a participant's ability or prove that the named perspective supplied the words.

## Turn a position into a prototype

Choose **Research histories & prototypes**, select the researcher and load their history. Choose the latest active entry in a topic. Withdrawn and superseded entries cannot seed a new detector in the current volume.

The detector accepts one evenly spaced signal. Choose the raw level, the change from the previous sample, or the difference from the mean of the preceding 1–32 samples. The trailing mean excludes the current sample. Samples without enough prior data remain unscored. A trigger occurs once per excursion, on the first sample for which the absolute value meets or exceeds the threshold for the chosen number of consecutive samples. Sample numbering begins at 1.

Freeze and save the design. Reopen it against the same history to test another input. Use an existing sequence of 6–512 finite numbers, supply its source and units, and review the complete test record before confirmation. For example, a synthetic level fixture `[0,0,3,3,0,0]` with threshold 2 and persistence 2 should first trigger at 4. The trace is exploratory. Triggering alone says nothing about accuracy.

## Diagnose a failed replay

Keep the two original files. The comparison tool reads retained records only. It cannot recover a temporary run deleted before capture. For the existing [component study](../experiments/crosslab/component-ablation/README.md#reproduce), follow the authorized procedure that writes a fresh **separate** output directory. Do not overwrite the committed record or edit a receipt to make it match.

1. Compare the registration documents in JSON mode. Identify changes in method, inputs, versions, environment and timestamps separately.
2. Compare the two `measurements.jsonl` files in JSON Lines mode. Each line needs a unique string `id`. The report pairs rows by ID, tracks changed positions, counts missing and added rows, and shows up to 16 concrete differences. For instance, a changed optical input fingerprint warrants examining acquisition before interpreting estimator outputs.
3. Compare the result documents separately. Inspect derived figures only after explaining input differences. Treat the largest numeric difference as a location hint, since units may vary. Retain the original verdict, including failures, with the diagnostic report.
4. Before sharing, review excerpts for private information. The browser compares decoded UTF-8 text, with parsed numbers at JavaScript precision. It reports differing texts even if parsed values agree. Use original byte checksums for exact artifact verification. Object member order and whitespace alone can change text. No similarity threshold can turn an unequal replay into a successful one here.

Limits per input are 8 MiB, 10,000 JSON Lines records, 65,536 characters per line, 40 levels of nesting and bounded traversal. Duplicate fields or IDs fail closed. The report does not launch a replay, certify causality or modify any journal.

## Rehearse changes

Use the pinned repository toolchain. These checks use synthetic fixtures, mocked responses and a loopback preview.

```sh
bun run test:fast -- src/bethesda/rain src/rain/curiosity server/rain/studio
bun run build
JEV_LIVE_TEST=0 bun run verify:rain-lab
```
