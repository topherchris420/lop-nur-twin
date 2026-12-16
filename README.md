# Lop Nur Twin

Lop Nur Twin is an open-source laboratory for experiments in simulated worlds, built at [Vers3Dynamics](https://vers3dynamics.com).

## Quickstart (two minutes)

You need Node.js 22.18 or later and exactly **Bun 1.3.11**, the version pinned in [package.json](package.json). `bun run toolchain:check` fails on any other Bun, newer ones included, and tells you how to install the right one.

```sh
curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.11"   # or: npm install -g bun@1.3.11
git clone https://github.com/topherchris420/lop-nur-twin.git
cd lop-nur-twin
bun run toolchain:check         # Bun 1.3.11 and Node 22.18+
bun install --frozen-lockfile   # install from the lockfile
bun run dev                     # run the app at http://localhost:5173
bun run test:fast               # fast unit tests, about 3 minutes on 4 cores
```

`bun run test:fast` leaves out the slowest test files; `bun run test:run` runs the whole suite, and CI runs the slow files nightly. [Full setup](docs/GETTING_STARTED.md) · [Reproduce the work](#07-reproduce-the-work)

We ran a [four-day experiment](https://lop-nur-twin.vercel.app/collision-lab#study) with a digital fly in a model of Bethesda, Maryland. Then we changed the collision code and repeated the run with the same random seed. The fly ate **83 meals** in each run. In one, it spent nearly seven hours trapped inside a building.

**What must a simulated world remember?**

The meal count concealed the failure. A record of time spent inside a building revealed it, but only if we looked late enough. The twin lets you change what you measure and when you measure it, then replay the same history to see what you missed.

**[Open the twin](https://lop-nur-twin.vercel.app/)** · [Explore the worlds](#02-explore-the-worlds) · [Try the wall test](https://lop-nur-twin.vercel.app/collision-lab) · [Follow ECHO’s escape](#echos-collision-repair) · [Run locally](#07-reproduce-the-work)

**Install a copy:** Check [GitHub Releases](https://github.com/topherchris420/lop-nur-twin/releases) for packaged downloads. If none are listed, [build from source](docs/DEPLOYMENT.md#self-hosting), or try the [live site](https://lop-nur-twin.vercel.app/) with a short guide on your first visit. [Changelog](CHANGELOG.md)

**[Watch _The World Kept the Record_](https://lop-nur-twin.vercel.app/film/tour/)** · 2 min 13 sec · [Download the MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/docs/media/Lop-Nur-Twin-Film.mp4)

<picture>
  <source media="(max-width: 600px)" srcset="docs/media/readme/gallery/worlds-mobile.webp">
  <img src="docs/media/readme/gallery/worlds.webp" alt="Three views from the app: the color-coded airfield, a tree-lined Bethesda street and Noeterra’s political map." width="1440">
</picture>

_The evidence lens at Lop Nur, a street in Bethesda and the opening position of Noeterra’s Tarim Basin scenario. [Full-size application captures](docs/media/readme/GALLERY.md)._

<a id="from-landscapes-to-living-systems"></a>
<a id="explore-influence-discover"></a>
<a id="01-the-question"></a>

## 01. Lop Nur and the evidence behind it

We started with a related problem at a desert airfield in Xinjiang. How much of a reconstruction could an observer have justified on a given date?

Consider the building we call [Crew accommodation A](https://lop-nur-twin.vercel.app/analysis?structure=crew-block-a). Public reporting describes new utility buildings. We inferred this block’s footprint and proposed that it might be a dormitory. The model marks that assignment **interpreted**.

[Open the evidence lens](https://lop-nur-twin.vercel.app/?lens=1) and move the timeline back. When a building fades to an outline, the available sources no longer establish its presence at that date. It may already have stood there.

| Classification | What supports it                                                       |
| -------------- | ---------------------------------------------------------------------- |
| Observed       | The feature is visible in cited imagery.                               |
| Reported       | A publication describes the feature.                                   |
| Interpreted    | The model assigns a use, size or identity that the sources leave open. |
| Illustrative   | The model supplies scenery or motion to complete the scene.            |

The reconstruction covers 6.8 km × 6.8 km of procedural terrain. Press **V** to hide or restore the panels while keeping the evidence key in view. [Analysis](https://lop-nur-twin.vercel.app/analysis) traces a claim to its sources and uncertainty. [Compare](https://lop-nur-twin.vercel.app/compare) shows how the claim changed between releases. Both work without WebGL.

[Site model](docs/SITE_MODEL.md) · [Source register](docs/DATA_PROVENANCE.md) · [How uncertainty is represented](docs/UNCERTAINTY_MODEL.md)

<a id="02-the-operating-systems"></a>

## 02. Explore the worlds

Choose **Worlds** in the twin’s toolbar or start with the [field guide](https://lop-nur-twin.vercel.app/guide).

<a id="bethesda"></a>

**Bethesda.** Walk from Bethesda Lane toward the Metro. Switch to **Survey** and follow a bus from above. OpenStreetMap and Montgomery Planning supply the geography. The simulator supplies the people, traffic and disruptions. A seed and a command log let you [replay the same city](docs/BETHESDA_ANOMALY.md#replay-and-verification). [Map credits](docs/BETHESDA_ANOMALY.md)

<a id="rain-lab"></a>

**R.A.I.N. Lab.** Enter the [lab in Bethesda](docs/RAIN_LAB_BETHESDA.md) or open the [research observatory](https://lop-nur-twin.vercel.app/research-intelligence/). Pick a question, read the criterion the investigators set in advance, then compare the result with the critic’s response. [Lab showcase](https://rainlabteam.vercel.app/)

[Meet the R.A.I.N. Lab](https://lop-nur-twin.vercel.app/film/RAIN-Lab-Short.mp4) · 22-second short. Five manga-style portraits stare down the camera in a playful lab introduction, not a research demonstration. Music: “Megalomaniac” by KMFDM (used with permission).

<a id="noeterra"></a>

**Noeterra.** [Govern Loulan in 77 BC](https://lop-nur-twin.vercel.app/noeterra?scenario=tarim-77bc&play=loulan&seed=1). Offer a treaty, advance a season and see how the other rulers respond. **Verify replay** checks each season of a saved history against the [engine’s rules](docs/NOETERRA.md#reproducibility). You can also [observe the Mediterranean](https://lop-nur-twin.vercel.app/noeterra?scenario=mediterranean-264bc&play=observe&seed=1) without governing.

<a id="blacksite"></a>

**Blacksite.** [Play a fictional match](https://lop-nur-twin.vercel.app/play) on the airfield or [inspect a recorded episode](https://lop-nur-twin.vercel.app/evaluation). The viewer lets you examine a scripted or model-controlled player’s decision alongside the information available at the time. [Day and night captures](#blacksite-by-day-and-night)

<a id="eva-and-echo"></a>

**Eva and ECHO.** [Visit Eva’s garden](https://bethesda-garden-viewer.ciao-chris.chatgpt.site/) or [observe ECHO in Bethesda](https://lop-nur-twin.vercel.app/live). These digital flies live in separate simulations. Both continue while the browser is closed.

**[Read & Respond](https://lop-nur-twin.vercel.app/read-respond).** Read a trace of activity from a toy fly before it moves. Predict whether it will escape. Fork the same checkpoint, apply a virtual pulse to one branch and compare the two outcomes. You can inspect the held-out cases or verify an exported pair in the browser. [Synthetic model and limits](docs/READ_AND_RESPOND.md)

<details>
<summary>Use the resolver and coordinate shortcuts</summary>

1. Open the [3D twin](https://lop-nur-twin.vercel.app/), press the **backtick** key and enter `resolve bethesda`. You can also enter `38.9847,-77.0947` in the **Site Index** and select the result.
2. Inside Bethesda, open **~ telemetry** and enter `resolve r.a.i.n.` to visit the lab.
3. Use the browser’s **Back** button to return first to Bethesda, then to Lop Nur.

</details>

<details>
<summary>A field note from Eva’s garden</summary>

[![Eva resting on the warm windowsill, with the garden observer showing her activity.](docs/media/readme/gallery/garden.jpg)](docs/media/readme/gallery/garden.jpg)

On the evening of 18 November 2026 the garden viewer recorded Eva asleep on the warm windowsill. A later phone capture showed her grooming there. To find Chrisw reading nearby, open **Observation**, expand **A bookmark by the cedar fence** and choose **Look at the book**. [Phone capture](docs/media/readme/gallery/garden-mobile.jpg) · [How the garden observer works](docs/LIVE_GARDEN.md).

</details>

[Keyboard and navigation controls](docs/CONTROLS.md#worlds-navigation)

<a id="03-a-machine-must-be-able-to-verify-the-history"></a>

## 03. What can be replayed

### ECHO’s collision repair

On 1 November 2026, ECHO crossed a wall in simulated Bethesda. For almost three days the fly kept moving inside the building. We traced the failure to a disagreement between two calculations. At the edge of a wall, one could put the fly just outside while the other put the wall a fraction behind it. The next step carried the fly inside.

We left ECHO in place and changed the rule for motion. A step into a solid must stop. A body already inside must be free to leave.

We tested the change on separately seeded research flies. In a 12-seed comparison, **9 of 12** subjects were trapped under the old physics and **0 of 12** under `digital-fly/9`. On 4 November we resumed ECHO from its own checkpoint, with its position and controller intact. It flew out 36 simulated minutes later. [Paired trials](docs/benchmarks/echo-collision/2026-11-03/README.md) · [Incident record](docs/ECHO_COLLISION.md)

**[Watch ECHO’s escape in the field guide](https://lop-nur-twin.vercel.app/film/Lop-Nur-Twin-Field-Guide.mp4)** · [Download MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/public/film/Lop-Nur-Twin-Field-Guide.mp4)

[![The day ECHO got out. Watch the recorded journey from the building to ECHO’s first meal after the escape.](docs/media/echo-collision/field-guide.jpg)](https://lop-nur-twin.vercel.app/film/Lop-Nur-Twin-Field-Guide.mp4)

[**Replay the crossing**](https://lop-nur-twin.vercel.app/guide?tick=7664060). Step back one sample, then play forward. The journal breaks off before the first meal. The map leaves that stretch blank. Use **Copy moment** to link to a tick or **Save CSV** to take the readings with you. [Archive method](docs/FIELD_GUIDE.md)

[![Two plan views plot ECHO’s sampled positions, first as it crossed the building boundary and later as it reached food.](docs/media/echo-collision/exit.svg)](docs/ECHO_COLLISION.md#how-it-got-out)

_ECHO leaves the building and later reaches food. Each line joins sampled positions. The exact path between samples is unknown. [Rebuild the figure](#07-reproduce-the-work)._

### The observation that missed the failure

Return to [**Paired trials** in the wall test](https://lop-nur-twin.vercel.app/collision-lab#study). Find seed `308`, the pair from the opening example. The lab searched for the fewest readings that would distinguish every pair with a recorded difference.

- **With all seeds** selects hours 87–90. The fly under the old physics spent **2,744 seconds** inside a solid. Its counterpart stayed outside.
- **Without 308** selects hours 78–81. Both flies were still outside. The reading shows no difference.

With the full record in hand, a single reading separated all nine pairs that differed. When we chose the reading without seeing the pair under test, we caught eight of the nine. The late arrival at the wall accounted for the miss. [Observation audit](docs/rea-research/sri-future-concepts/README.md) · [Original run](docs/benchmarks/echo-collision/2026-11-03/flies/control-308.jsonl) · [Repaired run](docs/benchmarks/echo-collision/2026-11-03/flies/repaired-308.jsonl)

### Continuity of the individual

ECHO’s persistent run began on 26 October 2026. Each checkpoint names its parent and engine version. A replay from checkpoint `#2,566` to `#2,927` reproduced **361 of 361** seals. That check covers the recorded interval. It cannot fill a gap in the observations.

[Replay audit](docs/ECHO_COLLISION.md) · [Public ledger](https://github.com/topherchris420/lop-nur-twin/tree/live-fly-ledger) · [Verification procedure](docs/ECHO_STEWARDSHIP.md#how-anyone-can-check-it-is-still-itself)

<a id="04-the-test-results-including-the-ones-that-did-not-work"></a>

## 04. Research results and their records

The [claims register](docs/RESEARCH_CLAIMS.md) pairs each finding with the evidence for it and the limits of the test. The test suite recomputes **317 of the 349 quantities** in the register from committed records. A match tells us the document agrees with its source. The experimental design determines what we can conclude.

| Experiment                                                                                       | Intervention and result                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Diplomatic memory](docs/benchmarks/noeterra-civilization/CV-11b7adb76f31fa3d4307bd0b/report.md) | We withheld each ruler’s memory of past treatment in Noeterra’s Mediterranean scenario. The simulated rulers declared fewer wars in every matched pair.                                                                                                                                                                                       |
| [Street observation](docs/benchmarks/rain-discovery-validation/README.md)                        | A scripted study introduced a minor fire at Bethesda Row. In both simulated crowds, more pedestrians stopped to watch or record it. The studies used different seeds, so the difference between crowds remains unexplained.                                                                                                                   |
| [Scientific criticism](docs/benchmarks/rain-collaboration/README.md)                             | On an oscillator benchmark, a single self-checking policy and a team of rule-based agents both avoided the errors made by a fixed procedure. The team used more computation for the same accuracy.                                                                                                                                            |
| [Pulse estimation under motion](experiments/crosslab/replication/README.md)                      | Two alternative rules for accepting estimates passed the initial test on synthetic pulses. When we [tested the components separately](experiments/crosslab/component-ablation/README.md), the combined CIRCLE and TRIAD system accepted fewer than 25% of the scheduled windows in every condition with a pulse. It failed the coverage test. |

[Coverage by claim](docs/claims/README.md) · [Unresolved evidence](docs/claims/verification.md) · [Literature review and paper corrections](docs/RAIN_LITERATURE_REVIEW.md)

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

On the [metrology bench](https://lop-nur-twin.vercel.app/metrology), we revisited the question of whether plasticity compensates for weak legs. We reproduced the original study, then asked it again on 40 new research subjects in nine conditions: inconclusive. Under severe leg impairment, performance declined slightly even after correction for multiple comparisons. [Bench screenshot](docs/media/readme/metrology.png) · [Activation record](docs/EVA_ECHO_ACTIVATION.md) · [Study methods](docs/ECHO_INTELLIGENCE_METROLOGY.md)

### First-contact research

Give a stranger the chemical signature of a familiar fly. Does the response follow the individual or the scent? In the held-out trials, the sensory response followed the chemistry. Individual recognition and a behavioral benefit remain open questions. [Held-out report](docs/benchmarks/first-contact/familiarity-held-out.md) · [Protocol](docs/FIRST_CONTACT.md)

</details>

### Emergent Time: finite-clock discrimination

A separate two-qubit calculation asks a similar question about measurement. A clock that sometimes reports the wrong label can produce the same conditional system states as a perfectly reported clock paired with a system undergoing random phase shifts. Measuring the clock and system together can distinguish the two mechanisms.

For the balanced preparation, the ideal positive-outcome probabilities are 0.853553 for reporting noise and 0.5 for phase noise. Classify the mechanism as reporting noise if at least 13 of 18 independent measurements are positive. The exact false-positive rate is 4.8126% and the false-negative rate is 3.7766%.

The notebook explores simulated errors. The proposed hardware study separates calibration from blinded validation and keeps every outcome. Hardware performance remains untested. The calculation addresses how to distinguish noise sources and makes no claim about the origin of time. The [archived manuscript](https://doi.org/10.5281/zenodo.18295394) is unchanged.

[Derivation](docs/EMERGENT_TIME_CLOCK_READOUT.md) · [Simulation notebook](docs/finite_clock_discrimination.ipynb) · [Hardware protocol](docs/finite_clock_hardware_protocol.md) · [Power analysis and offline Qiskit package](docs/research/finite-clock/README.md)

<a id="05-the-brain-boundary"></a>

## 05. What the evidence covers

A replay can reproduce a mistake exactly. To decide whether a claim about the airfield holds, inspect the cited imagery or report. To ask whether a simulated response resembles an animal’s, specify the biological measurement and the conditions under which the comparison should hold. [Evaluation methods](docs/EVALUATION_PHILOSOPHY.md)

**Eva and ECHO use their own controllers.** The connectome experiments run on separate research subjects. The FlyWire FAFB v783 dataset used here contains **139,255 neurons** and **54,492,922 synapses**. The separate BANC v888 model includes brain and nerve cord circuits. [Connectome methods](docs/ECHO_CONNECTOME.md)

The [neural shadow experiment](docs/ORIGINALS_LIVE_NEURAL_SHADOW.md) estimates a few sensory inputs from public observations, including weather, and supplies them to a fresh neural model. Its output describes how that model responds to the estimated inputs. It gives us no direct reading of either fly’s internal state. Subjective experience remains an open question.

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

Use **Node.js 22.18+** and **Bun 1.3.11**, the release pinned in [package.json](package.json). The pin is exact: CI, the container image and the reproducible manifests all use that one release, and `bun run toolchain:check` fails on any other Bun, newer ones included. The base app runs locally without an account, API keys or a model server. Starting it leaves the hosted flies untouched.

```sh
curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.11"   # the exact pinned Bun
git clone https://github.com/topherchris420/lop-nur-twin.git
cd lop-nur-twin
bun run toolchain:check                                     # confirms Bun 1.3.11 and Node 22.18+
bun install --frozen-lockfile
bun run dev
```

Open [localhost:5173](http://localhost:5173). For local Noeterra play, [build the Rust/WebAssembly engine](docs/GETTING_STARTED.md#build-noeterras-civilization-engine) before starting the server. The [toolchain guide](docs/TOOLCHAIN.md) explains the single `bun.lock` file, scripts that use Node and the separate installs for historical releases.

| To check                                                                | Run from the repository root                                                        |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| The observation schedule and the missed collision                       | `node scripts/run-ts.mjs scripts/observation-audit.ts --collision`                  |
| ECHO’s exit figure against the recorded positions                       | `node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check`                       |
| Published numbers against their source records                          | `bun run claims:check`                                                              |
| Both archived Bethesda experiments and their journal                    | `bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation` |
| The app’s formatting, lint, tests, evidence checks and production build | `bun run check`                                                                     |
| Recorded model revisions                                                | `bun run model:verify` (requires full Git history)                                  |
| The Noeterra engine tests                                               | `bun run noeterra:test` (requires Rust)                                             |

**Host your own copy** with `docker compose up -d`. The static site needs no keys, database or outbound network access. [Self-hosting guide](docs/DEPLOYMENT.md#self-hosting)

[Full setup](docs/GETTING_STARTED.md) · [Validation guide](docs/VALIDATION.md) · [Contributing](CONTRIBUTING.md) · [Recreate the screenshots](docs/media/readme/GALLERY.md#retaking-the-screenshots)

<a id="08-the-laboratory-procedure"></a>

## 08. Follow a research decision

**How old can a measurement be before it gives the wrong answer?** In a CIRCLE experiment we kept the synthetic pulse samples and acquisition schedule fixed, then delayed delivery. The detector still counted enough beats. When the pulse accelerated, the estimate ran low. When it slowed, the estimate ran high.

A proposed correction rejected every delayed estimate. This left no accepted readings from which to estimate an error rate. The [evidence journal](https://lop-nur-twin.vercel.app/research-memory/) records that tradeoff and the pending scientific review. [Study and replication](docs/RAIN_INSTITUTIONAL_MEMORY.md)

The delayed-pulse study ran without a language model. In the separate [R.A.I.N. collaboration protocol](docs/RAIN_COLLABORATION.md), James proposes a hypothesis, Luca designs the test, Jasmine challenges its assumptions and Elena checks the evidence. [James desktop interface](docs/interop/agent-interop-v1/README.md)

<a id="09-the-rest-of-the-laboratory"></a>

## 09. Recordings and film

- [Orbit the airfield](docs/media/readme/lop-nur-orbit.gif) as the light changes, or [watch the evidence timeline](docs/media/readme/evidence-timeline.gif) rewind.
- Watch Noeterra’s borders change over fifty simulated years in the [Mediterranean](docs/media/readme/noeterra.gif) or the [Tarim Basin](docs/media/readme/noeterra-tarim.gif).
- [Watch ECHO walk, groom, fly, and land](docs/media/readme/live-fly.gif). The recorded observation plays at about 15× speed. [A Life Three Millimeters Long](https://lop-nur-twin.vercel.app/film/) is the illustrated short film about Eva’s garden.

### Blacksite by day and night

[![Blacksite match from the player’s view, with the hangars on the left and mountains across the apron.](docs/media/readme/gallery/blacksite.jpg)](docs/screenshot-blacksite.png)

_A fictional match on the reconstructed airfield, captured in the browser at Ultra quality. [Open the full-size frame](docs/screenshot-blacksite.png)._

<a href="docs/media/readme/gallery/blacksite-lobby.jpg"><img src="docs/media/readme/gallery/blacksite-lobby.jpg" width="49%" alt="Daylight match setup with the striped control tower and a windsock above the hangar."></a>
<a href="docs/media/readme/gallery/blacksite-night.jpg"><img src="docs/media/readme/gallery/blacksite-night.jpg" width="49%" alt="The same tower after dark, with the control room and hangar lights glowing beneath the stars."></a>

[Open the daylight lobby](https://lop-nur-twin.vercel.app/play?quality=3) · [Visit the airfield at night](https://lop-nur-twin.vercel.app/play?quality=3&night=1)

## 10. License and research use

The code and documentation use the [Apache License 2.0](LICENSE). Bethesda geography, FlyBody materials, FlyWire, and BANC have their own attributions and terms. [Third-party notices](NOTICE) · [Security reporting](SECURITY.md) · [Getting help](SUPPORT.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Governance and releases](GOVERNANCE.md) · [Changelog](CHANGELOG.md).

Built by Christopher Woodyard at [Vers3Dynamics](https://vers3dynamics.com).
