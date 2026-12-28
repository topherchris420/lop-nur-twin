# R.A.I.N. Research Observatory · Research graph

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Workbench → Research graph** outside a live session. **Trace links** and **Benchmark** use fictional records. **Evidence pilot** opens a separate, read-only graph of manuscript passages. No model or network service is needed. Nothing enters a journal, changes an authorization or seeds a study.

## Open questions

Choose **Board → Review open questions** in Open Studio or **Workbench → Research graph → Open questions**. The scripted collaboration in [Observatory](RAIN_OBSERVATORY.md) also links here.

1. Select **Error percentages**. Open **Read both sides and trace the claim**. Follow the figures back through Proposition 12 to step (39), then read the counterexample. The open issue is which conclusions still have support.
2. Compare the four questions. James asks about independent support, Jasmine looks for the original records, Luca follows later uses and Elena looks for a dated correction. **Inspect citations** shows the passages behind each proposal. The public page uses [offline rules](../src/bethesda/rain/questionRules.ts) and makes no model requests.
3. Choose **Keep for notebook**, **Defer** or **Decline**. Give a reason and select **Record review** before changing perspectives. The latest recorded decision for that question controls whether **Prepare notebook draft** is available. This opens an editable Curiosity draft. It cannot start a session, approve an experiment or run a measurement. Experiments still require separate human approval.
4. **Download review** before closing Open Studio or starting a new session. The file contains the current set of four responses, passages, source locations, hashes and decision history, including your notes. Check them before sharing. A review has no authority to execute anything or change a finding.

### How a contradiction qualifies

The [selection logic](../src/bethesda/rain/observatoryQuestions.ts) starts with explicit `contradicts` links in the evidence pilot. It checks the disputed record and follows dependency paths to claims marked **Under review**. Both traversal engines must agree. Withdrawn endpoints and paths through withdrawn records are excluded. The current reading has two qualifying contradictions affecting three claims, with four perspectives per claim. The withdrawn threshold remains visible under **Excluded contradictions**. Challenges, negative results and limitations keep their original status. The desk does not search the rest of the corpus for new contradictions.

### Optional local questions

The [operator helper](../server/rain/studio/observatoryQuestions.ts) exposes `collectQuestions(edgeId, claimId, grant, transport, approve, signal)` to local code. There is no public endpoint. An operator supplies a trusted loopback transport, a bounded grant for four zero-cost local requests and a human confirmation callback. Show the exact request, budget and destination, then confirm its digest separately for each perspective. A refusal or invalid reply stops collection. Each perspective sees the same source records and its own role, and can abstain with a cited reason. See the [mock transport tests](../server/rain/studio/observatoryQuestions.test.ts).

Save the returned object as JSON and select **Open local model file**. Only a question set matching the current graph, claim, required citations, schema and digest is accepted (32 KiB maximum). Authorship and interpretation remain unverified. A downloaded review cannot be imported as a question set. No imported text grants approval.

## Evidence pilot

Start with **What missed tolerance?** Select **Reconstruction rules** to see the two-hop path through the independent reconstruction. Lower the limit to one hop. The target becomes unresolved. Restore the limit and inspect **12 findings retained** from the miss. That link qualifies a claim and cannot carry a dependency path.

| Reading         | What to inspect                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DRR revisions   | The [review](RAIN_LITERATURE_REVIEW.md#dynamic-resonance-rooting-which-version-to-read) links the historical Computational Framework to November 2026 v3. Friction Mechanism is a separate proposal with no revision link. The guarantee assumes independent, circularly stationary coordinates and uniform full-group rotations. The pinned manuscript treats calibration of restricted offsets separately.                                  |
| DRR outcomes    | Twelve reconstructed findings held. None of 123 comparisons reached significance after Holm correction. This leaves equivalence open. The reverse correlation at φ = 0.9 missed the 0.01 tolerance (0.228 versus 0.2177). All three external holdouts missed their registered claims. Follow each to its own reported outcome.                                                                                                                |
| Coherence Depth | Under **Can the error figures stand?**, follow the percentages to Proposition 12 and step (39). The [endpoint counterexample](RAIN_LITERATURE_REVIEW.md#coherence-depth) contradicts the general pointwise step. Withdrawal of the bound is a review recommendation. The manuscript itself withdraws the above-one criterion and its detection rates. Examine the finite-grid assumption, rate ceiling and omitted summation term separately. |

The 34 records and 38 directed links are editorial readings. Each link states a reason and cites both endpoints. Select **Inspect any record** to reach disconnected records. A path follows only _assumes_, _requires_ and _tests_ under the same two checked algorithms as the synthetic exhibit. Revision, contradiction, limitation and other context remain visible in their original direction. No similarity search, experiment replay or inference of scientific truth is involved.

### Checking the source passages

The pilot cites three files in the [17-document snapshot](../src/rain/data/source.json), the review, and two external DRR files. The other fourteen corpus entries have no curated links yet. Corpus paths name decoded entries inside [the pinned bundle](https://github.com/topherchris420/lop-nur-twin/blob/d043d03f5d05637510b4a994137858897b6090fe/src/rain/data/corpus.json). The manifest records the original library revision. This check uses the preserved import directly. The review and DRR sources are separate from the citation corpus.

[Passages](../src/bethesda/rain/evidencePassages.json) preserve the source text, including line breaks and imperfect mathematical typography. Inspect the file SHA-256, one-based inclusive lines and half-open UTF-16 offsets in the reader. Source addresses are plain text. Only excerpts travel to the browser. The [graph](../src/bethesda/rain/evidencePilot.ts) and passages share a canonical SHA-256 of `a79277d7511446573460e51d011311ccd6cd91c3e3c894f86b238833ab445fd0`. This detects changes to the reviewed snapshot. It is neither a signature nor an independent replication.

Run from the checkout root with Node 22.18 or later. The offline check verifies the corpus and manifest pins, checks 22 local excerpts against the actual documents and binds all 38 excerpts to the graph digest. To recheck the other 16 against full source files, supply unmodified copies of [v3 main.tex](https://github.com/topherchris420/dynamic-resonance-rooting/blob/1b1ab6b7372d3457c5a2760789f60d2def3dc49d/paper/drr-v3/main.tex) and the [reconstruction README](https://github.com/topherchris420/dynamic-resonance-rooting/blob/715267186343866511dc2201548444a3e7707b76/results/expected/v3_reconstruction/README.md) in that order. The checker makes no network requests.

```sh
node scripts/run-ts.mjs scripts/verify-evidence-pilot.ts
node scripts/run-ts.mjs scripts/verify-evidence-pilot.ts /path/to/main.tex /path/to/README.md
node_modules/.bin/vitest run src/bethesda/rain/evidencePilot.test.ts src/bethesda/rain/researchTraversal.test.ts --maxWorkers=1
```

For a new reading, review the exact quote and surrounding context before updating the pins. Keep historical files intact. The traversal test compares both engines with independent all-pairs distances for every start, both directions and every cap from 0 through 33. The synthetic benchmark below is unchanged.

## Synthetic example · What depends on a clock?

Start at **Clock sync**. Two hypotheses, three trials and two draft papers depend on it in the sample. Select **Echo paper** and set aside **L01**. The direct assumption behind the echo estimate disappears from the search. The draft remains reachable through the phase hypothesis and joint trial. Restore the link and reverse the search to work from the paper back to its inputs.

A number is the minimum count of links from the starting record. Gold highlights one shortest path. In the dependent view, follow the solid arrows from prerequisite to dependent. The inspector keeps each statement in its original direction. For example, “Echo delay assumes Clock sync” reads the same in both views. The dashed drift objection stays visible. The disconnected light study illustrates an unrelated record.

The map uses the existing scientific graph vocabulary. Only **assumes**, **tests** and **requires** qualify for this review question. A challenge, contradiction or supporting statement cannot silently become a dependency. Reachability identifies a record to reconsider. It says nothing about whether a claim is true, whether every prerequisite is necessary or whether the links were correctly inferred. Section labels refer only to the fictional passages in this example.

## Two engines, one question

The queue performs breadth-first search on outgoing adjacency lists. The second engine takes inspiration from [Looped Weight-Space Programming](https://github.com/mbzuai-oryx/LoopedWSP) and the authors’ [GraphWalks example](https://mbzuai-oryx.github.io/LoopedWSP/). Its fixed operation is a sparse Boolean adjacency update. Each edge reads a binary signal from its source in the **previous** frontier. At each destination, pool incoming signals by OR, mask out previously reached nodes, then replace the frontier. A second channel records the first active edge in sorted order. This is ordinary TypeScript. No transformer, trained parameters, upstream weights or external benchmark data are used.

The same prepared graph supplies both engines. They use the same origin, direction, eligible links and maximum number of hops. In a tie the smallest incoming link ID in JavaScript string order wins at each destination. The filter, reversal and optional omission precede the traversal. Bounds are 256 nodes, 4,096 links and 256 hops. Invalid IDs, missing endpoints, duplicate identities and invalid budgets fail before traversal.

Each round finishes an entire layer. The search is complete when all records have been reached, a round adds nothing, or the maximum simple path length has been covered. At a smaller limit, unseen records remain **unknown** unless completion was proved. A zero-hop search still includes the starting record. A path check verifies the root, predecessor links, decreasing distances, edge bounds and tie choices. Tests also use a separate Floyd–Warshall implementation over the original graph, including all 512 directed three-node graphs with self-links and all starts in fifteen additional seeded networks.

## Reproduce the synthetic comparison

Choose **Benchmark → Run benchmark**. Filter by size or replay a pair round by round. The JSON includes all pairs regardless of the filter. For a local timed run from the repository root, use the existing dependencies with Node 22.18 or later.

```sh
node_modules/.bin/vitest run src/bethesda/rain/researchTraversal.test.ts --maxWorkers=1
node scripts/run-ts.mjs scripts/benchmark-research-graph.ts > research-graph-results.json
```

Five families × three sizes (16, 64, 192) × four seeds (1021, 2081, 3083, 4091) give 60 labeled graphs. For each, search in both directions with a four-hop cap and a full budget of size minus one. Seeds permute identifiers, and also vary extra arcs in the cyclic and dense families. Some topologies repeat. Directions, caps and seeds are paired checks, not independent statistical samples. A distractor contradiction must never create a shortcut.

| Family    | Pairs matching and checked | Incomplete pairs | Queue link inspections | Loop link inspections |
| --------- | -------------------------: | ---------------: | ---------------------: | --------------------: |
| Chain     |                    48 / 48 |               24 |                  2,248 |               334,008 |
| Branches  |                    48 / 48 |               16 |                  2,696 |                32,400 |
| Cycles    |                    48 / 48 |               23 |                  7,158 |                77,683 |
| Islands   |                    48 / 48 |               24 |                  1,160 |               171,200 |
| Dense     |                    48 / 48 |                0 |                 46,814 |               177,492 |
| **Total** |              **240 / 240** |           **87** |             **60,076** |           **792,783** |

A pair passes if distances, predecessor choices and completion status match and both path checks pass. A pass on a capped pair certifies the partial answer only. Mismatches retain both answers and cause a nonzero CLI exit. The canonical report digest is `5b2bd5fdfe78fa2d2c886a4fb233cae4041290b8493da2aac401911089b2b3fa`. Each answer digest covers distances, incoming edge indices and completion in sorted order. Recreate the graph from the recorded design and generator to recover the IDs.

The loop inspected about 13.2 times as many links in aggregate, including 334,008 against 2,248 on chains. Keep the queue for routine traversal. The loop makes propagation easy to inspect. Counts exclude preprocessing, node scans, memory overhead and path validation. They do not measure elapsed time.

The CLI also records local microseconds per call in eight batches after a warmup batch per engine. Batch size adapts to case cost and is identical within each pair. First position alternates. The timed section includes state allocation, traversal and a small output read. It excludes graph preparation, checking and serialization. The full-budget summary takes a median over batch averages for each case, then a median across those 120 cases. Timings vary with hardware, runtime and load and are outside the digest. These checks establish no performance or reasoning claim about neural networks, unstructured papers, scientific validity or the frozen Commons study.
