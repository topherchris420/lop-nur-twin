# R.A.I.N. Research Observatory · Research graph

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Workbench → Research graph** outside a live session. The exhibit and benchmark use fictional records with explicit links. No papers, models, study cases or network services are needed. Nothing goes into a journal or changes an authorization. Leaving the instrument clears its controls.

## What depends on a clock?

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
