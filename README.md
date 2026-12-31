<h1 align="center">Lop Nur Twin</h1>

<p align="center">
  <strong>Change one rule. Run the world&nbsp;again.</strong><br>
  An open-source lab for replaying experiments in simulated worlds.
</p>

<p align="center">
  <a href="https://lop-nur-twin.vercel.app/?tour=1"><strong>Open the twin</strong></a> ·
  <a href="#02-explore-the-worlds">Worlds</a> ·
  <a href="https://lop-nur-twin.vercel.app/research-intelligence/">Research observatory</a> ·
  <a href="https://lop-nur-twin.vercel.app/film/sleeve/">What the Sleeve Heard</a> ·
  <a href="#07-run-locally">Run&nbsp;locally</a>
</p>

<p align="center">
  <a href="https://lop-nur-twin.vercel.app/film/tour/">
    <img src="film/tour/poster.webp" alt="Watch The World Kept the Record. The illustrated film poster shows a fruit fly on a sunlit windowsill." width="800">
  </a><br>
  <a href="https://lop-nur-twin.vercel.app/film/tour/"><strong>Watch the film</strong></a> · 2:13 · Captioned
</p>

**The fly ate 83 meals. Both times.**

In a four-day simulation of Bethesda, Maryland, a digital fruit fly spent nearly seven hours trapped inside a building. We fixed the collision rule and ran those four days again with the same random seed. This time, the fly stayed outside.

[Try the wall test](https://lop-nur-twin.vercel.app/collision-lab#study). In the **Compare** menu, choose **Meals**, then **Seconds inside**. Watch the row for seed `308`.

<a id="from-landscapes-to-living-systems"></a>
<a id="explore-influence-discover"></a>
<a id="01-the-question"></a>
<a id="01-lop-nur-and-the-evidence-behind-it"></a>

## 01. Rewind the airfield

Lop Nur Twin began as a reconstruction of a desert airfield in Xinjiang. Pick one building and see how far back the public record goes.

1. [Open the twin](https://lop-nur-twin.vercel.app/?tour=1). Choose **Start the guide**, then **Turn on the lens**.
2. Select **Show Crew accommodation A**. Reports describe new utility buildings. We inferred this block’s footprint and possible use as a dormitory, so the lens marks it **interpreted**.
3. On a phone, close the building record. Choose **Next**, then **Rewind**.

The building becomes an outline. That’s where the public record runs out. The building itself may already have been there.

You can also [inspect the building’s sources](https://lop-nur-twin.vercel.app/analysis?structure=crew-block-a) and [compare revisions](https://lop-nur-twin.vercel.app/compare) without WebGL.

<details>
<summary>Read the evidence key and navigate the airfield</summary>

| Map key        | What you know                                                     |
| -------------- | ----------------------------------------------------------------- |
| ◆ Observed     | The feature is visible in cited imagery.                          |
| ■ Reported     | A publication describes the feature.                              |
| ▲ Interpreted  | The model assigns a use, size or identity the sources leave open. |
| ○ Illustrative | The model adds scenery or motion to complete the scene.           |

The reconstruction covers 6.8 km × 6.8 km of procedural terrain. Drag to orbit and pinch to zoom on touchscreens. Press **L** for the [evidence lens](https://lop-nur-twin.vercel.app/?lens=1), **V** to hide or restore the panels and **H** for help.

[Controls](docs/CONTROLS.md) · [Site model](docs/SITE_MODEL.md) · [Source register](docs/DATA_PROVENANCE.md) · [Uncertainty](docs/UNCERTAINTY_MODEL.md)

</details>

<a id="02-the-operating-systems"></a>

## 02. Explore the worlds

<picture>
  <source media="(max-width: 600px)" srcset="docs/media/readme/gallery/worlds-mobile.webp">
  <img src="docs/media/readme/gallery/worlds.webp" alt="Three app views show the evidence lens over Lop Nur, a tree-lined street in Bethesda and Noeterra’s opening map of the Tarim Basin." width="1440">
</picture>

Choose **Worlds** in the [twin’s toolbar](https://lop-nur-twin.vercel.app/). [View full-size captures](docs/media/readme/GALLERY.md)

<a id="bethesda"></a>

**Start a parade in Bethesda.** Follow the city’s **Guide** until you reach **Open scenario telemetry**. Select **Inject event** and watch traffic respond on Wisconsin Avenue. [Save the simulation](docs/BETHESDA_ANOMALY.md#replay-and-verification) with **Export replay**.

<a id="noeterra"></a>

**Offer a treaty in Noeterra.** [Govern Loulan in 77 BC](https://lop-nur-twin.vercel.app/noeterra?scenario=tarim-77bc&play=loulan&seed=1) and advance a season to see who accepts. **Verify replay** checks this alternate history against the [game’s rules](docs/NOETERRA.md#reproducibility). You can also [observe the Mediterranean](https://lop-nur-twin.vercel.app/noeterra?scenario=mediterranean-264bc&play=observe&seed=1).

<a id="eva-and-echo"></a>

**Come back tomorrow.** [Eva in her garden](https://bethesda-garden-viewer.ciao-chris.chatgpt.site/) and [ECHO in Bethesda](https://lop-nur-twin.vercel.app/live) are digital flies in separate simulations. Both keep going after you close the tab.

**Predict an escape.** [Read & Respond](https://lop-nur-twin.vercel.app/read-respond) shows you a [toy fly’s activity](docs/READ_AND_RESPOND.md) before it moves. Predict what happens, then replay the same moment with and without a virtual pulse.

<a id="rain-lab"></a>

**Review an experiment.** Choose **R.A.I.N. Lab** or open the [research observatory](https://lop-nur-twin.vercel.app/research-intelligence/). Read the criteria the investigators set in advance. Would you accept the result? Compare your verdict with the critic’s.

**Art that carries a rule.** Elena (Christopher Woodyard’s ChatGPT assistant) contributed [The Fourth Gesture and The Memory Register](docs/media/rain-lab-creative/README.md), two works created in collaboration with Christopher. Open **R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Gallery** to conceal a mark and recover its two bits from three others. Both works were created outside live sessions and carry no scientific standing.

**Redesign a parking lot.** [R.A.I.N. Urban Studio](#rain-urban-studio) puts four proposals on the same Washington, DC block.

<a id="blacksite"></a>

**See what the player knew.** [Watch Tower Yard](#tower-yard) from the player’s chest camera, [play Blacksite](https://lop-nur-twin.vercel.app/play) on the reconstructed airfield, or [review a recorded decision](https://lop-nur-twin.vercel.app/evaluation) alongside the information available to the player. [Day and night views](#blacksite-by-day-and-night)

<details>
<summary>Find the hidden entrance to Bethesda and meet the lab</summary>

[Bethesda’s geography](docs/BETHESDA_ANOMALY.md#real-geography-and-licensing) comes from OpenStreetMap and Montgomery Planning. The simulation supplies the people and events.

1. In the twin, press the **backtick** key and enter `resolve bethesda`. You can also enter `38.9847,-77.0947` in the **Site Index** and select the result.
2. Inside Bethesda, open `~ telemetry` and enter `resolve r.a.i.n.` to visit the lab.
3. Use the browser’s **Back** button to return to Bethesda, then to Lop Nur.

[Meet the R.A.I.N. Lab](https://lop-nur-twin.vercel.app/film/RAIN-Lab-Short.mp4) · 22-second short. This illustrated introduction features “Megalomaniac” by KMFDM, used with permission. [Lab guide](docs/RAIN_LAB_BETHESDA.md) · [Lab showcase](https://rainlabteam.vercel.app/) · [Worlds navigation](docs/CONTROLS.md#worlds-navigation)

</details>

<details>
<summary>A field note from Eva’s garden</summary>

[![Eva resting on the warm windowsill, with the garden observer showing her activity.](docs/media/readme/gallery/garden.jpg)](docs/media/readme/gallery/garden.jpg)

On the evening of 18 November 2026 the observer recorded Eva asleep on the warm windowsill. A [later phone capture](docs/media/readme/gallery/garden-mobile.jpg) shows her grooming there. To find Chrisw reading nearby, open **Observation**, expand **A bookmark by the cedar fence** and choose **Look at the book**. [How the observer works](docs/LIVE_GARDEN.md)

</details>

### R.A.I.N. Lab

**A laboratory for questions that do not belong to one discipline.**

Inspired by the research cultures of Bell Labs and Xerox PARC, R.A.I.N.
(Recursive Architecture of Intelligent Nexus) is Vers3Dynamics’ experimental
digital research laboratory, housed within the world of Lop Nur Twin.

A question in mathematics might become a musical composition. A painting might
reveal an assumption in an experiment. An unsuccessful measurement might become
the beginning of an entirely different investigation.

James, Jasmine, Luca and Elena bring complementary research perspectives to a
shared record of discoveries, disagreements and failures. Visitors can open the
research commons, inspect recorded evidence and follow model-free
demonstrations. Separately authorized model-driven sessions extend that
process within explicit research bounds. Ideas can be proposed; evidence
determines what holds, and people retain authority over experiments.

[**Visit the lab showcase**](https://rainlabteam.vercel.app/) ·
[Try the Commons Observatory](docs/RAIN_OBSERVATORY.md#try-one-visit) ·
[Research program](docs/RAIN_RESEARCH_PROGRAM.md) ·
[The creative archive](docs/media/rain-lab-creative/README.md)

### Center for Experimental Research

**When does a conversation change a right answer into a wrong one?**

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Research Center**.
In Project Emergence, James, Jasmine, Luca and Elena each give a first answer.
The team records its decision before a separate custodian reveals the key.
The comparison keeps every correction, regression and missing answer visible.

Project Palimpsest compares recorded plate patterns with a simulation.
Project Resonance checks supplied DRR forecasts against a simple trend.
The [Center guide](docs/RAIN_RESEARCH_CENTER.md) explains how to keep a private
research history, build a signal detector and trace a disagreement between
two recordings. Every experiment requires separate human approval.

### R.A.I.N. Research Observatory

**Can an error estimate stand if a step it relies on fails?**

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Board → Review open questions**.
Choose **Error percentages** and ask Jasmine which records would explain the
published figures. Compare her question with James’s, Luca’s and Elena’s, then
inspect the passages behind each one. The [question desk](docs/RAIN_RESEARCH_GRAPH.md#open-questions)
uses offline rules. You decide what enters a notebook draft. Experiments
require separate human approval.

### R.A.I.N. Research Exchange

**If the picture stays the same, what happens to the music?**

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Exchange**.
Compare the note record in a Vanta print with the words behind a DNA Music
score. Inspect the original passages, challenge a reading or bring your own
question to another project. [Share an open question](docs/RAIN_EXCHANGE.md)
with a reader offline. Experiments require separate human authorization.

### R.A.I.N. Observatory

**Would you change the lab’s method after seeing a drawing?**

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Observatory**.
Let James invite a collaborator, follow the measurement into the Gallery and
hear the objection before the group tests a second system. Approve a change,
reverse it or leave a counterexample for the next group to revisit.

The [Observatory guide](docs/RAIN_OBSERVATORY.md) explains
the scripted roles, the calculations and the separate fixed versus flexible
team comparison.

### R.A.I.N. Urban Studio

**If the entrance moved, would the rain garden still catch the water?**

1. [Open the twin](https://lop-nur-twin.vercel.app/) and choose **Worlds** → **R.A.I.N. Lab** → **Research Panel** → **R.A.I.N. Open Studio** → **Urban Studio**.
2. The [Half Street SW](https://phaseroot.vercel.app/city/half-street) lot is ready to use. Choose **Start design round**. Move the assumed entrance from **North** to **East**, then select **Exhibit all four**.

James puts a rain garden across from the entrance. Jasmine tries permeable paving where cars enter. Luca splits the garden between two edges. Elena proposes testing the paving and garden separately. Select a name to read another researcher’s objection.

**Try another lot.** In [Mannahatta × OpenCities](https://phaseroot.vercel.app/city), choose a lot, expand **Take this lot to R.A.I.N. Urban Studio** and select **Download study (.json)**. Before starting a round, use **Load a Mannahatta JSON file** in Urban Studio. The file includes precise coordinates and opens locally in your tab.

The four sketches are scripted design ideas. Mannahatta estimates runoff for paving and gardens separately. Don’t add those estimates or use them to predict how a sketch will perform. Check where water flows on site.

[William Zhu](https://github.com/william-wei-zhu) and the [OpenCities contributors](https://github.com/william-wei-zhu/opencities) built the 3D neighborhood viewer in Mannahatta. Lot outline © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/) · [OpenCities data credits](https://github.com/william-wei-zhu/opencities/blob/main/DATA-LICENSE.md) · [Studio guide](docs/RAIN_OPEN_STUDIO.md#urban-studio)

<a id="03-a-machine-must-be-able-to-verify-the-history"></a>
<a id="03-what-can-be-replayed"></a>
<a id="the-observation-that-missed-the-failure"></a>

## 03. What the meal count missed

For seed `308`, the meal counts matched in **every three-hour interval**. On the last day, only the fly in the original simulation got trapped.

[![Final simulated day. The flies ate the same number of meals in every interval. Only the original fly spent time inside a building, during the final three intervals.](docs/media/echo-collision/seed-308.svg)](https://lop-nur-twin.vercel.app/collision-lab#study)

How few readings would it take to spot every pair that differed? Try both settings in [Paired trials](https://lop-nur-twin.vercel.app/collision-lab#study).

- **Without 308** selects hours 78–81. Both flies were still outside.
- **With all seeds** selects hours 87–90. The fly under the old physics spent **2,744 seconds** inside a solid. Its counterpart stayed outside.

With the full record, one reading caught all nine pairs that differed. When the lab chose the time without seeing the pair under test, it caught eight. The late collision was the one it missed.

[Observation audit](docs/rea-research/sri-future-concepts/README.md#choosing-a-measurement-schedule) · [Original run](docs/benchmarks/echo-collision/2026-11-03/flies/control-308.jsonl) · [Repaired run](docs/benchmarks/echo-collision/2026-11-03/flies/repaired-308.jsonl)

### Do digital flies obey virtual walls?

[![Lop Nur Twin listening edition, with the illustrated wall test and in-game views](public/film/lop-nur-twin-listening-edition.webp)](https://lop-nur-twin.vercel.app/film/lop-nur-twin-listening-edition.mp4)

[Watch the listening edition](https://lop-nur-twin.vercel.app/film/lop-nur-twin-listening-edition.mp4) · 5:36 · [Open the MP4 from GitHub](https://raw.githubusercontent.com/topherchris420/lop-nur-twin/994990a2aae67ccd6ebb53995dd886a1a0ecfd54/public/film/lop-nur-twin-listening-edition.mp4)

The conversation follows the wall test alongside in-game views and research notes. The doorway illustration is not replay footage. The matching meal counts came from a research run and its replay, not from comparing Eva and ECHO.

### ECHO’s collision repair

A different fly inspired the wall test. On 1 November 2026, two calculations disagreed about which side of a wall ECHO was on. One step took it inside a building in simulated Bethesda. It spent nearly three days there.

**We changed the collision rule and left ECHO where it was.** The new rule blocks a step into a solid object and lets a fly already inside get out.

We tested the fix on separate research flies. In a 12-seed comparison, **9 of 12** subjects were trapped under the old physics and **0 of 12** under `digital-fly/9`. On 4 November we resumed ECHO from its own checkpoint with its position and controller intact. It flew out 36 simulated minutes later.

[**Replay the crossing**](https://lop-nur-twin.vercel.app/guide?tick=7664060) · [Watch the field guide](https://lop-nur-twin.vercel.app/film/Lop-Nur-Twin-Field-Guide.mp4) · [Read the incident record](docs/ECHO_COLLISION.md)

<details>
<summary>Follow ECHO to its first meal and check the replay</summary>

[![The field guide marks ECHO’s exit and its first recorded meal after leaving the building.](docs/media/echo-collision/field-guide.jpg)](https://lop-nur-twin.vercel.app/guide)

Select **The crossing**, step back one sample, then play forward. The journal breaks off before the first meal, so the map leaves a gap. **Copy moment** links to a simulation tick. **Save CSV** exports the readings.

[![Plan views of ECHO crossing the wall and reaching food. Lines connect sampled positions. The exact path between them is unknown.](docs/media/echo-collision/exit.svg)](docs/ECHO_COLLISION.md#how-it-got-out)

[Archive method](docs/FIELD_GUIDE.md) · [Check the exit map](#check-the-results) · [Paired trials](docs/benchmarks/echo-collision/2026-11-03/README.md) · [Download the field guide](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/public/film/Lop-Nur-Twin-Field-Guide.mp4)

<a id="continuity-of-the-individual"></a>

**How do we know it’s the same fly?** ECHO’s run began on 26 October 2026. Each checkpoint records its parent and engine version. Four consecutive replays from checkpoint `#2,566` to `#2,927` reproduced **361 of 361** seals. That audit starts after the escape and covers only the recorded interval.

[Replay audit](docs/ECHO_COLLISION.md#the-first-replay-with-seals-required) · [Public ledger](https://github.com/topherchris420/lop-nur-twin/blob/live-fly-ledger/replays.jsonl#L6-L9) · [Verification procedure](docs/ECHO_STEWARDSHIP.md#how-anyone-can-check-it-is-still-itself)

</details>

<a id="04-the-test-results-including-the-ones-that-did-not-work"></a>
<a id="04-research-results-and-their-records"></a>

## 04. Inside the experiments

**What if rulers forgot how their neighbors treated them?** In Noeterra’s Mediterranean scenario, the simulated rulers declared fewer wars in every [matched pair](docs/benchmarks/noeterra-civilization/CV-11b7adb76f31fa3d4307bd0b/report.md) when we withheld that memory.

The test suite recomputes **317 of the 349 quantities** in the [claims register](docs/RESEARCH_CLAIMS.md). A match tells you the text agrees with the record. The experiment’s design determines what you can conclude.

[Coverage by claim](docs/claims/README.md) · [Unresolved evidence](docs/claims/verification.md) · [Literature review and corrections](docs/RAIN_LITERATURE_REVIEW.md)

<details>
<summary>Street observation, scientific criticism and pulse estimation</summary>

- [Street observation](docs/benchmarks/rain-discovery-validation/README.md). In two scripted Bethesda studies, more pedestrians stopped to watch or record a minor fire at Bethesda Row. The studies used different seeds, so the difference between crowds remains unexplained.
- [Scientific criticism](docs/benchmarks/rain-collaboration/README.md). On an oscillator benchmark, a single self-checking policy and a team of rule-based agents both avoided the errors of a fixed procedure. The team used more computation for the same accuracy.
- [Pulse estimation under motion](experiments/crosslab/replication/README.md). Two rules for accepting estimates passed the initial synthetic pulse test. When we [tested the components separately](experiments/crosslab/component-ablation/README.md), the combined CIRCLE and TRIAD system accepted fewer than 25% of the scheduled windows in every condition with a pulse. It failed the coverage test.

</details>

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
| Contact-chemistry familiarity, commons study          | Supports sensory memory. Behavioral effect unresolved.                                  | [Held-out study](docs/benchmarks/first-contact/familiarity-held-out.md)                          |
| Embodied plasticity under weak legs, metrology bench  | Inconclusive on 40 held-out subjects; small corrected regression under severe weak legs | [Held-out report](docs/benchmarks/echo-metrology/plasticity-locomotor-v1/heldout/README.md)      |

On the [metrology bench](https://lop-nur-twin.vercel.app/metrology), we revisited the question of whether plasticity compensates for weak legs. We reproduced the original study, then asked it again on 40 new research subjects in nine conditions: inconclusive. Under severe leg impairment, performance declined slightly even after correction for multiple comparisons. [Bench screenshot](docs/media/readme/metrology.png) · [Activation record](docs/EVA_ECHO_ACTIVATION.md) · [Study methods](docs/ECHO_INTELLIGENCE_METROLOGY.md)

### First-contact research

Give a stranger the chemical signature of a familiar fly. Does the response follow the individual or the scent? In the held-out trials, the sensory response followed the chemistry. Individual recognition and a behavioral benefit remain open questions. [Held-out report](docs/benchmarks/first-contact/familiarity-held-out.md) · [Protocol](docs/FIRST_CONTACT.md)

</details>

<a id="emergent-time-finite-clock-discrimination"></a>

<details>
<summary>Emergent Time and the finite-clock experiment</summary>

A separate two-qubit calculation asks a similar question about measurement. A clock that sometimes reports the wrong label can produce the same conditional system states as a perfectly reported clock paired with a system undergoing random phase shifts. Measuring the clock and system together can distinguish the two mechanisms.

For the balanced preparation, the ideal positive-outcome probabilities are 0.853553 for reporting noise and 0.5 for phase noise. Classify the mechanism as reporting noise if at least 13 of 18 independent measurements are positive. The exact false-positive rate is 4.8126% and the false-negative rate is 3.7766%.

The notebook explores simulated errors. The proposed hardware study separates calibration from blinded validation and keeps every outcome. Hardware performance remains untested. The calculation addresses how to distinguish noise sources and makes no claim about the origin of time. The [archived manuscript](https://doi.org/10.5281/zenodo.18295394) is unchanged.

[Derivation](docs/EMERGENT_TIME_CLOCK_READOUT.md) · [Simulation notebook](docs/finite_clock_discrimination.ipynb) · [Hardware protocol](docs/finite_clock_hardware_protocol.md) · [Power analysis and offline Qiskit package](docs/research/finite-clock/README.md)

</details>

<a id="05-the-brain-boundary"></a>

## 05. What the evidence covers

**Can your agent tell when to abstain?** [Run the offline evidence challenge](docs/EVIDENCE_CHALLENGE.md). Give it the same claim with a matching record, with the record removed, or before the record was public. Score a local answer file and trace each unsupported answer to its case.

**A replay can reproduce a mistake exactly.** To check a claim about the airfield, follow it back to the imagery or report. To compare a digital fly with an animal, specify which behavior you’re measuring and under what conditions. [How we evaluate a claim](docs/EVALUATION_PHILOSOPHY.md)

<details>
<summary>Do the brain models tell us what Eva and ECHO experience?</summary>

Eva and ECHO use their own controllers. The [connectome studies](docs/ECHO_CONNECTOME.md) use separate research subjects. The FlyWire FAFB v783 dataset used here contains **139,255 neurons** and **54,492,922 synapses**. The separate BANC v888 model includes brain and nerve cord circuits.

The [neural shadow experiment](docs/ORIGINALS_LIVE_NEURAL_SHADOW.md) gives a fresh neural model sensory inputs estimated from public observations such as weather. Its output tells us how that model responds. We have no direct reading of either fly’s internal state. Subjective experience remains an open question.

</details>

<a id="06-the-engineering-arrangement"></a>

## 06. Inside the repository

[Documentation](docs/README.md) · [Architecture](docs/SYSTEM_ARCHITECTURE.md) · [Runtime diagram](docs/media/readme/engineering-arrangement-systems.webp) · [Evidence workflow](docs/media/readme/engineering-arrangement-evidence.webp)

<details>
<summary>Find the code for each world</summary>

| Part                                 | Code and methods                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Airfield, evidence, and the 3D scene | [Layout and sources](src/lib/) · [Scene renderer](src/components/scene/) · [Spatial queries and exports](docs/SPATIAL_ANALYSIS.md)                                         |
| Bethesda                             | [City implementation and geographic data](src/bethesda/) · [City model and provenance](docs/BETHESDA_ANOMALY.md)                                                           |
| R.A.I.N. Lab                         | [Runtime and experiment registry](src/rain/) · [Research programs](docs/RAIN_RESEARCH_PROGRAM.md) · [Cross-lab experiments](experiments/crosslab/)                         |
| Noeterra                             | [Rust engine and local workbench](noeterra/) · [Browser interface](src/noeterra/)                                                                                          |
| Blacksite                            | [Game runtime](src/game/) · [Evaluation and replay records](src/game/eval/)                                                                                                |
| Eva, ECHO, and research organisms    | [Eva’s garden service](deploy/garden/service/) · [ECHO’s runtime](src/bethesda/life/) · [First-contact commons](src/bethesda/firstContact/) · [Neural models](fly-neural/) |

</details>

<a id="quickstart-two-minutes"></a>
<a id="07-reproduce-the-work"></a>
<a id="run-locally"></a>

## 07. Run locally

Use **Node.js 22.18+** and exactly **Bun 1.3.11**. Install it with `npm install -g bun@1.3.11` if needed. The version check rejects any other Bun release, including newer ones. [Why this version?](docs/TOOLCHAIN.md)

```sh
git clone https://github.com/topherchris420/lop-nur-twin.git
cd lop-nur-twin
bun run toolchain:check
bun install --frozen-lockfile
bun run dev
```

Open [localhost:5173](http://localhost:5173). The base app needs no account, API keys or model server. Running it leaves the hosted flies untouched.

**Playing Noeterra locally?** [Build its Rust/WebAssembly engine](docs/GETTING_STARTED.md#build-noeterras-civilization-engine) before starting or restarting the dev server. The base app works without it.

### Check the results

In a second terminal at the repository root, run the observation audit to see which reading missed the collision.

```sh
node scripts/run-ts.mjs scripts/observation-audit.ts --collision
```

Look for seed `308` in `plan.folds`. Its result is `no difference` because the reading came too early.

Use `bun run test:fast` for the fast unit tests or `bun run test:run` for the full suite. CI runs the slowest tests nightly.

<details>
<summary>Verify the figure, research records and build</summary>

| What to check                                          | Command                                                                             |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| ECHO’s exit map against the recorded positions         | `node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check`                       |
| Published numbers against their records                | `bun run claims:check`                                                              |
| Both archived Bethesda experiments and their journal   | `bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation` |
| Formatting, lint, tests, evidence and production build | `bun run check`                                                                     |
| Model revisions, with full Git history                 | `bun run model:verify`                                                              |
| Noeterra engine tests, with Rust                       | `bun run noeterra:test`                                                             |

[Version pin](package.json) · [Validation](docs/VALIDATION.md) · [Recreate the screenshots](docs/media/readme/GALLERY.md#retaking-the-screenshots)

[Verification workbench](docs/RAIN_VERIFICATION_WORKBENCH.md) · Record a matched engineering comparison and retain review snapshots before asking for human approval.

</details>

To [self-host from this checkout](docs/DEPLOYMENT.md#self-hosting), run `docker compose up -d --build`. See the [full setup guide](docs/GETTING_STARTED.md) for optional features or check [GitHub Releases](https://github.com/topherchris420/lop-nur-twin/releases) for packaged downloads.

<a id="08-the-laboratory-procedure"></a>

## 08. Follow a research decision

**How late can a pulse reading arrive before it misleads you?** In a CIRCLE experiment, we delayed delivery of synthetic pulse samples. The detector still counted enough beats. As the pulse sped up, the estimate ran low. As it slowed, the estimate ran high.

The proposed fix rejected every delayed estimate. That left no readings to score. Follow the pending review in the [evidence journal](https://lop-nur-twin.vercel.app/research-memory/) or [reproduce the study](docs/RAIN_INSTITUTIONAL_MEMORY.md).

<details>
<summary>How the R.A.I.N. team reviews an experiment</summary>

The delayed-pulse study ran without a language model. In the separate [collaboration protocol](docs/RAIN_COLLABORATION.md), James proposes a hypothesis, Luca designs the test, Jasmine challenges its assumptions and Elena checks the evidence. [James desktop interface](docs/interop/agent-interop-v1/README.md) · [NOCA audit desk (experimental, development builds)](docs/interop/noca-audit-v1/README.md)

</details>

<a id="09-the-rest-of-the-laboratory"></a>

## 09. Recordings and film

### What the Sleeve Heard

<a href="https://lop-nur-twin.vercel.app/film/sleeve/"><img src="public/film/sleeve/poster.jpg" width="800" alt="A daughter holds a coat sleeve to her ear. A red thread runs from the moonlit sea into the cuff."></a>

_My mother kept the ocean folded in her coat._

In this art film, each word of _Salt in the Seams_ has a stitch on a red thread. Each note lights the words that made it. Watch the sleeve when the last note rings.

[**Watch the film**](https://lop-nur-twin.vercel.app/film/sleeve/) · 0:44 · Music captions and visual transcript. In the simulator, choose **Worlds → What the Sleeve Heard**. To change the ending, open [the listening room](https://arpa-h.vercel.app/#listening-room), select **Salt in the Seams** and change “ocean” to “sea”.

### More from the twin

- **The World Kept the Record** · [Watch with captions or read the transcript](https://lop-nur-twin.vercel.app/film/tour/) · [Download the MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/docs/media/Lop-Nur-Twin-Film.mp4)
- **Lop Nur** · [Orbit the airfield](docs/media/readme/lop-nur-orbit.gif) or [rewind the evidence timeline](docs/media/readme/evidence-timeline.gif).
- **Noeterra** · Watch fifty simulated years in the [Mediterranean](docs/media/readme/noeterra.gif) or the [Tarim Basin](docs/media/readme/noeterra-tarim.gif).
- **Eva and ECHO** · [Watch ECHO walk, groom, fly and land](docs/media/readme/live-fly.gif) at about 15× speed. Visit Eva’s garden in the illustrated short [A Life Three Millimeters Long](https://lop-nur-twin.vercel.app/film/).

### Tower Yard

<a href="https://lop-nur-twin.vercel.app/film/tower-yard/"><img src="public/film/tower-yard/poster.jpg" width="800" alt="Watch Tower Yard. A Blacksite player looks up at the striped control tower between two hangars."></a>

The first burst comes from the shadow of a hangar. Fifteen seconds and two reloads later, the player is out on the apron beneath the tower. One continuous take from a fictional Blacksite bot match, captured in the game with scripted controls.

**Try it with stereo headphones.** Listen for the brass bouncing to your right during the first reload. The film’s binaural mix places each sound separately, following the camera as the player turns.

[**Watch Tower Yard**](https://lop-nur-twin.vercel.app/film/tower-yard/) · 0:15 · Captions and visual transcript · [Play Blacksite](https://lop-nur-twin.vercel.app/play) · [Download the MP4](https://github.com/topherchris420/lop-nur-twin/raw/refs/heads/main/public/film/tower-yard/tower-yard.mp4)

<a id="blacksite-by-day-and-night"></a>

<details>
<summary>Blacksite by day and night</summary>

[![Blacksite match from the player’s view, with the hangars on the left and mountains across the apron.](docs/media/readme/gallery/blacksite.jpg)](docs/screenshot-blacksite.png)

_A fictional match on the reconstructed airfield, captured in the browser at Ultra quality. [Open the full-size frame](docs/screenshot-blacksite.png)._

<a href="docs/media/readme/gallery/blacksite-lobby.jpg"><img src="docs/media/readme/gallery/blacksite-lobby.jpg" width="49%" alt="Daylight match setup with the striped control tower and a windsock above the hangar."></a>
<a href="docs/media/readme/gallery/blacksite-night.jpg"><img src="docs/media/readme/gallery/blacksite-night.jpg" width="49%" alt="The same tower after dark, with the control room and hangar lights glowing beneath the stars."></a>

[Open the daylight lobby](https://lop-nur-twin.vercel.app/play?quality=3) · [Visit the airfield at night](https://lop-nur-twin.vercel.app/play?quality=3&night=1)

</details>

## 10. License and research use

Built by Christopher Woodyard at [Vers3Dynamics](https://vers3dynamics.com). If you use the software or its recorded experiments in research, [cite the project](CITATION.cff) and include the commit you used.

The code and documentation use the [Apache License 2.0](LICENSE). Bethesda geography, FlyBody materials, FlyWire and BANC have their own [attributions and terms](NOTICE).

[Get help](SUPPORT.md) · [Contribute](CONTRIBUTING.md) · [Report a security issue](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md) · [Governance](GOVERNANCE.md) · [Changelog](CHANGELOG.md)
