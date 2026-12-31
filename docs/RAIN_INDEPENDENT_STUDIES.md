# Independent studies in R.A.I.N.

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Independent studies** outside a live meeting. The browser works in memory. Save the files you need before closing. Opening a file never starts a computation on a model, launches an experiment or publishes an artifact.

## A first round

1. Choose **Coordinate a study**. Use the suggested Palimpsest question for a simulated comparison or write a different question for a discussion. You can add one Observatory reading and a freshly exported [reviewed journal context](RAIN_STUDIO_MEMORY.md).
2. Review exactly what each participant will see. For a longer research agenda, expand **Develop a longer research program** to give this question milestones and an hour allowance. The [programs tool](RAIN_PROGRAMS.md) handles separate review, progress, exploratory time and visits by people from other disciplines. A program decision only covers planning.
3. Confirm the common brief by checking the box and entering the requested digest prefix. Save one packet for each of James, Jasmine, Luca and Elena. Give each participant their own file. Send its full digest through a separate channel if possible.
4. Each participant chooses **Respond to a brief** in a separate clean workspace. Private notes can be saved locally. Only the conclusion, a condition that would change the answer, authorship information and references enter the reply. The default is human writing. A custodian who permits declared model assistance must still obtain human approval for each [local model request](RAIN_INDEPENDENT_ADAPTER.md). The page has no model connection.
5. Import each reply once. Compare its digest with the participant's separately supplied copy. Choose **Reveal all four** and save the private round. A complete round can be reopened later from **Coordinate a study**. Drafts, pending responses, approvals and the state of later reviews do not resume automatically.
6. Challenge a specific conclusion. State an alternative explanation and a check that would distinguish it. The opposition record references the original answer. It travels with the private archive even when the group agrees. A proposed check grants no permission to perform it.

## Two operators and one fixed comparison

Only the built-in question offers the Palimpsest comparison. It examines how reversing the order of two simulated tones affects the arrangement of grains after a shared final tone. It makes no claim about physical plates. This separate protocol leaves the frozen Commons v2 study and its evidence untouched.

| Who        | Keep private                                                              | Transfer                                      |
| ---------- | ------------------------------------------------------------------------- | --------------------------------------------- |
| Custodian  | Round, journal context, challenge, plan, first seed block and primary run | Only `rain-blind-task.json` to the replicator |
| Replicator | Clean workspace without access to the first result, discussion or journal | Only `rain-repeat.json` back to the custodian |
| Custodian  | Both runs and replay report                                               | Review a redacted summary separately          |

Choose disjoint blocks of six seeds before any observation. Inspect the fixed method and criterion. **Run primary** requires a fresh human confirmation. The blind task contains the protocol, repeat seed, an opaque commitment to the plan, its schema and its own seal. Use a different operator who has not seen the primary or its inputs. They select **Repeat a study**, review the method and independently authorize **Run repeat**.

After a break, reopen the original round, review the challenge again, choose **Plan or resume a blinded comparison** and load the private primary. Check the returned receipt. No simulation runs on import. **Replay and unblind** needs separate approval to recompute both blocks. An exact mismatch blocks comparison. Preserve any failure and the originals. Use the same software and browser engine for both operators since floating-point differences can prevent exact replay.

The result compares signs at 120 seconds with an inconclusive interval around zero. Agreement can include two negative measurements. Read the actual signs before interpreting the finding. A matching direction is neither a significance test nor independent physical evidence.

## Turn a record into something reusable

- **Invention foundry** lets you [explore how tolerance affects the comparison](RAIN_FOUNDRY.md) and save a static instrument with the report reference. No new run occurs and the registered outcome stays fixed.
- **Instrument bench** accepts [separately reviewed CSV exports](RAIN_INSTRUMENTS.md) from a microphone or accelerometer. Attach the summary for the same round in the bulletin form. Keep its declared source and calibration limits clear. Attachment cannot change the simulation verdict. The tool never operates hardware.
- **Research bulletin** produces a private, editable text draft and a JSON archive containing the original replies, references, challenge, and any attached comparison or instrument record. Review attribution, privacy and source permissions before sharing anything. There is no publication endpoint.
- **Institutional memory** exports a smaller proposal with the question, outcome, finding, dissent and source references. Use the [journal bridge](RAIN_STUDIO_MEMORY.md) under separate credentials for import and human review. A reviewer can reject or revoke an entry. Re-export immediately before each reuse to check current standing and ancestry. Keep the supporting files in private custody.

## Limits and verification

Files are plain text. A digest detects differences from a trusted copy. It cannot authenticate a person, prove that work happened independently or prevent a custodian from reading a reply early. The operator labels and confirmation controls document human intent on a trusted workstation. They provide no access control over a machine or its source code. Use separate accounts or devices, restrict access to downloads and keep the journal outside the checkout. A copied export does not learn of a later revocation.

Use the normal pinned project toolchain from the repository root. The browser rehearsal uses synthetic roles in two browser contexts. The adapter tests use synthetic transports. The Python tests use temporary journals and synthetic instrument data.

```sh
bun run test:fast -- src/bethesda/rain src/rain/curiosity server/rain/studio
python3 -B -m unittest discover -s experiments/crosslab/institution -p 'test_*.py'
bun run build
JEV_LIVE_TEST=0 bun run verify:rain-lab
```
