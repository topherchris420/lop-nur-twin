# R.A.I.N. Research Exchange

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Exchange** outside a live session. The Exchange is a reading room for questions that span projects. The starting questions and summaries are editorial. Readers supply new questions and discussion notes. Nothing in the room registers a claim, settles an objection, approves a study or starts an experiment.

## Follow a question

Start with **A chord in a picture**. Read the Vanta passage about two visually identical files. Compare the lit stitches and encoded symbols in DNA Music Molecules. Open **Observatory** below the passages to see how the existing reading on a finite profile handles lost phase information. This is a comparison across subjects. The mathematical result supplies no proof about either artwork.

Use **Explore by project** to find questions for one project. The links at the end of a question distinguish a shared passage from a shared project. Neither is a dependency. The original [Research Observatory](RAIN_RESEARCH_GRAPH.md) retains its own graph, directions, historical sources and traversal rules.

| Starting question       | What to compare                                                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| A chord in a picture    | Vanta’s note record and the word-to-symbol mapping in DNA Music Molecules                                               |
| Whose clock moved?      | CIRCLE’s gap between timing windows and DRR’s shared-driver alarms                                                      |
| A simpler flood map     | Mannahatta’s unsuccessful comparison with low elevation and DRR’s sensitivity to the choice of baseline                 |
| The cost of caution     | Paired regressions in ATLAS, abstentions in Lop Nur Twin and the width of Quantum Noise Profiler forecasts              |
| A receipt for a failure | James’s synthetic receipt, CIRCLE’s replay check and a held ATLAS release example                                       |
| The same drive twice    | Pine Gap’s separate simulation and display clocks, CIRCLE’s sampling limits and the missing record behind a Vanta image |

## Send a question to another reader

1. Select **New question**, give it a short title and explain what remains unknown. Choose two to eight distinct passages across at least two projects. You may also attach one reading from the Observatory. Save the question in the studio.
2. In **Discussion**, choose a perspective as a prompt, cite one of the question’s passages and add a connection, objection, missing piece of evidence or follow-up. James, Jasmine, Luca and Elena are prompts for the reader. The Exchange generates no agent answers. Only notes committed with **Add note** enter the file.
3. In **Share**, inspect the JSON and download it. Send the file yourself after checking for private information. The other reader uses **Open file** and can add notes to a separate copy. Disagreements stay visible and the question stays open. Copies are independent, with no automatic synchronization or attribution.
4. **Prepare notebook draft** carries the question and optional reading to [Curiosity](RAIN_CURIOSITY.md). The manual brief uses the originating file digest as its ID. Editing the brief changes what you review. The ID records its starting point only. Source excerpts and notes remain in the Exchange file. The notebook needs its own explicit authorization. Any future experiment must still pass the lab’s separate review and authorization process.

Download before closing the studio or choosing **New session**, which leaves the Commons. Opening another Commons tab keeps saved Exchange questions in memory. The room holds up to 24 threads including the opening questions and up to 24 notes per thread. Unsubmitted edits can be lost when changing questions. The Exchange has no storage or network client. The containing Research Panel can still check local runtime status. No reader text is included in those checks.

## Inspect a record

Each [source entry](../src/bethesda/rain/exchangeSources.json) stores a repository under `topherchris420`, full commit, file path, file SHA-256, inclusive one-based line range and verbatim passage. The claim and limit are editorial readings of the source in context. A result records what the cited project reported, including negative findings. No fresh experiment or independent replication took place. The source URL is plain text so the lab never follows a link from a record.

The `rain-exchange/v1` file carries the question, attached passages, optional Observatory reading and reader notes. The loader caps UTF-8 input at 128 KiB. It checks closed fields and references, reconstructs all source and Observatory data locally, and compares the complete record including its canonical SHA-256 digest. A mismatched version, changed passage, unknown field or claim of approval fails the check. A digest cannot authenticate the writer. Reader text can be edited and rehashed by anyone. Treat every imported copy as unverified.

## Recheck sources offline

Place the original files at `<snapshot-directory>/<repo>/<path>` using the commits in the register. Keep file bytes and line endings intact. The checker reads only the supplied tree. It compares full file hashes and exact lines and checks the shape of commit pins. Independently check Git ancestry when preparing those files. CI pins the reviewed register digest and exercises the checker on local fixtures. It does not download other repositories.

```sh
node scripts/verify-exchange.mjs /path/to/snapshots
bun run test:fast src/bethesda/rain/exchange.test.ts scripts/verify-exchange.test.ts
bun run build
bun run verify:rain-lab
```

When updating a comparison, inspect the surrounding text at the new revision and recheck the complete snapshot before updating its test digest. Keep the old Exchange file and source revision available to readers. An older file whose selected sources have changed will be refused by the new reader.
