# R.A.I.N. Curiosity Protocol

**Curiosity without a prescribed form of expression.**

The question is whether freedom to choose a method helps a team explain a scientific result. Someone who leaves the notebook with a better counterexample and no creative work has made a useful contribution. The [pilot design](RAIN_CURIOSITY_EXPERIMENT.md) specifies what would count as improvement.

## Try the private build

Open **R.A.I.N. Open Studio → Curiosity** outside a live meeting. The preview contains the same Curiosity component on its own. No model, account or connection is needed.

1. **Notebook.** Inspect the reverse correlation miss. Follow the upstream records and expand a passage. You can select any of the 34 records in the [Observatory evidence pilot](RAIN_RESEARCH_GRAPH.md), or start without a reading. Change the objective, method policy, turns and minutes before authorizing.
2. Write a proposal at one seat. A second seat can challenge it by replying to its number. An invitation names one recipient, who can accept, decline or leave it open. All manual entries are attributed to the human, even when using different perspectives.
3. In a flexible session, a proposal can name an optional method. To explore it, reply to the proposal with a note. The editor then offers text, sketches, labeled diagrams and short sounds. A new form can be described in plain text under its own name. A participant can skip the editor entirely.
4. **Pause** suspends contributions. **Record direction** adds to the original objective and never resets limits. **Resume** grants no turn automatically. **Stop** closes the journal. Select the JSON record to copy it before leaving the panel. The browser keeps no saved copy.
5. **Walkthrough** uses fixed host text about two synthetic sensors. Advance one turn at a time. The script records a redirect without pretending to understand it. It contains no creative artifact and supplies no examples to future models.
6. **Comparison** checks the scoring procedure against a constant answer. Expand the six paired tasks and the raw records. A 100% repeat rate can coexist with 2 correct answers out of 6.

## What the four seats share

The [Open Studio](RAIN_OPEN_STUDIO.md) and [Research Observatory](RAIN_OBSERVATORY.md) remain available. The new panel has its own in-memory record. The earlier studies, journal vocabularies, Gallery, published art and recorded conversations keep their original meaning. Existing meeting credentials and model settings cannot start a Curiosity session.

| Component                                                      | Responsibility                                                                                                                                                               |
| -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Protocol](../src/rain/curiosity/protocol.ts)                  | Validates the exact brief, model identity and prices, research roles, ordered replies, invitations, source references and optional method proposals.                         |
| [Session](../src/rain/curiosity/session.ts)                    | Opens separate handles for James, Jasmine, Luca and Elena. Dispatches a single approved turn, checks usage, records provenance and enforces controls.                        |
| [Workbench](../src/rain/curiosity/artifact.ts)                 | Rebuilds bounded data from a closed vocabulary. Only host React elements, polylines, text and explicitly played tones reach the user.                                        |
| [Ledger projection](../server/rain/studio/curiosityLedger.ts)  | Checks closed host journals against a pinned head and derives claims and unresolved objections using the existing collaboration ledger.                                      |
| [Provider boundary](../server/rain/studio/curiosityAdapter.ts) | Separately gates exact loopback or allowlisted hosted destinations. A trusted text transport must be supplied by an operator. No network transport ships with the protocol.  |
| [Matched pilot](../server/rain/studio/curiosityPilot.ts)       | Locks the free local configuration, run order, independent repeats, limits and session count. Prevents overlapping assignments and premature scoring through this interface. |
| [Scoring](../src/rain/curiosity/comparison.ts)                 | Generates matched tasks, computes objective keys, masks review packets and retains all assigned denominators, negative deltas, missing values and costs.                     |

A model seat receives its own focus from the existing roster, the objective, selected evidence, human directions, turn order and public notebook. It sees no other seat's system instructions or private reasoning. The host opens four distinct clients and reconstructs the shared context for stateless, single-completion transports. There is no persistent personal memory, remote thread, pooled conversation, hidden cross-arm history or self-modification. Separate contexts do not imply independent statistical samples or independent models.

The conventional condition uses scientific prose and calculations. The flexible condition offers a choice of method without a list of creative forms. Only a prior method proposal makes the representation schema available. The later schema can itself influence choices. Preserve the turn at which that happens. Plain text may still contain expressive language in either condition. This design tests permission and tool availability together.

## Reading a record

A human sets the goal and classifies a model brief as objective only or directed. A model's new unthreaded contribution under an objective-only brief is a **candidate initiative**. The recorded label `agent-initiated` describes the absence of an explicit method direction or reply edge. It cannot establish spontaneous intent. A formal answer is a task response. A reply to one's own proposal is an own follow-up. Other replies are peer responses. A directed brief or subsequent redirect makes model entries human-directed. Scripted entries always remain scripted. Review the actual instructions, proposal and parent before attributing originality. The machine cannot reliably detect an implied suggestion or a missing reply reference.

The notebook uses the existing `agent-event/v1` envelope. Operator approvals bind the objective, resource bounds, provider, prices, perspectives, policy and optional source snapshot by digest. Each request reserves resources and records its digest before dispatch. The notebook preserves turn text, authorship, method, contribution, invitation, citations, objections, controls, usage and reason for closing. Only accepted, validated contributions are retained. Failed attempts retain bounded status and accounting, without raw provider exceptions or malformed text. A hash chain detects edits relative to a known head. It cannot authenticate whoever generated it.

A selected passage contains the pinned revision, source file digest, lines and offsets. The graph's two traversal algorithms must agree on the two-hop upstream search. Context links such as contradictions and revisions remain separate. Nothing is fetched, linked from model prose or written back to the corpus. The reading is a reference, never an admitted experiment. The ledger can mark a proposal contested, but a passage, a vote, an analogy or a drawing cannot resolve it. Questions remain open for human review even if another seat suggests an answer.

## Bounds and operator responsibilities

- Each brief allows 4–16 attempts, 5–600 seconds including pauses, up to 262,144 reserved tokens and at most 5,000,000 microdollars. Those are implementation ceilings. The supplied offline modes and proposed pilot have **zero paid budget**. The visible notebook has at most 16 entries, eight pauses and four short redirects.
- A generation reserves UTF-8 prompt bytes plus 128 for the wrapper and up to 1,536 output tokens. A prompt envelope over 32,768 tokens or reply over 16 KiB is refused. A transport must independently verify tokenizer and provider limits before sending. Interrupted calls keep their reservations. An absent usage receipt means unknown reported cost. No retry, automatic turn or permission change occurs.
- Bounded text uses up to 1,200 characters per attachment. Geometry permits eight lines of 2–24 points in a unitless 0–100 square with up to eight short labels. Sound permits twelve sequential 80–1,200 Hz tones of 50–500 ms, six seconds total. No microphone, external samples, executable markup or file input. Only the listener can start playback.
- The server gate requires a fresh, reviewed grant, a destination pinned by the operator and separate consent for hosted processing. It contains no credentials, API route, environment autodiscovery, model daemon or paid implementation. The browser supplies neither grants nor transports. A reviewed future integration must enforce the existing exclusive lab lock, exact destination and DNS policy, budgets, provider privacy, no retention or training, no auxiliary tools, and cancellation outside the process as well. A promise or abort signal alone cannot guarantee upstream cancellation or billing. Do not wire the adapter into an existing live route by reusing a previous approval.
- A local injected transport is the first candidate after review. Even a loopback server can forward requests elsewhere. Verify isolation independently. The policy assumes trusted operator code and a trusted clock. It cannot sandbox a malicious implementation of a transport.

The [EIM-1 retrospective](https://openai.com/index/surprising-agent-behavior-in-eim1/) motivates preserving the order of interventions and distinguishing exploration from human encouragement. The interdisciplinary studio is an experiment in collaboration. Neither the historical reference nor any artifact validates an inference about consciousness.

## Verification

Use the repository's pinned Bun and existing lockfile. All commands below are offline after dependency installation.

```sh
node_modules/.bin/vitest run src/rain/curiosity server/rain/studio/curiosity*.test.ts --maxWorkers=1
node_modules/.bin/vitest run src/bethesda/rain/{authority,commons,evidencePilot,researchTraversal}.test.ts --maxWorkers=1
node scripts/run-ts.mjs scripts/verify-evidence-pilot.ts
bun run claims:check
bun run test:fast
bun run build
```

The standalone pilot exercise in the tests uses fixed replies and no credentials. Full passage verification needs both pinned DRR files as described in the [graph guide](RAIN_RESEARCH_GRAPH.md). No result from this software validation measures the effect of creative freedom.
