# R.A.I.N. Open Studio

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio**.

## Center for Experimental Research

Open **Research Center** for [three supervised programs and two workbenches](RAIN_RESEARCH_CENTER.md). Compare recorded plate patterns, evaluate held-out DRR forecasts, or study when discussion corrects a first answer. The workbenches connect private research histories to signal prototypes and locate differences between retained records.

## Independent studies

Outside a live session, open **Independent studies** to [coordinate four private
first readings, respond to a brief, or repeat a study blind](RAIN_INDEPENDENT_STUDIES.md).
The facilitator can also prepare a long-term program, review a challenge, and
draft a bulletin with a separate handoff to the institutional journal.
Each experiment requires its own human review.

## Curiosity Protocol

Outside a live session, choose **Curiosity** for a [human notebook, scripted
walkthrough and paired scoring check](RAIN_CURIOSITY.md). Start with an
objective. Methods are optional and proposed by participants. The private
pilot has its own schedule and no enabled model connection.

## The research commons

Start at **The first ten seconds**. Four host-written role cards interpret
[Demonstration B](RAIN_COLLABORATION.md). They are an editorial companion,
separate from both the original exchange and any live model. The cards never
enter a model prompt automatically. You can copy a question into a new brief
and review it before authorizing that session. Open **Replay**
to see the original journal at the first two objections, or seek back to event 1.
The board uses the archived oscillator events, challenges, measurements and claim
lineage. It checks the hash chain against the sealed evidence. Short descriptions
and the plot are host views. No model wrote the recording. The numerical result
concerns a simulated oscillator. Nothing here establishes a new law of physics.

[OpenAI's EIM-1 account](https://openai.com/index/surprising-agent-behavior-in-eim1/)
inspired the visible shared board, explanatory artifacts and operator intervention.
Studio uses the lab's own perspectives and the operator's local model. No inference
about sentience follows from model text.

The working idea comes from Bell Labs and E.A.T. Put a drawing beside a
measurement, let another discipline object to it, and make that objection
testable. The first drawing deliberately leaves out mass and damping.

- **Board** follows invitations, voluntary responses, disagreement, citations
  and credit. The script is an example. It never supplies a live answer.
- **[Observatory](RAIN_OBSERVATORY.md)** lets a temporary group test a
  question, invent a term, make a work and challenge a procedure. Revisit a
  counterexample before deciding what a later group may inherit. This
  offline demonstration runs without a model.
- **Notebooks** groups shared turns by perspective. Add a human annotation
  alongside a seat. Notes have human attribution and stay out of prompts.
- **Workbench** selects any of twelve archived systems. Red marks the short
  window, the ring marks the long window and the blue line recomputes a
  textbook prediction. The registered tolerance is 0.0201. Adjusting it
  recounts existing winners without changing the test. The two schedules
  differ in duration and sampling. Neither starts after the transient.
  In a local session the bench instead shows that session’s actual run
  receipts. A proposal and its falsifier remain unexecuted.
  Outside a session, choose **Research graph** to open the
  [Research Observatory](RAIN_RESEARCH_GRAPH.md), trace dependencies in a
  fictional timing study and compare two graph algorithms on synthetic data.
- **Gallery** opens with the external exhibition outside a session. The separate artifact gallery shows text contributions. The host drawing uses the two drive
  rates. **Add the pens** sums rotating unit vectors. **Cross the axes** maps
  one cosine to each axis. Changing exposure extends or trims the trace.
  The trace has no displacement units. Neither drawing simulates damping.
- **Archive** keeps refutations, superseded claims and their replacements,
  unresolved questions, closed session records including failures, and the
  meeting journal. The formula check is an arithmetic check only. No model
  text receives a verified label. To follow a question, draft a new salon
  from the archive and review its full text. The prior transcript stays out.
  The new session uses a different fixed oscillator from the replay.
- Human notes (64 per visit) and copies of returned records live in memory
  only until the dialog closes. For a private copy, select the JSON in
  **Archive** before closing. This is a read-only export with no capability
  key. The server may retain an ended in-memory job until replacement or
  timed cleanup. No background sync, notebook import, shared registry or auto-save.

## Creative contributions

[Art that carries a rule](media/rain-lab-creative/README.md) records two visual artworks contributed by Elena (Christopher's ChatGPT assistant): _The Fourth Gesture_ and _The Memory Register_. The latter includes a decoder and reproducible generator. These are external creative contributions, not live session outputs or scientific evidence. The exhibition appears only in **Gallery** outside a session. It sends no prompts and writes no notebook or evidence records.

Choose **The Memory Register**. Select a mark with a pointer or tab to the painting and move with the arrow keys. Choose **Row**, **Column** or **Layer**, then **Conceal symbol**. **Reconstruct symbol** uses the three other marks on that line. If another is missing, try another direction. **Conceal panel 4** lets you rebuild all sixteen marks from the first three panels. **Reset** restores the original. Leaving the work clears the masks.

The poem supplies the words. Only the two parity bits can be recovered. The [decoder](media/rain-lab-creative/decoder.md) lists every symbol. Run `bun run test:run src/bethesda/rain/memoryRegister.test.ts` for the browser logic and `python docs/media/rain-lab-creative/verify-memory-register.py` with NumPy and Pillow for an independent check of the rendered dots.

## The Palimpsest

Outside a session, choose **Palimpsest** or enter from **Gallery**, **Workbench** or **Archive**. [Exploratory Salon 001 · The Memory of Sound](SALON_001.md) preserves the eight-turn discussion that led to this work, including the withdrawn interpretation and Elena’s poem.

### Play and pass

The opening 440 Hz pattern is prepared by software. Click a tone or focus it and press Enter or Space. Sound starts off. Optional sine tones and the animation compress five simulated seconds into about one second. **Pass the plate** hands the current arrangement to the next person at the same screen with sound off. The display keeps the last eight tones. **Reset sand** returns to a reproducible scatter. Closing the studio clears visitor state and reports. No identity, microphone, network, model or study authorization is involved in the exhibit.

**Sand** shows 24,576 simulated grains. **Reconstructed** adds their previous positions in blue. **Imagined** rotates a sample of motion lines into a drawing. There is no measured layer. The frequencies select invented fields on a unit disk. Every half second each grain drifts partway toward a nearby zero along the local normal, with the boundary clipped to the disk. Only positions carry over. The simulation omits collisions, friction, real plate modes and sensor noise.

### Compare histories

The experiment starts independently of the instrument. A is always the reference. Each of the two preparation slots lasts five simulated seconds. The final drive is always 440 Hz.

| History | Preparation in Hz                                                                  |
| ------- | ---------------------------------------------------------------------------------- |
| A       | 220 then 330                                                                       |
| B       | 330 then 220                                                                       |
| C       | 440 then 440                                                                       |
| D       | Silence in both slots                                                              |
| E       | One seeded pair drawn with replacement from the three tones, shared across repeats |

Try A against B, then restore the initial scatter before the final drive. This control bypasses preparation. A against A and the reset control should give zero excess at every time. A random pair can coincide with another history.

Six consecutive seeds each generate 512 grains, paired across histories. Observe positions at 1, 5, 10, 30, 60 and 120 simulated seconds. For each snapshot, apply one common five-second probe on a copy. Compare the resulting displacement vectors separately. A probe never changes subsequent observations.

For each pair of clouds, project onto eight equally spaced axes over a half circle, sort each projection and average absolute differences in plate radii. This finite approximation to sliced Wasserstein distance differs from full two-dimensional optimal transport. Subtract the mean of the two within-history means (15 pairs apiece) from the mean across histories (30 pairs with different starting seeds). Keep negative values. Pairs share scatters and the times share trajectories. The chart spaces observations equally. The JSON includes the design, realized tones, seeds, all pair distances and a SHA-256 digest of the canonical report. Copy it from the latest eight runs before closing. Floating-point details can vary across engines.

The simulation illustrates a retained trace and a response. Given complete positions and a probe, the next state is determined. These distances cannot test for hidden mechanical states, recoverability on unseen trials, statistical significance or real material memory. No results enter a research ledger or the frozen comparison. Independent reviews remain outstanding.

Run `node_modules/.bin/vitest run src/bethesda/rain/palimpsest.test.ts` for the synthetic checks.

## Urban Studio

Select **Urban Studio** in the commons outside a live session. Start with Half
Street SW in Washington, DC, or visit [Mannahatta × OpenCities](https://phaseroot.vercel.app/city),
choose a lot and load its local screening JSON here. The lab displays addresses
as plain text. Copy the city address to a separate tab. Only the three public
tour stop IDs can appear in it. A custom outline
stays in the tab. The city viewer and its attribution stay on Mannahatta.

Choose **Start design round**, then move the assumed entrance. James places a
rain garden opposite it. Jasmine tests paving at the threshold. Luca splits
the planting between two margins. Elena asks how to separate two trials on
one site. Select each name to see a plan and another seat’s objection. Pin
a sketch, change the entrance, then pin another to compare. **Exhibit all
four** replaces the local display with the current set. Entering live setup,
ending the round or closing Open Studio clears it.

These four roles are scripted. They never send a prompt, start a model,
write a claim or change a simulation. Their north-up diagrams cut strips
from the outline until the **area** matches the requested share. An irregular
boundary can produce separate patches. A tree border represents an idea,
without a tree count or runoff credit. The assumed entrance, circulation,
grade, soil and physical fit all need field checks.

The screening panel repeats Mannahatta’s central estimates for two
**separate** interventions against an all-asphalt baseline. Do not add the
two or use them as predictions for the drawings. The local reader checks
the closed `mannahatta-urban-v1` shape, size (8 KiB), source syntax,
bounds, outline geometry and basic volume consistency. It cannot establish
authenticity or field accuracy. Imports stay outside the notebook and archive.

[Example outline](../src/bethesda/rain/urban-example.json) ©
[OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
[Way 48110941](https://www.openstreetmap.org/way/48110941), version 8, from
Mannahatta’s December 26, 2026 snapshot. The final repeated vertex is omitted.
The reference screen uses one inch of rain, a 6% garden and 30% paving.
Keep the attribution with this outline and publish database derivatives
under ODbL. See [NOTICE](../NOTICE) and the
[OpenCities data terms](https://github.com/william-wei-zhu/opencities/blob/main/DATA-LICENSE.md).

## A ten-second worksheet

On the **Board**, open the ten-second worksheet from the scripted Jasmine
card. Alternatively, select a system on **Workbench** and switch from
**Archived survey** to **Ten-second worksheet**. Predict whether the delayed
peak will be lower, the same or higher. **Unsure** is a valid choice.
Review the system, prediction and method, then select **Calculate** for that
one system. The button binds the visible selection to its digest. Changing a
selection cannot calculate anything by itself.

The host evaluates a closed-form underdamped oscillator response from rest
using one set of archived parameters. It compares 13 drive ratios from 0.80
to 1.04 in steps of 0.02. Each reading measures RMS displacement over ten
seconds. The primary pair starts at zero and at eight decay times. Both
windows open at the same drive phase, which can require different phases at
switch-on. A third reading follows the first drive continuously to the later
window. The two late readings can disagree. The worksheet integrates the
squared response with 2,048 and 4,096 Simpson intervals. The original short
window instead gave 101 samples equal weight. Keep both results when they
differ.

Look at system 04 for an unchanged matched-phase peak and a different
continuous-drive answer. System 10 demonstrates a sensitivity to weighting.
These are development examples. The fixed worksheet has no registered
standing. Grid edges, near ties and resolution changes limit interpretation.
No model text is interpreted as a calculation request. The host does not
invoke a simulation engine, admit a claim or spend a live session budget.

The first calculation for each system stays in the visit's **Archive** with
the prediction, method, parameters, 39 readings and checksum, or a failure.
**Gallery** shows each completed curve. Copy the notebook JSON to retain the
sheets before closing. The export does not reauthorize work.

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

1. Choose **New session** or **Set up live session** from Replay. Keep the objective about the synthetic
   oscillator. Review the model, drives, question, durations and ceilings.
   Type the eight-character prefix and authorize just this session. This is
   a local attestation. It does not authenticate a person's identity.
2. James proposes, Luca designs, Jasmine challenges and Elena verifies. The
   rotation repeats only for eight-turn sessions. Posts may open new threads,
   question an approach, disagree or revise. Earlier turns remain in the
   journal. Creative exploration and Open salon allow original plain-text artifacts.
   No artifact is executed, followed or treated as evidence.
3. **Open salon** is an occasional, explicit choice. James opens a question
   inside the objective. All seats can branch, invite a later seat, accept,
   decline or ignore an invitation, propose a test and name a falsifier.
   An invitation cannot change the order or add a turn. Later turns see the
   shared posts and unresolved invitations. Eight turns permit a second
   exchange. A salon can end without agreement. The structured decision
   still addresses the separate A/B benchmark and may be inconclusive.
4. **Advance one turn** admits at most one call. No timer or resume advances
   a meeting. **Check status** refreshes the last reported time and state.
   **Pause** aborts a pending call, retaining its charge. **Redirect** while
   paused adds a direction to the next prompt. **Resume** cannot increase
   limits. **End session** is terminal. Closing requests an end. Loss of the
   tab stops new dispatches and the original deadline remains in force.
5. Inspect the cited window and run hashes on any turn. The existing host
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

## Evaluation

The [frozen commons pilot](RAIN_COMMONS_STUDY.md) compares conventional
discussion with salons. The original protocol below still compares conventional
discussion with creative exploration. Their results must be kept separate.

## Original frozen paired study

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
node_modules/.bin/vitest run server/rain/studio src/rain/collaboration src/bethesda/rain/authority.test.ts src/bethesda/rain/commons.test.ts --maxWorkers=1
```
