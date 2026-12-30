# Experience design: Lop Nur Twin

> The visitor gains an extraordinary perspective on an ordinary universe.

This is not one game with one universal fantasy. Its worlds have different claims about reality and different visitor roles. Keep those boundaries visible.

## StoryStack

- **Fantasy:** Become a careful explorer of environments, simulations, and evidence ordinarily inaccessible.
- **Action:** Explore a subject, alter a view or permitted simulation variable, inspect a consequence, and investigate its basis.
- **Economy:** Time, information, provenance, confidence, and uncertainty. Evidence is earned by records, not points or spectacle.
- **World:** The evidence-marked Lop Nur reconstruction, Bethesda, R.A.I.N., Noeterra, Blacksite, Eva, and ECHO.
- **Story:** A visit becomes a question, observation, comparison, and often a better question.

## Distinct experiential contracts

- **Lop Nur evidence twin:** fantasy of a field investigator. Select a structure; compare evidence statuses or timeline dates; inspect sources. A display setting does not change the historical evidence.
- **Bethesda:** fantasy of an urban observer. Navigate a simulated city, discover changes in its systems, and distinguish model rules from observations about the real city.
- **Eva and ECHO:** fantasy of witnessing independent digital organisms. Their continuity and saved histories matter more than eliciting a response to a visitor. Never reset identity or imply biological sentience.
- **Noeterra:** fantasy of a ruler acting inside a rule-based counterfactual history. Decisions and their consequences drive the experience; labels must separate invented politics from historical facts.
- **Blacksite:** fantasy of an agent navigating a fictional situation. Preserve the explicit fiction label and avoid presenting gameplay as site evidence.
- **R.A.I.N. Lab:** fantasy of observing scientific inquiry. Let visitors trace hypotheses, experiment conditions, results, failures, and revisions instead of presenting AI output as settled discovery.

## First-visit loop

1. **Explore:** show a real interactive object or record immediately, with accessible non-WebGL routes for the twin.
2. **Influence:** let the visitor choose a view, timeline, controlled experimental condition, or game decision. Never imply agency over a persistent organism when the visitor merely observes it.
3. **Discover:** expose the visible or measured consequence, supporting record, limitations, and a natural next question.
4. **Explore again:** preserve state when appropriate and make the next comparison reachable without repeating the opening.

## The arrival

A newcomer's first visit to `/` opens on the airfield, not on the instruments
(`src/components/hud/Arrival.tsx`, framing in `src/lib/arrival.ts`). The camera
comes down from the plan view to a low view over the apron and then drifts, with
the panels folded away. Over it are one line on what the place is, one main
button, and doors to four other worlds. It is the guide's first step at full
size, so the rules below apply to it, and three more:

- **The picture is the scene.** No image, video or preset stands in for it. The
  camera points are in the compound's own frame, so moving the compound moves
  the shot.
- **The visitor can always just start.** The view answers a drag from the first
  frame, and the drift stops at that touch and never starts under reduced motion.
  Opening a building, a shortcut that opens a panel or changes the camera, or
  Escape ends the arrival.
- **An invitation carries its label.** Each door says what the visitor will do
  and what kind of thing the world is. The words come from `src/lib/worlds.ts`,
  which the Worlds menu reads too.

On a phone the instruments stay folded after it, one tap away under **Show
panels** (`src/lib/hudPanels.ts`): open, they cover about half the airfield the
visitor just chose to explore. The guide shows the timeline it teaches either way.

Its actions are ordinary links and buttons, `/analysis` among them, so it needs
no 3D to be useful. It fits a 320 × 568 screen without scrolling.

## The first-visit guide

The twin has a dense instrument panel, so a newcomer's first visit to `/`
offers a short guide (`src/components/hud/FirstVisitGuide.tsx`, logic in
`src/lib/onboarding.ts`). It is the first-visit loop above, done with the twin's
own controls rather than described:

| Step     | The visitor                                     | What it teaches                                     |
| -------- | ----------------------------------------------- | --------------------------------------------------- |
| Arrival  | chooses the guide, another world or neither     | everything here records how it is known             |
| Lens     | turns on the evidence lens                      | the four classes, painted on the scene              |
| Claim    | opens Crew accommodation A's record             | a claim opens to its sources and what is unknown    |
| Timeline | rewinds to the last date it was not established | an outline is absence of evidence, not of the thing |
| Next     | is pointed to selection, Worlds and `/analysis` | where to go on their own                            |

Rules it keeps:

- **Never fabricated.** The building, its class and the rewind date come from the
  ledger through `drawState.ts`. A step the model can no longer support is left
  out, and `onboarding.test.ts` fails if the example stops being an outline at
  its date.
- **Never in the way.** It is a card in the bottom dock, not a modal. The scene
  and shortcuts keep working, Escape closes only the guide, and every step can be
  done by hand. On desktops the side column keeps the dossier's width free, so a
  record opened from the guide does not cover it. On phones the map, pan-stick and telemetry step aside while it is
  open, so the guide and the timeline fit together.
- **Leaves nothing to undo.** The timeline step rewinds the airfield, so the last
  step says that **Finish** brings it back to today, and it does. A visitor who
  leaves early keeps the date they were on, with **Back to the present** beside it
  whether the panels are open or folded.
- **Offered once.** It opens after the first frame on an undirected first visit.
  It stays closed for a shared link (`?structure=`, `?at=`, `?snapshot=`, `?lens=`
  and the other view parameters), for an automated browser and after the visitor
  finishes or dismisses it. That choice is stored in this browser only.
  `?tour=1` and `?tour=0` override all of this. Help's **Replay the
  introduction** reopens it.

### The other worlds' guides

Bethesda and Noeterra each offer their own guide on a first visit, built on the
same card (`src/components/ui/GuideCard.tsx`) and the same offer rules
(`src/lib/guide.ts`): offered once per browser under the world's own key,
skipped for automated browsers, forced or suppressed by `?tour=`, and reopened
from the world's own **Guide** button. Each world keeps its steps in its own
folder, so removing a world removes its guide.

- **Bethesda** (`src/bethesda/FirstVisitGuide.tsx`): Survey, then Evidence view
  to tell mapped from modeled, then one event injected through scenario
  telemetry, which the guide fills in but the visitor sends. The step answers
  when the run records the event. See `docs/BETHESDA_ANOMALY.md`.
- **Noeterra** (`src/noeterra/FirstVisitGuide.tsx`): the visitor's realm and its
  Orders (an observer reads a Mind instead), one season played with the game's
  own jump, then **Verify replay**. A shared game link is how most people
  arrive, so it does not count as a deep link. See `docs/NOETERRA.md`.

## When someone passes it on

Most people meet the project through a link someone sent them.

- **Share** copies a link to what is on screen, camera included, or opens the
  device's own share sheet. A shared link skips the arrival: whoever opens it
  sees what was shared.
- **Every route introduces itself.** Its title, description and preview picture
  are one entry in `src/lib/pageMeta.ts`. These travel without the labels the
  page carries, so a simulation, a game and a reconstruction each say what they
  are in the description and on the picture.
- **The pictures are the project's own.** `bun run share-cards` makes them from
  the running pages and from stills already published here.

## Review criteria

A newcomer should be able to name the chosen world's purpose, perform its central action on desktop or mobile, tell simulation from evidence, and reach a checkable record. No fake discoveries, fabricated measurements, invented provenance, or cosmetic interactivity. Respect determinism, model history, accessibility, and the existing route contracts.
