# Lop Nur Twin

Lop Nur Twin is an open-source project from Vers3Dynamics for exploring simulated worlds and checking the evidence behind them. It starts with a reconstruction of a desert airfield in Xinjiang. Select a building and you can see which details come from public sources and which the modelers inferred.

Beyond the airfield, you can follow a bus through Bethesda, govern Loulan for a season or observe a digital fly whose life continues after you close the browser. When one of those flies got trapped inside a building, the project kept the failure, the repair trials and the record of how it got out.

**[Watch _The World Kept the Record_](https://lop-nur-twin.vercel.app/film/tour/)** · 2 min 13 sec · [Download the MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/docs/media/Lop-Nur-Twin-Film.mp4)<br>
Follow ECHO’s escape from a simulated building, then explore the worlds and experiments behind its story.

**[Open the 3D twin](https://lop-nur-twin.vercel.app/)** · [Open the field guide](https://lop-nur-twin.vercel.app/guide) · [Choose a world](#02-explore-the-worlds) · [Follow ECHO’s collision repair](#echos-collision-repair) · [Run locally](#07-reproduce-the-work)

**[Visit the R.A.I.N. Lab showcase](https://rainlabteam.vercel.app/)** to explore the lab’s exhibits and research beyond the twin.

<picture>
  <source media="(max-width: 600px)" srcset="docs/media/readme/gallery/worlds-mobile.webp">
  <img src="docs/media/readme/gallery/worlds.webp" alt="Three views from the app: the color-coded airfield, a tree-lined Bethesda street and Noeterra’s political map." width="1440">
</picture>

_Application captures show the evidence lens at Lop Nur, a Bethesda street and Noeterra’s opening Tarim Basin map. [Full-size captures and visual field guide](docs/media/readme/GALLERY.md)._

<a id="from-landscapes-to-living-systems"></a>
<a id="explore-influence-discover"></a>
<a id="01-the-question"></a>

## 01. Lop Nur and the evidence behind it

The model covers a 6.8 km × 6.8 km area around the airfield. The terrain is procedural. To read the reconstruction, open the evidence lens, select a structure, then move the timeline back. The colors distinguish **observed**, **reported**, **interpreted** and **illustrative** details. The timeline shows when the public record supported a claim. [Open with the lens on](https://lop-nur-twin.vercel.app/?lens=1) · [Site model](docs/SITE_MODEL.md) · [Source register](docs/DATA_PROVENANCE.md).

Press **V** or select **Hide panels** for a clearer view. The evidence key stays visible. Press **V** again to restore the map, timeline and telemetry.

Two text views work without WebGL. **Analysis** links a claim to its sources and uncertainty. **Compare** shows what changed between published versions, down to a revision that only changed the wording. [Inspect a claim](https://lop-nur-twin.vercel.app/analysis) · [Compare revisions](https://lop-nur-twin.vercel.app/compare).

<a id="02-the-operating-systems"></a>

## 02. Explore the worlds

Use **Worlds** in the twin's top toolbar to open Lop Nur, Bethesda, R.A.I.N. Lab, Noeterra, Blacksite, Eva's garden or ECHO. The field guide is at the bottom of the list. [Navigation controls](docs/CONTROLS.md#worlds-navigation) cover keyboard access, panel hiding and browser Back.

| Experience                                | Try this first                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| <a id="bethesda"></a>**Bethesda**         | Walk from Bethesda Lane toward the Metro, then switch to **Survey** to follow the buses from above. The geography draws on OpenStreetMap and Montgomery Planning. The people, traffic and disruptions are simulated. [City guide and map credits](docs/BETHESDA_ANOMALY.md)                                                                                                                      |
| <a id="rain-lab"></a>**R.A.I.N. Lab**     | Visit the lab inside Bethesda, or open its public observatory and follow a question from the registered experiment to the result and the critic’s response. [Research observatory](https://lop-nur-twin.vercel.app/research-intelligence/) · [Lab guide](docs/RAIN_LAB_BETHESDA.md)                                                                                                              |
| <a id="noeterra"></a>**Noeterra**         | Rule Loulan in 77 BC. Make a treaty offer, advance a season and read what the other rulers did. **Verify replay** checks a saved history against the simulation’s rules. [Rule Loulan](https://lop-nur-twin.vercel.app/noeterra?scenario=tarim-77bc&play=loulan&seed=1) · [Observe the Mediterranean](https://lop-nur-twin.vercel.app/noeterra?scenario=mediterranean-264bc&play=observe&seed=1) |
| <a id="blacksite"></a>**Blacksite**       | Play a fictional first-person match. In the evaluation viewer, a recorded episode shows the choices a scripted or model-controlled player made with the information it had. [Play Blacksite](https://lop-nur-twin.vercel.app/play) · [Inspect an episode](https://lop-nur-twin.vercel.app/evaluation)                                                                                            |
| <a id="eva-and-echo"></a>**Eva and ECHO** | Open either observer to join a persistent digital fly partway through its day. Eva has a garden of her own. ECHO lives in a separate Bethesda simulation, where you can inspect its recent actions and saved history. [Visit Eva’s garden](https://bethesda-garden-viewer.ciao-chris.chatgpt.site/) · [Observe ECHO](https://lop-nur-twin.vercel.app/live)                                       |

**Read & Respond:** [try the neural interface exhibit](https://lop-nur-twin.vercel.app/read-respond). Predict a toy fly’s escape from a trace, then compare a virtual pulse with an untreated replay from the same checkpoint. Explore the whole held-out set by outcome or reopen a downloaded pair to check every sample in the browser. [Methods and limits](docs/READ_AND_RESPOND.md).

<details>
<summary>Use the resolver and coordinate shortcuts</summary>

1. Open the [3D twin](https://lop-nur-twin.vercel.app/), press the **backtick** key and enter `resolve bethesda`. You can also enter `38.9847,-77.0947` in the **Site Index** and select the result.
2. Inside Bethesda, open **~ telemetry** and enter `resolve r.a.i.n.` to visit the lab.
3. Use the browser’s **Back** button to return first to Bethesda, then to Lop Nur.

</details>

### Blacksite by day and night

[![Blacksite match from the player’s view, with the hangars on the left and mountains across the apron.](docs/media/readme/gallery/blacksite.jpg)](docs/screenshot-blacksite.png)

_A fictional match on the reconstructed airfield, captured in the browser at Ultra quality. [Open the full-size frame](docs/screenshot-blacksite.png)._

<a href="docs/media/readme/gallery/blacksite-lobby.jpg"><img src="docs/media/readme/gallery/blacksite-lobby.jpg" width="49%" alt="Daylight match setup with the striped control tower and a windsock above the hangar."></a>
<a href="docs/media/readme/gallery/blacksite-night.jpg"><img src="docs/media/readme/gallery/blacksite-night.jpg" width="49%" alt="The same tower after dark, with the control room and hangar lights glowing beneath the stars."></a>

[Open the daylight lobby](https://lop-nur-twin.vercel.app/play?quality=3) · [Visit the airfield at night](https://lop-nur-twin.vercel.app/play?quality=3&night=1)

<details>
<summary>A field note from Eva’s garden</summary>

[![Eva resting on the warm windowsill, with the garden observer showing her activity.](docs/media/readme/gallery/garden.jpg)](docs/media/readme/gallery/garden.jpg)

On the evening of 18 November 2026 the garden viewer recorded Eva asleep on the warm windowsill. A later phone capture showed her grooming there. To find Chrisw reading nearby, open **Observation**, expand **A bookmark by the cedar fence** and choose **Look at the book**. [Phone capture](docs/media/readme/gallery/garden-mobile.jpg) · [How the garden observer works](docs/LIVE_GARDEN.md).

</details>

<a id="03-a-machine-must-be-able-to-verify-the-history"></a>

## 03. What can be replayed

### ECHO’s collision repair

**[Watch ECHO’s escape in the field guide](https://lop-nur-twin.vercel.app/film/Lop-Nur-Twin-Field-Guide.mp4)** · [Download MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/public/film/Lop-Nur-Twin-Field-Guide.mp4)

[![The day ECHO got out. Watch the recorded journey from the building to ECHO’s first meal after the escape.](docs/media/echo-collision/field-guide.jpg)](https://lop-nur-twin.vercel.app/film/Lop-Nur-Twin-Field-Guide.mp4)

[**Replay the crossing**](https://lop-nur-twin.vercel.app/guide?tick=7664060) in the field guide. Step back one sample, then press Play to see where the checkpoint puts ECHO. Continue to the break in the journal. The map leaves the missing stretch blank. **Copy moment** links to the selected tick and **Save CSV** exports the readings through the first meal. [How the archive is built](docs/FIELD_GUIDE.md).

**[Try the wall test](docs/rea-research/sri-future-concepts/README.md)** from the field guide, or open `/collision-lab`. Move a probe back from the wall and see when a ray misses it. Then hide the last fly to get trapped and see whether R.A.I.N. still chooses a measurement that catches it.

On 1 November, ECHO slipped inside a simulated building. It kept moving inside the walls for almost three days. To test a fix, the lab ran the old and repaired physics on separately seeded research flies. In a 12-seed comparison, **9 of 12** subjects were trapped under the old physics and **0 of 12** under `digital-fly/9`. On 4 November, ECHO continued from its own saved state with the repaired physics. Its next recorded exit and meal are visible below. [Collision trials](docs/benchmarks/echo-collision/2026-11-03/README.md) · [Incident record](docs/ECHO_COLLISION.md).

[![Two plan views plot ECHO’s sampled positions, first as it crossed the building boundary and later as it reached food.](docs/media/echo-collision/exit.svg)](docs/ECHO_COLLISION.md#how-it-got-out)

_The lines connect recorded positions in the simulated city. A gap in sampling leaves part of the trip unknown. [Rebuild the figure locally](#07-reproduce-the-work)._

ECHO’s persistent run began on **26 October 2026**. Each checkpoint identifies its parent and engine version. An independent audit recomputed **361 of 361** seals between checkpoints **#2,566 and #2,927**. [Audit record](docs/ECHO_COLLISION.md) · [Public ledger](https://github.com/topherchris420/lop-nur-twin/tree/live-fly-ledger) · [Verification guide](docs/ECHO_STEWARDSHIP.md#how-anyone-can-check-it-is-still-itself).

Elsewhere, you can reconstruct Bethesda traffic from a seed and a command log, or rerun a Noeterra history and check the state of each season. [City replay](docs/BETHESDA_ANOMALY.md#replay-and-verification) · [Noeterra replay](docs/NOETERRA.md#reproducibility).

<a id="04-the-test-results-including-the-ones-that-did-not-work"></a>

## 04. Research results and their records

| Question                                                      | What the recorded run showed                                                                                                                                                                                                                              |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does diplomatic memory change Noeterra’s history?             | In the Mediterranean scenario, rulers declared fewer wars when their memory of past treatment was withheld. This result describes the simulated rulers. [Run report](docs/benchmarks/noeterra-civilization/CV-11b7adb76f31fa3d4307bd0b/report.md)         |
| How do simulated Bethesda pedestrians react to a minor fire?  | More pedestrians stopped to watch or record it in both comparisons. A scripted fixture designed the studies. The archive contains the controls, observations and replays. [Bethesda study](docs/benchmarks/rain-discovery-validation/README.md)           |
| Did adding a critic improve the lab’s oscillator results?     | A single self-checking policy and the multi-seat protocol both avoided the fixed template’s errors. The extra critic used more computation for the same accuracy on this benchmark. [Registered comparison](docs/benchmarks/rain-collaboration/README.md) |
| Can CIRCLE and TRIAD retain useful measurements under motion? | Two alternative acceptance rules passed the registered screen on both synthetic pulse generators. Their individual contributions remain unresolved. [Replication record](experiments/crosslab/replication/README.md)                                      |

The test suite rebuilds **309 of the 349 quantities** stated in the claims register from committed records. That check catches a number drifting from its source. The protocol and controls determine what the number can tell you. [Claims register](docs/RESEARCH_CLAIMS.md) · [Coverage by claim](docs/claims/README.md) · [Verification kinds and unresolved evidence](docs/claims/verification.md) · [Literature review and paper errata](docs/RAIN_LITERATURE_REVIEW.md).

<details>
<summary>Digital fly results, including negative and inconclusive findings</summary>

| Test                                                  | Recorded outcome                                                                        | Evidence                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| ECHO checkpoint replay                                | 361 / 361 seals reproduced in the audited interval                                      | [Replay audit](docs/RESEARCH_CLAIMS.md#1-echos-recent-history-can-be-recomputed-independently)   |
| Collision correction                                  | 9 / 12 subjects trapped before; 0 / 12 after                                            | [Collision trials](docs/benchmarks/echo-collision/2026-11-03/README.md)                          |
| Self-model under concealed impairment, ECHO-01        | Path error 0.073 vs 0.370 in registered conditions                                      | [Registered run](docs/benchmarks/fly-behavior/FLY-3dedfd1e08238befa3a2cd09/report.md)            |
| Hidden-change attribution, ECHO-02                    | 0.919 vs 0.537; overconfidence remains                                                  | [Registered run](docs/benchmarks/fly-behavior/FLY-ea1f81b92313cd532b36b4a8/report.md)            |
| Memory and place preference                           | Distinct preferences develop in seeded research subjects                                | [Distinct histories](docs/INDIVIDUAL_CONTINUITY.md#study-a-distinct-histories-from-one-genesis)  |
| Memory with continuously moving food                  | Negative: 1.2 fewer meals per life                                                      | [Moving-food study](docs/INDIVIDUAL_CONTINUITY.md#study-b-open-ended-adaptation)                 |
| ECHO-03 through ECHO-05                               | Inconclusive                                                                            | [Registered outcomes](docs/benchmarks/fly-behavior/README.md)                                    |
| FlyWire FAFB v783 reproduction                        | 10 / 12 registered criteria met                                                         | [Reproduction record](docs/benchmarks/fly-neural/README.md)                                      |
| Connectome odor learning                              | Negative in the tested design                                                           | [Odour-learning study](docs/ECHO_ADAPTIVE_INTELLIGENCE.md#odour-specific-learning-plasticity-v2) |
| Cross-world individual recognition, visual-only study | Negative                                                                                | [Encounter trials](docs/benchmarks/first-contact/README.md)                                      |
| Contact-chemistry familiarity, commons study          | Supported as a sensory-memory effect; behavioral effect unresolved                      | [Held-out study](docs/benchmarks/first-contact/familiarity-held-out.md)                          |
| Embodied plasticity under weak legs, metrology bench  | Inconclusive on 40 held-out subjects; small corrected regression under severe weak legs | [Held-out report](docs/benchmarks/echo-metrology/plasticity-locomotor-v1/heldout/README.md)      |

The intelligence metrology bench reproduced the original plasticity study, then asked it again on 40 new research subjects in nine conditions: inconclusive, with a small regression under severe leg impairment after correction for multiple comparisons. The held-out report includes the protocol, sampled replays, and verdict. [Open the bench](https://lop-nur-twin.vercel.app/metrology) · [Bench screenshot](docs/media/readme/metrology.png) · [Activation record](docs/EVA_ECHO_ACTIVATION.md) · [Study methods](docs/ECHO_INTELLIGENCE_METROLOGY.md).

### First-contact research

In held-out trials, separately seeded research flies responded to familiar chemistry even when a stranger carried it. The study leaves individual recognition and a behavioral benefit unresolved. [Held-out report](docs/benchmarks/first-contact/familiarity-held-out.md) · [First-contact protocol](docs/FIRST_CONTACT.md).

</details>

### Emergent Time: finite-clock discrimination

Two specified noise mechanisms can yield identical conditional system states while remaining distinguishable by a trusted joint clock-system measurement. For the balanced preparation, the ideal positive-outcome probabilities are 0.853553 and 0.5. Classifying as classical reporting noise when at least 13 of 18 independent measurements are positive gives exact false-positive and false-negative probabilities of 4.8126% and 3.7766%, respectively.

The simulation notebook explores illustrative visibility, damping, phase, depolarization and readout errors. The hardware protocol separates calibration from blinded validation and retains all outcomes without postselection. These are model predictions and synthetic results, not hardware measurements or evidence that time itself is emergent. The archived manuscript is unchanged.

[Finite-clock readout revision](docs/EMERGENT_TIME_CLOCK_READOUT.md) · [Simulation notebook](docs/finite_clock_discrimination.ipynb) · [Prospective hardware protocol](docs/finite_clock_hardware_protocol.md)

[Power-aware design notebook and offline Qiskit package](docs/research/finite-clock/README.md). Hardware remains untested.

<a id="05-the-brain-boundary"></a>

## 05. What the evidence covers

A source citation supports a claim about the airfield. A replay establishes what happened under a simulation’s rules. Matching a published biological response tests one prediction of a particular model. Each requires different evidence. [Uncertainty model](docs/UNCERTAINTY_MODEL.md) · [Evaluation methods](docs/EVALUATION_PHILOSOPHY.md).

The FlyWire FAFB v783 dataset used here contains **139,255 neurons** and **54,492,922 synapses**. A separate BANC v888 model includes brain and nerve cord circuits. These models run on research subjects. Eva and ECHO use their own controllers. In a separate experiment, researchers use weather and other observations from the public viewers to estimate a few sensory inputs for a fresh neural model. Its output describes that model’s response. Whether a simulated fly has subjective experience remains an open question. [Connectome methods](docs/ECHO_CONNECTOME.md) · [Neural shadow protocol and limits](docs/ORIGINALS_LIVE_NEURAL_SHADOW.md).

<a id="06-the-engineering-arrangement"></a>

## 06. Inside the repository

| Part                                 | Code and methods                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Airfield, evidence, and the 3D scene | [Layout and sources](src/lib/) · [Scene renderer](src/components/scene/) · [Spatial queries and exports](docs/SPATIAL_ANALYSIS.md)                                         |
| Bethesda                             | [City implementation and geographic data](src/bethesda/) · [City model and provenance](docs/BETHESDA_ANOMALY.md)                                                           |
| R.A.I.N. Lab                         | [Runtime and experiment registry](src/rain/) · [Research programs](docs/RAIN_RESEARCH_PROGRAM.md) · [Cross-lab experiments](experiments/crosslab/)                         |
| Noeterra                             | [Rust engine and local workbench](noeterra/) · [Browser interface](src/noeterra/)                                                                                          |
| Blacksite                            | [Game runtime](src/game/) · [Evaluation and replay records](src/game/eval/)                                                                                                |
| Eva, ECHO, and research organisms    | [Eva’s garden service](deploy/garden/service/) · [ECHO’s runtime](src/bethesda/life/) · [First-contact commons](src/bethesda/firstContact/) · [Neural models](fly-neural/) |

[System architecture](docs/SYSTEM_ARCHITECTURE.md) · [Runtime diagram](docs/media/readme/engineering-arrangement-systems.webp) · [Evidence workflow diagram](docs/media/readme/engineering-arrangement-evidence.webp) · [Documentation index](docs/README.md)

## 07. Reproduce the work

Use **Node.js 22.18+** and **Bun 1.3+**, selecting the exact release pinned in `package.json`. The base app runs without an account, API keys or a model server.

```sh
git clone https://github.com/topherchris420/lop-nur-twin.git
cd lop-nur-twin
bun install --frozen-lockfile
bun run dev
```

Open [localhost:5173](http://localhost:5173). `bun.lock` is the sole current JavaScript lockfile; the [toolchain boundaries](docs/TOOLCHAIN.md) document the retained Node script runtime and separate historical-release installs. For local Noeterra play, [build the Rust/WebAssembly engine](docs/GETTING_STARTED.md#build-noeterras-civilization-engine) before starting the server.

| To check                                                                | Run from the repository root                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ECHO’s exit figure against the recorded positions                       | `node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check`                       |
| Published numbers against their source records                          | `bun run claims:check`                                                              |
| Both archived Bethesda experiments and their journal                    | `bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation` |
| The app’s formatting, lint, tests, evidence checks and production build | `bun run check` (requires Bun)                                                      |
| Recorded model revisions                                                | `bun run model:verify` (requires full Git history)                                  |
| The Noeterra engine tests                                               | `bun run noeterra:test` (requires Rust)                                             |

[Full setup](docs/GETTING_STARTED.md) · [Validation guide](docs/VALIDATION.md) · [Contributing](CONTRIBUTING.md) · [Recreate the screenshots](docs/media/readme/GALLERY.md#retaking-the-screenshots)

<a id="08-the-laboratory-procedure"></a>

## 08. Follow a research decision

In a CIRCLE experiment, the system detected enough beats to meet its coverage threshold and still produced inaccurate estimates when the detections arrived late. The R.A.I.N. journal tracks the proposed correction, its supporting evidence and its pending scientific review. James, Jasmine, Elena and Luca each have a role in that process. [Open the evidence journal](https://lop-nur-twin.vercel.app/research-memory/) · [Read the study](docs/RAIN_INSTITUTIONAL_MEMORY.md) · [James desktop interface](docs/interop/agent-interop-v1/README.md).

<a id="09-the-rest-of-the-laboratory"></a>

## 09. Recordings and film

- [Orbit the airfield](docs/media/readme/lop-nur-orbit.gif) as the light changes, or [watch the evidence timeline](docs/media/readme/evidence-timeline.gif) rewind.
- Watch Noeterra’s borders change over fifty simulated years in the [Mediterranean](docs/media/readme/noeterra.gif) or the [Tarim Basin](docs/media/readme/noeterra-tarim.gif).
- [Watch ECHO walk, groom, fly, and land](docs/media/readme/live-fly.gif). The recorded observation plays at about 15× speed. [A Life Three Millimeters Long](https://lop-nur-twin.vercel.app/film/) is the illustrated short film about Eva’s garden.

## 10. License and research use

The code and documentation use the [Apache License 2.0](LICENSE). Bethesda geography, FlyBody materials, FlyWire, and BANC have their own attributions and terms. [Third-party notices](NOTICE) · [Security reporting](SECURITY.md).

Built by Christopher Woodyard at [Vers3Dynamics](https://vers3dynamics.com).
