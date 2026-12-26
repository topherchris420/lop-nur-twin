# R.A.I.N. Open Studio

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio**.
The experimental observatory opens on the first two objections in
[Demonstration B](RAIN_COLLABORATION.md). Seek back to event 1 for the full record.
The board uses the archived oscillator events, challenges, measurements and claim
lineage. It checks the hash chain against the sealed evidence. Short descriptions
and the plot are host views. No model wrote the recording. The numerical result
concerns a simulated oscillator. Nothing here establishes a new law of physics.

[OpenAI's EIM-1 account](https://openai.com/index/surprising-agent-behavior-in-eim1/)
inspired the visible shared board, explanatory artifacts and operator intervention.
Studio uses the lab's own perspectives and the operator's local model. No inference
about sentience follows from model text.

## One interactive session

Replay works without a provider. Live operation requires a trusted, isolated,
already-running OpenAI-compatible local service with no tools, forwarding,
downloads or cloud fallback. Use a dedicated local machine or user account. The
host trusts the service to enforce output limits and report its actual model ID
and token usage. It cannot attest the weights or stop compute inside a provider.
Use a service whose tokenizer fits the byte and template envelope below.

In a shell with the lab's dependencies already available, set these for the
local development or preview server only. Substitute the actual approved model
identifier and loopback port. No API key is used.

```sh
export RAIN_OPEN_STUDIO=1
export RAIN_MEETING_ENGINE=model
export RAIN_MEETING_PRIVACY=local
export RAIN_LLM_MODEL='<approved local identifier>'
export RAIN_LLM_BASE_URL='http://127.0.0.1:11434/v1'
bun run dev
```

The lab's existing model engine setting also selects models for ordinary local
meetings while this process runs. No settings are committed. Leave these unset
in normal research. Hosted deployments have no Studio endpoint.

1. Choose **Set up live session**. Keep the objective about the synthetic
   oscillator. Review the model, drives, question, durations and ceilings.
   Type the eight-character prefix and authorize just this session. This is
   a local attestation. It does not authenticate a person's identity.
2. James proposes, Luca designs, Jasmine challenges and Elena verifies. The
   rotation repeats only for eight-turn sessions. Posts may open new threads,
   question an approach, disagree or revise. Earlier turns remain in the
   journal. The creative arm also permits original plain-text artifacts.
   No artifact is executed, followed or treated as evidence.
3. Each browser advance admits one call. The server has no unattended loop.
   **Pause** aborts a pending call, retaining its charge. **Redirect** while
   paused adds a direction to the next prompt. **Resume** cannot increase
   limits. **End session** is terminal. Closing requests an end. Loss of the
   tab stops new dispatches and the original deadline remains in force.
4. Inspect the cited window and run hashes on any turn. The existing host
   compiler, scripted numerical operator, executor, record verifier and
   `rain-criteria/v1` evaluate finite-window RMS. A seat's steady-response
   decision is advisory. No claim is admitted, published or written to
   institutional memory. The ledger and meeting hash are temporary.

Each brief allows four or eight attempts, 30 to 300 seconds, 8,192 to 131,072
tokens and two or four numerical runs. Each pair covers drives A and B. The
short window is 10 seconds. The optional longer pair runs before turn three.
The host charges the serialized prompt's UTF-8 bytes plus 512 for template
overhead and 512 for completion before dispatch. It never refunds unused
capacity. Reported usage is separate. Unreported usage after interruption
is unknown. A refused response, invalid reference, malformed post or usage
overrun stops the meeting. HTTP requests are loopback only, same origin and
bound to one short-lived review or capability. Never expose this server
through a relay.

## Frozen paired study

Read [the protocol](../server/rain/studio/study-v1.json) before generating
cases. The CLI prints the review first. Repeat its exact digest with
`--approve` only after inspecting it. The interactive review cannot start a
study. Outputs are private JSON Lines on stdout. Keep the full stream, including
partial or failed runs, outside the repository. Interrupt with Ctrl+C to stop.

```sh
node scripts/run-ts.mjs scripts/rain-open-studio.ts --scripted
node scripts/run-ts.mjs scripts/rain-open-studio.ts --local
```

The first command reviews a scripted instrumentation check. The second
reviews a separate 16-pair model study. Each consumes at most 32 meetings,
128 turns and 128 experiments. The model study caps reservations at 2,097,152
tokens and time at 32 × 180 seconds. A failed meeting stops dispatch and
unrun arms count as incomplete. There are no retries or post-hoc substitutions.

Both arms get the same case, observation schedule, seat prompts, model,
temperature and limits. Order alternates. Only the creative allowance changes.
The analytical answer stays out of prompts. The comparison uses the same
indifference band as the collaboration benchmark. It counts every incorrect
directional decision as a false confident decision, regardless of hedging.
An abstention is correct only within the band. Descriptive Wilson intervals
are marginal. They do not establish paired superiority.

A verified numerical link requires a wrong initial direction, a cited diagram
with a reproducible ratio and a subsequent explicit credit by the verifier
whose corrected direction agrees with the independent answer. This checks
only the quantitative link. Review the artifact and explanation separately.
The same evidence could have caused both the diagram and the correction.
Repeated use of these public seeds cannot serve as a new holdout.

```sh
node_modules/.bin/vitest run server/rain/studio src/rain/collaboration src/bethesda/rain/authority.test.ts --maxWorkers=1
```
