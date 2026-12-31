# AGENTS.md — extending the desert airfield twin

Guidance for coding agents (and humans) working on this repo.

## Ground rules

- **`bun run build` must stay green.** It runs the offline data validator, the
  release-manifest generator, `vite build`, and then a strict `tsc --noEmit`
  (no `any`, unused locals are errors). Run it before you finish any change.
  The build scripts run under Bun _and_ under Node ≥ 22.18 through
  `scripts/run-ts.mjs`, and both must keep producing byte-identical manifests.
- **Everything is procedural and deterministic.** No binary assets, no runtime
  downloads (drei helpers that fetch CDN assets, e.g. `<Environment preset>`,
  are off-limits). All randomness must flow through `mulberry32`/`seededNoise2D`
  in `src/lib/noise.ts` so a given seed always reproduces the same site.
  The app's icons and the link-preview pictures (`public/icon*`,
  `public/apple-touch-icon.png`, `public/share/`) are the exception: programs
  that never run the app read them, and nothing in the app loads one. Make them
  with `bun run share-cards`, never by hand.
- **A route introduces itself in one place.** Its tab title, description and
  link-preview picture are an entry in `src/lib/pageMeta.ts`; the route calls
  `titlePage()` and `scripts/write-pages.ts` writes the rest after the build.
  A new route needs an entry there; `scripts/page-head.test.ts` fails without
  one. Mark a page nobody should find by searching `unlisted`.
- **A world is described in one place,** `src/lib/worlds.ts`, which the Worlds
  menu and the arrival both read. An invitation is always shown with its
  `basis`, the line that says whether it is a reconstruction, a simulation or
  fiction.
- **`src/lib/layout.ts` is the single source of truth** for geometry placement,
  while `src/lib/siteData.ts` owns public sources, evidence types, the local
  CRS/datum and climatology. The 3D scene, minimap, index, cinematic path and
  the minimap measurement ruler (`src/lib/measure.ts`, whose snap targets are
  derived from the layout vertices) read from those modules. Never hard-code
  coordinates in components.
- **`src/lib/evidence.ts` derives the evidence ledger; never hand-write a
  record.** Records come from the layout and the source register, so a claim
  cannot outlive the thing it describes. UI reads it through
  `getEvidenceForSubject()` — do not re-resolve source metadata in a component,
  and do not add a second place that decides what "observed" means.
- **A claim's classification is load-bearing, and the build enforces it.**
  `src/lib/evidenceValidation.ts` fails `validate:data` if an illustrative
  subject gets a non-illustrative record, an interpreted subject is labelled
  observed, an observed/reported record has no citable source, a confidence
  falls outside `[0, 1]`, a measurement uses an unsupported CRS, or the wording
  of an interpreted/illustrative claim asserts verification.
  `scripts/test-evidence-validation.ts` asserts each rule still fires — if you
  relax a rule, that file is where you have to say so out loud.
- **Never fabricate a source, a date, a hash, a measurement or a confidence
  value.** Unknown means omitted or printed as "unknown", not estimated. There
  is deliberately no `sourceHash` anywhere: the build fetches nothing, so there
  is nothing to hash.
- **Read every URL parameter through `src/lib/params.ts`.** It bounds, clamps
  and rejects; a raw `new URLSearchParams(...).get()` in a component is a
  regression. External links go through `safeExternalHref()` and carry
  `EXTERNAL_LINK_PROPS`. A route's `validateSearch` returns **every** key it
  owns, `undefined` when rejected: TanStack Router keeps any raw key a
  validator leaves out, so omitting one hands the page the unvalidated value
  (`?before=1e309` once crashed `/compare` as the number Infinity). The router
  also JSON-parses values first — `?distance=500` arrives as a number — and
  `params.ts` judges a parsed number or boolean by its text.
- **`/analysis` and `/compare` are not optional.** They are the model's
  accessible front doors — the routes that work when WebGL does not. A new
  analytical field belongs in the table as well as the dossier, and every new
  analytical _capability_ needs a semantic representation there, not only a
  control in the HUD. `bun run a11y` gates both routes on serious/critical axe
  violations, at a desktop width and again at a phone's, which is also a
  desktop zoomed in. A table wider than its column goes in `ScrollRegion`
  (`src/components/ui/`), never a bare `overflow-x-auto` box: a scroll container
  with nothing focusable in it cannot be scrolled from a keyboard. Every route
  renders one `<main>` and one `<h1>`. The claim inspector answers for every subject the ledger claims
  anything about (`CLAIM_SUBJECT_IDS`), not only structures, and the ruler has
  a form (`MeasureBetween`) that offers exactly the vertices it would snap to.
  The site plan (`src/lib/sitePlan.ts`, `src/components/evidence/SitePlan.tsx`)
  is the model's map outside the canvas, on `/analysis` and in the no-WebGL
  fallback: footprints come from `spatialCatalog.ts`, how each is drawn from
  `drawState.ts`, and it decides neither, so a new structure appears on it
  without a change there. The fallback loads it with `import()` and hands it
  the router's navigation, so `/` downloads none of it.
- **A page that is read scrolls the window.** `index.html` pins the shell to the
  screen and hides its overflow for the canvas routes. A document route marks its
  `<main data-document>` (`"light"` for a page on paper) and `src/styles.css`
  hands scrolling back to the window. Never give one an `overflow-y-auto` box of
  its own: it ignores Page Down until something in it is clicked, and prints one
  screen. A link or `navigate()` that only changes the page's own search
  parameters passes `resetScroll: false`, or the reader is thrown to the top; a
  parameter that names a row brings it into view with `useArriveAt()`. A long
  page gets a `PageSections` strip. `bun run routes` checks all of this.
- **The first-visit guide teaches with the model, never about it.**
  `src/lib/onboarding.ts` takes its example building, class and rewind date
  from the ledger, and drops a step the model cannot support rather than
  inventing one. Its first step is the arrival (`Arrival.tsx`): the airfield,
  one line and a few doors, with the instruments folded away until the visitor
  chooses or touches anything. Keep it in the dock, not a modal; keep it closed for shared
  links and automated browsers; read `?tour=` through `params.ts`. Changing
  what it teaches means bumping `GUIDE_STORAGE_KEY` so returning visitors are
  offered it again. See `docs/EXPERIENCE_DESIGN.md`. Bethesda's and
  Noeterra's guides live in their own folders and share only `GuideCard` and
  `src/lib/guide.ts`; they follow the same rules and never act for the
  visitor (no injected event, order or season the visitor did not send).
- **A measurement states only the error its own evidence documents.** Each
  endpoint's positional error comes from the subject that positions it
  (`positionalStatement()` in `measure.ts`); the runway's ±40 m belongs to the
  runway thresholds and nothing else.
- **Evidence mode and the evidence timeline compose in one predicate.**
  `src/lib/drawState.ts` owns it and answers solid, outline or hidden;
  `src/lib/sceneVisibility.ts` wraps it in hooks. A component asking "should I
  draw this?" calls `useSubjectFilter()` or `useSubjectDrawState()` rather than
  comparing classifications or dates itself. The timeline filter was
  copy-pasted into four components once already, and a second filter beside it
  would have been four chances to disagree about what exists. The evidence
  lens (`L`, `?lens=1`) asks the same module one more question —
  `subjectLensClassification()`, the class to paint a solid subject, knowable
  at the date — and `src/lib/evidenceLens.ts` only renders and counts it: the
  palette, the status glyphs, the dash patterns (shared with the minimap's
  uncertainty rings through `IDENTIFICATION_DASH`) and the tally the legend and
  `/analysis` print. A surface that paints by status reads `LENS_PALETTE`; it
  never picks a colour from a classification itself.
- **A claim is knowable no earlier than its evidence.** `recordKnowability()` in
  `src/lib/evidence.ts` is the one place that decides from when a claim could
  have been made: the later of its source's publication and the observation it
  rests on. A source published before the observation it would attest fails
  `validate:data`; a sensor handbook or other method reference goes in
  `methodSourceIds`, never in `sourceIds`. At a past timeline date the scene
  draws solid only what was publicly established then, and outlines the rest —
  an outline is absence of evidence, never evidence of absence.
- **Unknown stays unknown.** An uncertainty figure the project does not
  document is absent, and prints as "not stated" — never as zero, a dash or an
  omitted row. The three dates (site event, evidence publication, model entry)
  are separate fields and separate columns, always.
- **The model's history is recorded, never written.** `model-history/` holds the
  manifest each model-changing commit on `main` produced, re-derived from that
  commit by `bun run model:record` and reproduced byte for byte by
  `bun run model:verify` (CI runs it). Never edit a recorded manifest or type a
  date into the index; `scripts/validate-model-history.ts` checks every byte and
  rederives the per-subject table. Model entry is about this repository and
  lives in `modelHistory.ts` — never in a temporal evidence event.
- **The twin's bottom edge is one grid.** The site map, mode hints, timeline,
  touch pan-stick and evidence legend sit in `.hud-dock` (`src/routes/index.tsx`,
  `src/styles.css`), which reflows by width. A new panel along the bottom goes
  in a dock cell, never at an `absolute bottom-*` offset of its own: panels
  placed one by one collided on every screen narrower than a desktop.
  `bun run routes` measures the boxes at five screen sizes and fails on an
  overlap.
- **No React state on the frame loop.** Per-frame data flows through mutable
  singletons (`src/lib/telemetry.ts`) or refs mutated in `useFrame`. React
  state (zustand) is only for discrete events: mode switches, selection,
  month changes and toggles.
- Coordinates: meters, `+x` east, `+z` south (north is `-z`), `y` up. The HUD
  translates the local frame into the public EPSG:32645 runway-center reference.

## Recipe: add a new structure

1. In `src/lib/layout.ts`, append a `StructureDef` to `STRUCTURES` (unique
   `id`, existing or new `type`, position, rotation, size, capacity,
   description and evidence). If it sits outside the main cluster, add a `FlattenPad` so
   the terrain is leveled beneath it.
   **Choose the evidence status honestly**: `observed` only if it is visible in
   a cited scene, `reported` only if a cited publication says it is there,
   `interpreted` if you assigned the identity, `illustrative` if you invented
   it to complete the site. The evidence record, the dossier entry and the
   `/analysis` row are generated from that choice.
2. If you used an existing `type`, you're done — placement, dossier, minimap,
   site index, analysis table and evidence ledger all pick it up automatically.
   Re-run `bun run manifest`: the `geometryHash` and `evidenceLedgerHash`
   change, and that is the audit trail. Then record it: commit the change, run
   `bun run model:record` (full history and Bun required), and commit
   `model-history/`. The build refuses a model that is not its own latest
   recorded revision, because otherwise the claim inspector could not say when
   the structure entered the model.
3. For a **new type**: extend the `StructureType` union and
   `STRUCTURE_TYPE_LABELS` in `layout.ts`, then add a builder component in
   `src/components/scene/Structures.tsx` and a case in `StructureBody`.
   Compose primitives (box/cylinder/extrude) with the shared materials from
   `useSharedMaterials`; set `castShadow` on meshes with height. Selection,
   hover cursor and the highlight ring come free from `StructureNode`.

## Recipe: add a dynamic (moving) element

Animated scene dressing lives in `src/components/scene/LivingScene.tsx`
(circuit aircraft, rotating radar, service vehicle, windsock, night beacons).
Follow the house rules: drive motion from `useFrame` + refs — **never** React
state on the frame loop — and read every position from `src/lib/layout.ts`
(e.g. `WINDSOCK_POS`, `RADAR_POS`, `SERVICE_ROUTE`, `CIRCUIT_WAYPOINTS`) rather
than hard-coding coordinates. Seat ground props with `terrainHeight(x, z)` and
keep any randomness flowing through `mulberry32`/`SITE_SEED`. Because these
props run on active tiers, keep their geometry cheap and treat motion as illustrative.

## Recipe: add a new camera mode

1. Extend the `CameraMode` union in `src/lib/store.ts`.
2. Add a rig component in `src/components/scene/CameraRigs.tsx` (or a
   lazy-loaded file like `CinematicRig.tsx` if it pulls in heavy code) and
   mount it from the `CameraRigs` switch. A rig owns the camera while mounted;
   drive `state.camera` from `useFrame` or mount a drei control with
   `makeDefault`.
3. Bind a key in `src/lib/useKeyboardShortcuts.ts` and add a button/label in
   `src/components/hud/TopBar.tsx` and `Hud.tsx`'s `MODE_LABELS`.
4. Use `terrainHeight(x, z)` from `src/lib/terrain.ts` to stay above ground.

## Recipe: tweak the terrain

- Relief: `BIG_FREQ/BIG_AMP/MID_FREQ/MID_AMP` in `src/lib/terrain.ts`.
  `terrainHeight` is analytic and shared by the mesh, the FPS camera and
  structure placement, so changes stay consistent everywhere.
- Flattening: `FLAT_MARGIN`/`BLEND_DIST` control how far pavement smoothing
  reaches; per-area pads live in `layout.ts` (`FLATTEN_PADS`).
- Coloring: the palette constants and mottling mix are at the top of
  `src/components/scene/Terrain.tsx`; the micro-grain normal map comes from
  `makeGroundNormalTexture` in `src/lib/textures.ts`.
- Mesh resolution: `terrainSegments` in `src/lib/quality.ts` controls every tier;
  displacement cost is O(vertices x flatten shapes), so watch startup time.
  A large flat distant floor plane sits under the detailed mesh to hide the
  terrain edge — keep it below the lowest `rawHeight`.

## Performance expectations

- The adaptive ladder (`AdaptiveQuality.tsx`) must keep working: profiles in
  `src/lib/quality.ts` scale terrain, dust, shadows, pixel ratio, effects and animation.
  Test tiers by hand with `?quality=N` (also disables auto-stepping).
- Programs link off the main thread: `warmProgramsThenRender` in
  `src/components/scene/programWarmup.ts` holds the frame loop while they do, on
  load and on every quality step. A material or a render path the warmup does not
  compile for links on its first draw and blocks the page, and a render target
  counts, because it changes a program's key.
- `npm run twin:startup` measures the first seconds of `/` against a running
  server: blocking, first frame, input and FPS, with `--attribute` to name the slow
  GL calls. It prints the renderer it got; a software result is not comparable.
- **Every route pays for what the entry imports statically.** `index.html`
  serves all of them, so `tools/front-door.mjs` ends `bun run build` by adding
  up that set and failing if the WebGL renderer is in it or it outgrows its
  ceiling. A vendor chunk group in `vite.config.ts` also takes whatever its
  modules depend on: a package the entry uses must be in the `framework` group,
  or it lands beside three.js and `/analysis` downloads the renderer to get it.
  Load a heavy module where a route decides to use it, with `import()`; raise
  the ceiling only on purpose, in the commit that needs it.
- Instancing is only warranted when a structure type has >5 instances; none
  do today.
- Textures are generated once and cached by `useMemo` — keep new generators
  seeded and sized ≤ 4096 px.

## Recipe: change how the scene looks

Look development lives in `src/gfx/`, and the rules are in
`.claude/skills/blender-hardsurface/SKILL.md` — read it before touching
either file.

- `src/gfx/postfx.ts` — the custom GLSL post stack: AgX tone mapping, a
  multi-pass anamorphic streak `Pass`, and the lens artifact effect
  (chromatic aberration, radial blur, film grain). Wired up, ordered and
  tuned in `src/components/scene/Effects.tsx`, which only mounts on tier 3.
- `src/gfx/greeble.ts` — `applyHardSurface()` patches a
  `MeshStandardMaterial` with procedural panel lines, plate seams, per-plate
  PBR variation, weathering and a grazing rim term;
  `makeGreebleGeometry()` builds merged, seeded roof clutter.
  `Structures.tsx` applies the presets in `decorateHardSurfaces`.
- **Tone mapping happens exactly once.** `Atmosphere.tsx` picks
  `NoToneMapping` when the post stack is mounted (AgX runs in the composer)
  and `AgXToneMapping` otherwise, so every tier shares one look. Do not set
  `gl.toneMapping` anywhere else.
- The `<Canvas>` runs with `logarithmicDepthBuffer: true`. Any custom
  `ShaderMaterial` must include the logdepth chunks — use
  `createHardSurfaceShaderMaterial()` rather than rolling your own.
- **A shader patch goes through `patchShader`** (`src/gfx/shaderPatch.ts`),
  never a bare `.replace()`. three rewords its chunks between releases, and
  `.replace()` on a line that is gone returns the shader unchanged without a
  word. r187 moved one line the clay material patched and `/live` served an
  error page under a green CI, because nothing ran the patch against the three
  that was installed. `patchShader` throws on a missing anchor, and
  `src/gfx/shaderPatches.test.ts` runs every patch in the project against the
  installed shader library: add a new `onBeforeCompile` to its list (it fails
  on a file that patches shaders and is not there, and on a splice its
  materials never run). Build a patched chunk when
  a material compiles, not when the module loads, so a broken patch costs one
  picture and not every page that imports the file.

## The first-person mode (`src/game/`)

`/play` is a combat layer over the same reconstruction the twin renders at `/`.
It mounts the twin's `Terrain`, `Pavements`, `Structures` and `Atmosphere`
unchanged and bakes its collision out of the rendered scene graph, so the map
and the twin can never drift apart.

- `core/` — `types.ts` is the shared vocabulary every subsystem codes against.
  `gameState.ts` is the mutable per-frame singleton (the same "no React state
  on the frame loop" rule applies); `gameStore.ts` is zustand, for discrete
  state only.
- `physics/collisionWorld.ts` — oriented boxes in a uniform grid, capsule
  collide-and-slide, and an analytic heightfield raycast that calls the same
  `terrainHeight` the terrain mesh is displaced by.
- `player/`, `weapons/`, `characters/`, `ai/`, `fx/`, `render/`, `hud/`.
- `ai/` — bots walk routes over a nav grid (`navmesh.ts`, `pathfinding.ts`) and
  steer at the next waypoint; steering straight at a goal is the fallback for a
  goal the grid does not cover. `crowd.ts` is that steering: a port of
  DetourCrowd's obstacle avoidance from Recast Navigation (zlib, in `NOTICE`),
  with walls read off the collision boxes. Move a bot by setting the velocity
  it wants and letting `crowd.ts` choose the one it gets. The grid is built
  once per collision world, in one piece, and searched at most once a frame:
  both by count, never by the clock, so a stepped match is the same match on
  every run. Keep it that way. `bun run engagement` checks that routes are
  found, that a bot which sets off gets somewhere and that none runs into a
  wall or another bot; CI does not run it, so run it after any change to `ai/`.
  It plays one match, and an idle player meets no enemy in about a third of
  them, so a failed contact or hit check is not yet a regression: play the same
  few seeds before and after. The seed is the second argument:
  `bun run engagement http://localhost:5173 6`.
- `pilot/` — who sits in the player's seat: the human, the TypeSafe Jev model,
  a seeded random baseline or a recorded trace. See "The player seat" below.
- Unfinished match-mode subsystems live in `experiments/game-modes/`, outside
  `src/` and outside the TypeScript project entirely. `tsconfig.json` has no
  exclusions: every file under `src/` is strict-checked. See
  `experiments/README.md` for what is parked there and how to finish one.

These subsystems have contracts worth knowing before you touch them:

- **`characters/` legs are placed, not rotated.** `animation.ts` computes an
  explicit foot trajectory and `ik.ts` solves the hip and knee to reach it.
  Three properties fall out and must stay true: cadence is tied to speed by
  `stride = speed x duty x period` so a planted foot never slides; the solver
  clamps reach below full extension so a joint cannot hyperextend; and hip
  height is _solved_, not iterated — lowering the hips shortens the reach to
  the foot by less than the drop, so subtracting the excess under-corrects and
  the planted foot creeps. `rig.ts` guarantees identity rest rotations, which
  is what makes the solve closed-form; do not add a rest rotation. The model
  faces `-z`, so a positive X rotation swings a bone _forward_ — getting that
  backwards is what made every knee bend the wrong way for weeks.
- **A dead soldier belongs to `characters/ragdoll.ts`.** `CharacterManager.pose`
  hands the bones over at death and takes them back at respawn, for both the
  frame loop and `poseOnly`. The ragdoll reads the actor and the collision world
  and writes only bones: where the capsule is, when it respawns and who won must
  not depend on how a body fell. Joint limits are in the rig's own axes (a
  hanging limb swings forward for `+x`, the spine for `-x`), and a limit is
  widened to admit the pose at death, or the first step snaps it into shape.
- **First-person hands are solved against the weapon, not posed.**
  `weapons/arms.ts` sculpts each glove as one signed distance field
  (`weapons/sdf.ts`) and closes every finger joint until it meets the
  `GraspSpec` contact solids the weapon builder returns. Change a grip,
  handguard or trigger and update its contact solid in the same edit, or the
  fingers close on air or inside the polymer. Hand placement is palm point,
  facing and index side. The long-gun support hand holds the handguard from
  underneath — palm on the lowest solid under the hold (a shotgun's magazine
  tube, not the handguard above it), fingers up the far side, thumb along the
  near side. An overhand hold reads as the hand lying on top of the gun.
  Bakes are cached per contact set and their geometry is shared, so weapon
  disposal skips meshes marked `sharedGeometry`. The glove's vertices carry
  _distances_ (to a seam, a joint, the edge of each material), not colours: its
  lattice is 2 mm, so a detail painted on the vertices smears, while the shader
  draws a distance as sharp as the screen. The sleeve's folds come from
  `weapons/cloth.ts`; to change them change the cloth's slack, not the mesh.
- **`world/clutter.ts` cannot use `mergeAndDispose`.** Normalising for merge
  deletes every attribute except position, normal and uv, which is right for
  the weapons it was written for and silently drops the vertex colours all
  clutter weathering lives in. It has its own `mergeParts`.
- **The player is an actor like any other, and needs the same rig.**
  `CharacterManager` binds entity 0 with hitboxes and no model. Nothing else in
  the simulation registers a collider for the player, so an "optimisation" that
  skips them makes the player unhittable — and the failure is silent and
  one-sided: bots acquire, aim and fire correctly, and every round resolves
  against the wall behind you. `tools/engagement.mjs` asserts it.
- **Every field-of-view number in `src/game/` is horizontal degrees.**
  `THREE.PerspectiveCamera.fov` is vertical, so `horizontalToVerticalFov` in
  `core/types.ts` sits between them. Feeding a horizontal figure straight into
  the camera is a mistake that looks plausible until it is measured: 90 taken
  as vertical is 121° horizontal at 16:9, which is a fisheye, and under it
  aiming down the sights barely narrows anything.
- **The body camera is a picture, not a view.** `render/bodycamLens.ts` bends the
  finished frame, and only the two render cameras are widened to feed it.
  `game.cameraFov` and `rigState.horizontalFovDeg` stay the player's own field,
  because aim, perception and the HUD are computed from them. HUD marks away from
  the centre must go through the lens or they will miss what they mark. Look
  changes are gated with `?bodycam=0` as well as without.

- **A match is fought under one of two sets of rules** (`core/battlefield.ts`).
  `live` is a person's match; `benchmark` is the ground the recorded brain
  results were measured on, and must stay as it was. The choice is latched when
  a match is set up. Anything new that can change who wins (cover, damage,
  something that blocks a route, a camera that moves the aim) goes behind it, or
  brains stop being compared on the same ground. `towerYard.test.ts` pins where
  every prop of the benchmark's ground stands; if it fails, put the ground back,
  do not repin.
- **A destructible is a collider somebody answers for, not an actor**
  (`core/destructible.ts`). Do not add trucks to `game.actors`: everything that
  lists actors would have to learn to skip them. Blast damage goes through
  `applyBlast`.
- **The convoy simulation has no meshes, colliders or sound**
  (`world/convoy/convoySim.ts`), so the same seed and frames give the same
  convoy. `convoyHost.ts` gives it a body in the world and `Convoy.tsx` draws
  it. Its road and parking are kept clear in the nav grid (`reserved`) and in
  the clutter (`keepOut`): move the route and both follow.
- **Scenery that belongs to `/play` stays out of the twin's components.**
  `world/desertLayout.ts` places rock, scrub and poles clear of every structure,
  pavement and clutter item; rock and poles are solid and live-only. `Terrain`
  takes a `finish` for the sand, and `/` passes none.

The light on the two top tiers is traced, and has rules of its own.
`docs/BLACKSITE_RENDERING.md` explains the system.

- **The probes replace the sky map's diffuse light; they do not add to it.**
  `gi/giShaders.ts` patches three's light-probe chunks behind
  `NUM_LIGHT_PROBE_GRIDS`, so routes with no grid compile to stock three. A new
  ambient light in `/play` has to go into the probes' sky as well, or the
  tiers will disagree.
- **What blocks light is read from the scene graph**, from the roots
  `GlobalIlluminationHost.tsx` names. Set `userData.noGi` on a mesh that must
  not count, and `userData.giGeometry` on a hidden mesh that stands in for
  one.
- **The weapon's stage has the world's axes and the eye for an origin.** A
  position there is not a view-space position: go through
  `fx/viewmodelSpace.ts`. Lights that belong to the view go in the stage's
  `rig`.
- **`/play` has its own sun**, `GROUND_SUN` in `render/environment.ts`; the twin
  keeps `SUN`. Read the constant. A second copy of the angle is how a shadow
  and a highlight come to disagree.
- **`material.envMapIntensity` does nothing for `scene.environment`** in the
  installed three; only `scene.environmentIntensity` does.
- **The camera is jittered between the scene pass and `TemporalAAPass`.** A pass
  placed between them sees the jittered matrices; one that saves a camera
  matrix for the next frame belongs after.

Three things that will bite anyone extending this:

1. **Tone mapping and exposure are decided in two places.** `Atmosphere` sets
   the renderer's transform; on the top tier `render/CombatEffects.tsx` owns it
   instead and the renderer stays linear. The viewmodel draws in its own pass
   and reads `getPostExposure()` so both agree. On tier 2 it takes the
   renderer's own exposure when the world lights it. Eye adaptation adds its
   stops inside the AgX pass, after the weapon is composited, so it moves both.
   Change one, check the others.
2. **The composer's buffer is scene-linear HDR**, not display-referred. Sunlit
   concrete sits near 2.0 there, so bloom and streak thresholds must be set
   _above_ the diffuse level or the whole ground blooms.
3. **Anything feeding a convolution must be finite.** `HdrGuardEffect` runs
   first for this reason; without it the sun overflows half-float to `Inf`,
   the bloom downsample turns that into `NaN`, and the frame goes black while
   the sky stays perfect. The same overflow ruins a `PMREMGenerator` input,
   which is why `render/environment.ts` generates a bounded sky instead of
   pre-filtering three's `Sky`.

## The player seat (`src/game/pilot/`)

`/play?brain=human|jev|glide|llm|random|script|replay` chooses who drives the player. The rule
the whole directory exists to keep is in `docs/JEV_BLACKSITE.md`: a brain
_chooses_ controls; Blacksite decides what they do. Read that document before
changing anything here.

- **A brain writes `InputState` and nothing else.** There is one seam, in
  `PlayerRig.tsx`: `pilot.frame(dt, playing) ?? input.state`. The controller,
  weapon runtime, recoil, collision and damage then run exactly as they do
  for a human. Never give a brain a path to the camera, the actor, the
  weapon's ammunition or the bots.
- **Cognition and motor control are separate, and stay labelled.** Under
  `jevControl=precision` a brain names a target slot and an aim region;
  `motor.ts` executes them at frame rate. The controller may only rewrite the
  `InputState` (look, trigger, sights, and movement shaped to make the requested
  action coherent — never a destination). It never picks an enemy by itself,
  reads a body only while `hasLineOfSight` reaches it, and lets go on death,
  sight loss, outage or takeover. `authority.test.ts` fails if any control-layer
  file queues damage, writes a collider, health or weapon state, moves a body,
  fires a weapon or touches the camera — add new control files to its list.
  Every episode, trace and benchmark names its `control`, `navigation`,
  interval and `profile`; never report a precision result as the brain's aim
  alone.
- **Places are the feet's precision control.** Under `jevNav=places` the
  observation lists up to four places (`places.ts`: cover from the threats the
  observation reports, a way nearer, round, back, the objective) with facts,
  never coordinates; a brain names one and `navigator.ts` walks there by
  writing `moveX`, `moveY` and `sprint` only. It never turns the view, never
  picks a destination, and lets go on arrival, no progress, or 1.5 s without
  confirmation. "Hidden" means hidden from _known_ threats — the finder must
  never consult a bot, a spawn or anything the observation did not report.
- **Negotiate, do not special-case.** `capabilities.ts` is where a brain says
  what it can use and the host says what it accepts. A new model or adapter
  declares capabilities; it does not get a branch in `pilot.ts`. The host
  deliberately accepts more than today's remote model can use at speed.
  `?cadence=`/`?latency=` apply to local brains only; Jev's latency is never
  altered, and an injected delay is recorded in every report it touches.
- **One set of senses.** What the human's HUD shows about enemies is what a
  brain's observation may contain: gunfire within `HEARING_RANGE_M`, the hit
  direction, teammates within `RADAR_RANGE_M`. A HUD element that reveals an
  enemy the observation would not (a bracket through a wall, a ping from
  400 m) breaks every human-versus-model comparison; add it to both or to
  neither. The ESP overlay, UAV camera and sensor modes were removed for this.
- **The debrief is after-action, and for every seat.** `debrief.ts` classes
  deaths by what the seat perceived (`sightOf`, perception's own rule) against
  what the simulation did. It reads authoritative state — that is its job —
  so it must never feed an observation.
- **Scripted policies are measuring instruments.** `policies.ts` holds
  hand-written players (`marksman`, `skirmisher`) that read the same
  observation and choose only legal options. They are labelled SCRIPTED and
  claim no probabilities. When a model's result looks like a strategy, write
  the strategy down as a policy and run it on the same seeds: if the script
  matches the model, the finding is about the game.
- **Hitboxes have one definition.** `characters/hitboxSpecs.ts` builds the
  colliders and feeds the aim geometry; a test pins the numbers. Changing a box
  changes every shooter, so it is a gameplay change, not a controller tweak.
- **Offer only controls the rig already consumes.** `contract.ts` is the
  vocabulary; each action maps to held inputs, edges or a bounded look delta
  that `executor.ts` applies for a host-defined window and then releases.
  Adding or changing an action bumps `ACTION_CONTRACT_VERSION`, and traces
  recorded under the old version are then rejected on load, as they should be.
- **Describe what a control does, never when to use it.** The action
  descriptions and the server's question are semantics only. `legalActionsFor`
  filters by mechanics (no ammunition, already reloading, pitch limit), never
  by tactics — a filter that removes "bad" choices is the host playing for the
  model. Arithmetic stays in code: the question `server/jev/question.ts` writes
  states, per visible enemy, the turn and tilt that would centre the crosshair
  on it, so the model is never asked to subtract bearings.
- **Perception is the player's, not the world's.** `perception.ts` reports an
  enemy only inside the camera's field of view, within sight range, with a
  clear line to the head or chest. Anything else arrives the way it reaches a
  human: a gunfire ping, a damage direction, a remembered last-seen position.
- **`contract.ts`, `observation.ts`, `decision.ts`, `llmDecision.ts`,
  `hash.ts`, `hitGeometry.ts` and `capabilities.ts` are shared with the
  server**, and `src/game/eval/` is imported in-process by
  `tools/experiment.mjs` under plain Node (`scripts/ts-hooks.mjs`). `@vercel/node` compiles each
  file on its own and keeps import specifiers, so those and everything under
  `server/` import siblings
  as `./x.js` and never through the `@/` alias — an extensionless import
  builds, typechecks and then fails at runtime with `ERR_MODULE_NOT_FOUND`.
- **The keys never reach the browser.** Only `api/jev/decision.ts`,
  `api/rain/_config.ts` (for the R.A.I.N. Lab's optional bounded decisions, see
  below) and the dev middleware in `vite.config.ts` read `TYPESAFE_API_KEY`;
  only `api/glide/decision.ts` and the same middleware read `FASTINO_API_KEY`;
  only `api/llm/decision.ts` and the same middleware read `LLM_API_KEY`; there
  is never a `VITE_`-prefixed copy, and `@anthropic-ai/sdk` is imported under
  `server/` only. `secretBoundary.test.ts` fails if any other file reads a key
  or browser code mentions one, and `bun run build` ends with
  `tools/jev-secret-scan.mjs` over `dist/`. None of the three decision
  endpoints is a prompt proxy: the browser sends a validated observation, and
  the server writes the question.
- **Jev and the LLM are asked the same question.** Both are built from
  `questionParts()` in `server/jev/question.ts`; `server/llm/handler.test.ts`
  fails if the state, questions or option descriptions diverge. Change the
  wording for one and you have changed it for both, which is the point. Where
  the APIs genuinely differ (parallel per-axis questions against one
  completion, probabilities against a written confidence, 1.5 s against 12 s
  answer age) the difference is declared in `capabilities.ts` and stated in the
  docs — never quietly compensated. Glide (Fastino) speaks Jev's SystemOne
  protocol, so `server/glide/handler.ts` is Jev's handler pointed at Fastino
  (`createSystemOneDecisionHandler`); `server/glide/handler.test.ts` fails if
  its state, options or words drift from Jev's. Fastino takes the instructions
  as one string, so the context and question are joined — the envelope differs,
  the words do not.
- **Every decision leaves a record, and unknown stays null.** A brain returns
  `accounting` (`brain.ts`) and, if it states one, a `confidence` with its
  source (`provider-probability`, `verbalized`); the seat turns that into a
  `blacksite-decision/v1` record with an outcome window. Tokens, prices and
  confidences a brain does not report are `null`, never zero and never 1/k.
- **Stale answers fail closed.** `staleness.ts` re-judges every frame at
  execution against the world as it is then; under the default
  `?stale=strict` a frame with an illegal part does not run. Do not add a path
  that executes an answer because it arrived; `?stale=observe` exists only to
  measure the difference.
- **Measuring is not judging.** The browser records raw outcome windows;
  success is decided offline by an outcome contract in
  `eval/outcomeContracts.ts`. A contract's rule is never edited in place — a
  changed rule is a new version (`/v2`) — because experiments declared against
  the old one must still be scored against it. A primary metric must be in
  `eval/metricRegistry.ts` before an experiment can name it.
- **Prices live in `config/pricing.json` and nowhere else**, each with a source
  and a date; the committed file prices nothing. `pricing.test.ts` fails on a
  dollar-per-token figure anywhere in the source.
- **Labels are claims.** LIVE JEV is shown only while the controls in effect
  came from a validated TypeSafe answer, and LIVE GLIDE only from a validated
  Fastino one — each endpoint's answers name their provider, and the browser
  refuses one provider's answer on the other's endpoint; anything the fallback
  issues is labelled FALLBACK, and a failure shows the status TIMEOUT,
  UNAVAILABLE or ERROR rather than a substitute. Probabilities and confidence
  are displayed as the provider returned them, and the random brain has none —
  never fill them in. The label is decided once, in `controlLabel.ts`: LIVE
  only after a validated answer with no failure since; a connecting or failing
  seat reads JEV CONNECTING, GLIDE TIMEOUT and so on.
- **A decision is shown as recorded, never explained.** `/evaluation` validates
  every decision file it opens (`eval/episodeRecords.ts`) and the decision
  inspector (`eval/ui/DecisionInspector.tsx`) shows what the seat perceived,
  could choose, chose, stated, cost, and what followed — and prints that no
  reason is recorded, because a seat returns a choice, not an explanation.
  Never add a field that reads a reason into a record.
- **No network on the frame loop.** Decisions are requested from a 50 ms timer
  in `pilot.ts`, at most one in flight, with monotonic sequence numbers; a late
  or superseded answer is dropped, not applied. `useFrame` only executes the
  frame already accepted.
- **Frame outcomes compare monotonic counters.** `pilot.ts` measures a
  frame's shots, hits and damage against `lifetime` counters that never reset.
  Measuring against the resettable benchmark metrics once produced a negative
  shot count; the server rejected the observation with a 400, and every later
  decision failed with it.
- **Offline tools never call a paid model.** `bun run jev` answers from a fake
  endpoint installed with `beforeNavigate`, _before_ the page loads — a route
  added after navigation loses the race to the first request — and asserts
  the only model it saw was the test double. `bun run llm` runs the real LLM
  endpoint against `tools/fake-llm.mjs` on its own dev server. Anything that
  spends credit (`jev:live`, `benchmark:jev`, `glide:live`, `benchmark:glide`,
  a Jev, Glide or LLM experiment arm) refuses to start without
  `JEV_LIVE_TEST=1`, `FASTINO_LIVE_TEST=1` or `LLM_LIVE_TEST=1`; the
  experiment runner records unflagged live arms as PENDING and fills in
  nothing for them.

### Recipe: measure a change to `/play`

A gameplay change is not done when it compiles; it is done when a matched
experiment says what it did.

1. Write the question down as an experiment file in `tools/experiments/`
   (`blacksite-experiment/v1`, see `src/game/eval/experimentSpec.ts`): the
   question, a hypothesis that could be false, the primary metric by registry
   id, the outcome contract if it is a decision metric, seeds (or a preset),
   duration, and the arms. Name at least one arm that should _not_ change in
   `controls`. `node tools/experiment.mjs x.json --dry-run` validates it and
   prints the plan without running anything; commit it before you run it.
2. Serve the old build from a worktree on another port:
   `git worktree add /tmp/before <commit>` and `vite --port 5174` inside it.
3. Run the same file against both builds, one arm at a time:
   `node tools/experiment.mjs tools/experiments/x.json --origin http://localhost:5174 --out shots/experiments/x-before`,
   then again against the current dev server.
4. `node tools/experiment.mjs --compare before/evaluation.json after/evaluation.json`.
5. Archive what you will cite: `node tools/experiment.mjs --archive <run> docs/benchmarks/<date>/<id>`
   copies the run with its decision records and traces gzipped and
   re-evaluates it there, so every number keeps a path back to its episodes.
   `--evaluate <dir>` re-scores saved artifacts (for example after adding a
   sourced price) without running a match.

Run arms sequentially. Two headless pages share one software GPU; when the
simulation falls behind real time the benchmark flags the episode (`pacing`)
because decisions are paced in wall time. Same-seed runs still differ from
each other — frame pacing is not deterministic — so report every episode and
do not read a single seed as a result.

### Recipe: add a brain

1. Implement `DecisionProvider` (`loop.ts`): take an observation, return a
   frame of legal options, or a typed failure. Never throw at the loop.
2. Give it a `descriptor` (`brain.ts`), return `accounting` with every
   figure it cannot measure as `null`, and a `confidence` only with its true
   source. Declare its `Capabilities` (`capabilities.ts`) — including any
   longer loop limits it needs, which are then recorded with its results —
   and add a `BrainKind`.
3. Give it a label that tells the truth (`ControlLabel` in `pilot.ts`), and
   record `null` wherever it has no probabilities.
4. Add it to the benchmark's `--brain` list and to `BRAINS` and `LIVE_FLAGS`
   in `eval/experimentSpec.ts` if it spends money, then run the matched
   experiments against the existing seats. A remote brain needs an offline test
   double before it needs a live run.

## The Bethesda anomaly (`src/bethesda/`)

A second environment, lazily loaded from `src/components/AnomalyGate.tsx`
(the Worlds menu, the backtick resolver, or Bethesda's coordinates typed into the Site Index). Read
`docs/BETHESDA_ANOMALY.md` before changing it. It must stay removable: outside
`src/bethesda/`, only the gate, the `WorldSwitcher` navigation, the Site Index row, `server/jev/city.ts` (with
its test and the city branch of `server/jev/handler.ts`),
`scripts/validate-bethesda.ts` and the `build`/
`test:bethesda`/`verify:bethesda` scripts reference it. The R.A.I.N. Lab inside
it adds `src/rain/` (the research runtime), `server/rain/` and `api/rain/`
(with `rainApi` in `vite.config.ts` and their functions in `vercel.json`),
`tools/rain-lab.mjs`, `tools/rain-conformance.mjs`, `tools/rain-admit.mjs`,
`tools/rain-figures.mjs`, `tools/stand-in-model.mjs`, `scripts/export-rain-demo.ts`,
`scripts/import-rain-source.ts`, `scripts/math-substrate.ts`, the `RAIN_` lines
of `.env.example`, the R.A.I.N. names in `tools/jev-secret-scan.mjs` and
`src/game/pilot/secretBoundary.test.ts`, and the `verify:rain-lab`/`rain:*`
scripts. Individual continuity adds the files its own section lists. Its autonomous researcher adds `src/rain/autonomy/`,
`tools/rain-autonomous.mjs` and the `.rain-research/` line of `.gitignore`. The
`/live` page adds `src/routes/live.tsx`, the observer's origin in the
`connect-src` of all three CSP copies and the `/live` section of
`tools/routes.mjs`. The unlisted `/metrology` page adds
`src/routes/metrology.tsx` (the bench's section lists the rest).

- **Two OSM derivatives, two hashes.** `data/osm.json` builds the road and
  pedestrian graphs; `data/streetscape.json` holds storefront names, monuments,
  bus stops and routes, construction and building attributes. Each has a source
  manifest with real retrieval times and byte hashes, an importer under
  `scripts/`, and checks in `scripts/validate-bethesda.ts`. Never hand-edit
  either file, and never type a timestamp: use the download's real time.
- **Events declare effects; agents react to effects.** `scenarios.ts` compiles
  text into a typed `Scenario` and `EVENT_EFFECTS` says what it does (avoid,
  attract, closures and how far a road closure reaches, a crowd to join,
  shelter, slowdown, dark signals, Metro closure, dispatch). Agent rules in
  `simulation.ts` and `locomotion.ts` read effects, never event names, and
  `effects.test.ts` fails on a name in them. A new family is a vocabulary line
  and an effects row, not a script.
- **Places come only from the gazetteer.** Every alias resolves to a mapped
  feature. Unknown places are refused, never relocated to a default.
- **One gate for every chooser.** Humans, Jev and the rules all pass
  `legalActions` and are recorded through `apply`, and `accept`/`humanAction`
  return what the gate did (`ChoiceOutcome`) so no label has to guess. An agent
  indoors takes no choice from anyone until it comes out. `contract.ts` is
  shared with the server; changing an observation field or action means bumping
  `CITY_SCHEMA` and updating `server/jev/city.ts` and its test. Actions are
  offered by mechanics, never by tactics.
- **Anything that changes outcomes is a recorded command or part of the
  config**, including the full-rate LOD focus. A behaviour change bumps
  `SIM_VERSION`/`REPLAY_SCHEMA`; older traces are refused with an explanation,
  never replayed against different rules.
- **One way to ask for a step.** WASD and the touch stick both go through
  `walkIntent`/`stepFor` (`walkInput.ts`), in the city and in the lab; in the
  city the step is always `movePlayer`, a recorded command, so a walk taken by
  thumb replays like one taken on keys. A new input (a gamepad, say) is another
  source for `walkIntent`, never a second path to the walker. Controls that
  only make sense with a view on screen ask `canRender()` (`webgl.ts`) first.
- **Presentation never writes simulation state.** `Actors.tsx`,
  `EventVisuals.tsx`, `landmarks.ts` and `signals.ts` read the simulator; the
  dev-only `window.__bethesda` handle exists for captures and is stripped from
  production.
- **Claims stay derived.** `evidence.ts` classifies massing with Lop Nur's four
  classes from height provenance; the field notes print the computed tally.
  Do not write a fidelity sentence the tally does not support.

### The digital fly (`src/bethesda/fly/`)

One adult _Drosophila_ in the city: FlyBody's anatomy at true size, a
reduced-order behavioural controller, a circuit-informed one that replaces two
of its proxies, a calibration against published recordings of real flies, a
panel, and the R.A.I.N. Lab's fourth experiment backend. Read
`docs/DIGITAL_FLY.md` first. Outside `src/bethesda/` it adds
`scripts/import-flybody.ts`, `scripts/mjcf.ts`, `scripts/decimate.ts`,
`scripts/import-vfb-reference.ts`, `scripts/import-fly-grooming.ts`,
`scripts/fly-calibration.ts`, `scripts/rain-fly.ts`,
`scripts/fly-physics-plan.ts` (with its test) and `scripts/fly-physics-trace.ts`,
`src/rain/scientific/fly*.ts`, the physics backend `fly-physics/`,
`docs/benchmarks/fly-behavior/`, `docs/benchmarks/fly-pilots/`,
`docs/benchmarks/fly-calibration/` and `docs/benchmarks/fly-physics/`, its
checks in `scripts/validate-bethesda.ts`, its entries in `NOTICE`, the
`.fly-physics/` lines of `.gitignore` and `eslint.config.js`, its lines in
`.prettierignore`, the `scripts/**/*.test.ts` include in `vitest.config.ts`,
and the `import:flybody`/`import:vfb`/`rain:fly*` scripts.

- **Not a neural simulation, and never worded as one, except the mushroom
  body's rate units.** The reduced-order and circuit controllers simulate no
  neuron or synapse; the VFB regions are a reference layer, and the circuit
  models (`fly/circuits/`) are published functions of the stimulus and of
  dust, with thresholds. `REDUCED_ORDER_DESCRIPTOR.simulatesNeurons` and
  `CIRCUIT_DESCRIPTOR.simulatesNeurons` are false and the build validator
  fails if either is not. The mushroom-body controller (`fly/mushroomBody/`)
  simulates rate units (Kenyon cells, output and dopaminergic neurons, and
  their plastic synapses) from Bennett, Philippides & Nowotny 2021's
  mixed-valence model: its descriptor says so and that they are rate units,
  not spiking neurons or a connectome, and the validator fails if it does
  not. Say what the units compute (a reward prediction, its error, which
  places draw the fly back); never call it a brain, a connectome or a
  simulation of the fly's nervous system, and no descriptor may describe the
  fly's experience (the validator checks the words). The authors' code is
  GPL-3.0: never copy it.
- **Imported data only.** `src/bethesda/fly/data/` is written by the three
  importers with real retrieval times and hashes; never hand-edit it. FlyBody's
  figshare release (trained policies, trajectories) is GPL-3.0 and VFB's
  template and painted-domain geometry is CC-BY-NC-SA: neither may be added.
  The grooming ethograms are CC BY 4.0: their summaries keep the dataset's
  attribution, in the file and in `NOTICE`, and no per-frame data are kept.
- **Every number has a class.** `params.ts` marks each parameter `flybody`,
  `published` or `model`, with its source; `circuits/params.ts` marks the
  circuit models' `published`, `imported` (read from an importer's data),
  `fitted` or `model`, `circuits/v2/params.ts` circuit-informed/v2's
  `published`, `fitted` or `model`, and `mushroomBody/params.ts` the mushroom body's
  `published` (the paper's model values, quoted) or `model`. Experiments override `model` values only. A `fitted`
  value is the one `docs/benchmarks/fly-calibration/fit.json` records, written
  by `node scripts/run-ts.mjs scripts/fly-calibration.ts --fit`, and a test
  holds it there; never type one in or tune one by hand.
- **The calibration says what it can show.**
  - Every observation in `calibration/observations.ts` carries its paper's
    words verbatim (or, for the ethograms, the field of the imported data) and
    a role: `held-out`, `design` (a parameter came from it) or `fit` (a fitted
    value was set to it). Never read a value off a figure, and never set or
    change a parameter from a held-out observation without making it a fit
    target, named in the parameter's `fit`, and refitting.
  - Roles are per controller (`calibration/roles.ts`). For
    circuit-informed/v2 every observation registered before its held-out set
    is `development` (seen while it was built) or `fit`; agreement there is
    not evidence for it.
  - A held-out set is sealed. `calibration/holdout.ts` holds the 2026-11 set,
    sealed once by `node scripts/run-ts.mjs scripts/fly-calibration.ts --seal`
    in `docs/benchmarks/fly-calibration/holdout-2026-11.json`, which is
    never rewritten; a test holds `holdout.ts` to it. Never change a
    registered value, quote or paradigm description, never tune a controller
    on a held-out paradigm, and never run a controller under test on one
    before its report. A controller changed after its seal (the README says
    whether v2's sources still match) needs a new set to be tested again.
  - Every paradigm names how it differs from the experiment
    (`approximations`); a new approximation is written there before it runs.
  - After a change to the fly, its controllers or the paradigms, run
    `node scripts/run-ts.mjs scripts/fly-calibration.ts --fit --check` (refit
    and commit if it fails), then the report from a clean commit, and commit
    what it writes. `--check` reproduces it byte for byte; never edit
    `docs/benchmarks/fly-calibration/` by hand. The report names the commit it
    ran from, and a report from a working tree is not a result.
- **Physics is a separate backend.** `fly-physics/` runs FlyBody's MuJoCo
  model on the browser fly's plan, open loop, and never feeds back into
  `src/bethesda/fly/`. It never fetches FlyBody's GPL figshare release and
  imports FlyBody only from a checkout verified against `flybody.source.json`.
  Every departure from `template_task` is a named option its results record.
  A change to the fly's gait, pose or body changes the traces: rerun the whole
  matrix from a clean commit and commit it; never edit a result or its README.
- **One gate.** Every command passes `validateCommand`. Another controller is a
  `FlyNeuralAdapter`, never a second path to the body.
- **Read-only toward the city.** The fly is not a recorded command and not in
  the city's state hash; `cityFly.test.ts` compares the hash with and without
  it. The city must never read the fly.
- **The wind is the city's, and holds no state.** `fly/weather.ts` is a pure
  function of the city's seed, its clock and its storms, read only by the
  fly's Bethesda world (`BethesdaFlyWorld.wind`): the same wind at a city time
  in the browser and in the headless life, however the fly's advance is
  split. Never give it state, a random stream or a reader in the city. A world
  without `wind` has still air and its fly draws nothing for it, so the
  arenas, and every pilot, are untouched by it.
- **People see the fly; the city never does.** `fly/people.ts` is a layer
  stepped with the fly: the pedestrians near it see it through a bounded
  model of human sight, notice it, follow it and sometimes swat, and the fly
  sees their hands as moving things. The city simulator never reads it, and
  its pedestrians walk on as the simulator moves them; only the renderer
  reads it, to turn a head and draw an arm. Its numbers follow the fly's
  rules: published values with a DOI, model values named as model choices.
- **It touches what is drawn.** Street furniture, trees, and the rooftop units
  and awnings on buildings are placed and sized only in
  `src/bethesda/furniture.ts`, which the city builder and the fly's world both
  read (`detailedBuildings` lives there too; `detail.ts` re-exports it). A drawn
  item the fly should touch goes there and into `fly/bethesdaWorld.ts`.
- **One fly.** No second drawn fly in the city or the lab, and no swarm.
- **Versioned behaviour, fingerprinted code.**
  - A behaviour or parameter change in `src/bethesda/fly/` bumps `FLY_VERSION`.
  - Any change to code the experiments run changes the fly's source digest
    (`src/rain/scientific/flySource.ts`, generated; `flySourceDigest.ts` lists
    what it covers). That code includes the fly's simulation modules,
    `fly/arena.ts`, the rig in `src/rain/scientific/fly.ts`, and the fly
    section of `scientificProtocol.ts`.
  - Regenerate the digest with `npm run rain:fly:source`. The build, the tests
    and every `rain:fly` mode except `--verify` refuse a stale one.
  - After a change to code the experiments run, run
    `npm run rain:fly -- --pilot --check`. If it fails because what the fly
    does in the arenas changed, run `npm run rain:fly -- --pilot` and re-size
    the demonstrations from what it writes. Never edit a pilot file, a
    demonstration threshold or a pilot-sized host minimum by hand.
    The check is exact only on the platform the pilots were recorded on
    (Windows on ARM64, Node 24.19.0): platform `Math` rounds differently on
    Linux, and on Linux arm64 no pilot reproduces
    (`docs/research/echo-replay/README.md`). A failure elsewhere says nothing
    about the archive; never re-record pilots to make another platform pass.
  - Commit, then run `npm run rain:fly:demo` from the clean commit. A dirty tree
    makes development records, which the registry never admits.
  - Older records stay in the archive. They are listed as made by other code,
    or as legacy for those from before the integrity rules. Never rewrite or
    delete one.
  - `docs/benchmarks/fly-behavior/renderings.json` pins the SHA-256 of every
    record's report and summary. `npm run rain:fly` adds a folder's pins when
    it writes the folder, and `--verify` checks the folder against them,
    because later code renders those files otherwise. Never write, change or
    remove a pin by hand.
- **The host draws the seeds and a person authorizes.**
  - A design gives a seed count, never seeds. The host draws the seeds after
    preregistration, from the receipt and a random nonce held in the
    authorization. A plan is authorized once and run once.
  - `--execute-reviewed` runs only at a terminal and asks the person there.
  - Only the demonstration's own scripted designs are authorized by a script,
    as `Scripted.DemoOperator`.
  - Never add a path that lets a design, a model or a script choose seeds or
    stand in for a person's authorization.
  - Pilots size, they never decide. They run only on the public pilot seeds
    (`FLY_PILOT_SEEDS`), which authorization never draws and execution refuses.
    A pilot is never preregistered, authorized or admitted, and its seeds never
    feed an archived run. Every pilot-sized number in `flyExample.ts` and
    `FLY_METRICS` traces to a file in `docs/benchmarks/fly-pilots/`, and
    `fly.test.ts` checks it.

### Project ECHO (`src/bethesda/fly/echo/`)

The fly's computational self-model, its ablations and their five R.A.I.N.
protocols. Read `docs/PROJECT_ECHO.md` first. Outside `echo/` it adds the
body's opt-in hooks (`fly/perturbation.ts`, `fly/selfMotion.ts`), the rig
`src/rain/scientific/flyEcho.ts` and its report `flyEchoReport.ts`,
`scripts/echo-develop.ts`, `scripts/echo-evaluate.ts`,
`docs/benchmarks/fly-echo/`, the panel's `fly/SelfModelPanel.tsx`, the
`controller` option of `CityFly` and `HeadlessBethesdaLife`, and the
`echo_*` protocols, metrics and blocks of the fly backend. The rule it exists
to keep: **the fly may know only what it can sense; the experimenter knows the
cause.**

- **One door in.** The self-model reads `SelfModelView` (`echo/view.ts`) and
  nothing else: never the body's position, velocity or heading, the world,
  the landing sites or a perturbation. `echo.test.ts` scans the modules and
  scrambles every privileged field of recorded inputs; both must keep
  passing. A new input is a field of the view that the fly could sense.
- **Perturbations are the experimenter's.** They are applied by the body and
  the self-motion sense, labelled with a cause for scoring, and never handed
  to a decision maker. The hooks are opt-in, so the default fly stays byte
  for byte what it was: `npm run rain:fly -- --pilot --check` must keep
  reproducing every kept pilot.
- **Development and evaluation never mix.** The self-model is tuned on
  `ECHO_DEVELOPMENT_CONDITIONS`, the open arena and the development seeds only
  (`scripts/echo-develop.ts`). Registered blocks run
  `ECHO_EVALUATION_CONDITIONS` in the held-out arena, whose bands exclude the
  development values (a test checks). A change made after seeing a held-out
  result is disclosed in `docs/PROJECT_ECHO.md` and the evaluation is run
  again; never tune silently on held-out data. In the city, develop on other
  city seeds (`docs/PROJECT_ECHO.md` lists them) and keep the default city
  (393977) for reporting.
- **Every number is a model choice, and versioned.** `ECHO_PARAMS` are fixed
  `model` values. Changing one, or anything the self-model does, bumps
  `ECHO_VERSION`; then rerun the pilots, the evaluation report
  (`node scripts/run-ts.mjs scripts/echo-evaluate.ts` from a clean commit;
  `--check` reproduces it) and the demonstrations, and commit what they write.
  Never edit `docs/benchmarks/fly-echo/` by hand.
- **One gate, still.** ECHO is a `FlyNeuralAdapter` over the reduced-order
  controller; every command it gives passes `validateCommand`, and the
  `reactive` variant must run step for step as the reduced-order controller.
- **A restored self-model is not the same fly.** A checkpoint
  (`echo-checkpoint/v1`) holds the self-model only; restore refuses another
  version, variant or byte, and every replacement is recorded in the
  adapter's state. Choosing ECHO in the city places a new fly. Never present
  either as the same persistent individual.
  The dedicated `scripts/bethesda-life-upgrade-echo.ts`,
  `scripts/bethesda-life-continue-echo.ts` and
  `scripts/bethesda-life-continue-organism.ts` are a different path: each
  appends a verified continuation checkpoint to the original birth and
  history (the engine's, the self-model's from v2 to v3, then the organism's
  additions beside it). Never replace them with the panel's new-fly path or
  `--create`. An `ECHO_VERSION` bump that changes the self-model's state
  needs its own recorded continuation for the deployed individual, from
  whatever kind it is then (`src/bethesda/life/echoUpgrade.ts`, then
  `organism.ts` and `organismContinuation.ts`).
- **The panel reads; the fly decides.** `SelfModelPanel.tsx` reads the
  adapter's state and calls nothing that changes it, and keeps the fly's
  estimates apart from ground truth only researchers see.
- **Functional words only.** Say the fly maintains and updates a model of its
  own sensorimotor capabilities. Never write, generate or display a
  first-person claim of awareness, and never present a result as evidence of
  consciousness.

### The connectome research backend (`fly-neural/`)

Computational Neural Research on the FlyWire connectome: Shiu et al. 2024's
leaky integrate-and-fire model on FlyWire v783, reproductions of their
experiments, and an offline shadow of a research fly. Read
`docs/ECHO_CONNECTOME.md` and `fly-neural/README.md` first. Outside
`fly-neural/` it adds `scripts/echo-neural-shadow.ts` (with its test),
`scripts/echo-neural-plasticity.ts`, `docs/benchmarks/fly-neural/`,
`docs/NEURAL_INTEGRATOR_PERFORMANCE.md`, its entries in `NOTICE`, the `.fly-neural/` and `fly-neural/*.egg-info/` lines of
`.gitignore`, the `.fly-neural/**` line of `eslint.config.js` and its lines in
`.prettierignore`.

- **Never the original fly.** Nothing here reads or writes the deployed
  individual, its store, checkpoints or backups, and nothing in `src/` or
  `deploy/` imports the backend (tests in both languages check). The
  recorder builds a new research subject from a seed in a research world and
  imports no store, checkpoint, continuation or life module; it refuses a
  host with the production directories. `neural-experimental` runs only on
  such a subject; never give the model a channel to the deployed fly, and
  never present a research subject as its continuation.
- **No dataset in the repository.** FlyWire's release, the annotations and
  Shiu et al.'s files are fetched into `$FLY_NEURAL_DATA` on explicit
  acceptance of their terms and verified by SHA-256 (`sources.py`); never
  commit them or anything that reconstructs them. FlyWire data are treated as
  CC BY-NC 4.0, so the results in `docs/benchmarks/fly-neural/` carry those
  terms (its `LICENSE.md`). Shiu et al.'s code is run from the cache, never
  copied. Only `acquire.py` touches the network.
- **Sensable inputs only.** `sensory.observation` refuses any field but
  looming size, expansion and bearing, airflow, food odour, food contact
  (a boolean) and, for `whole-brain/v2` only, the object on the eye as a
  small moving thing (size, angular speed, bearing). Never pass the looming
  object's id, kind or distance, ECHO's giant-fiber proxy, the fly's
  position or heading, sites or landmarks. The small-object eye
  (`SmallObjectEye` in `scripts/echo-neural-shadow.ts`) follows an object by
  its bearing alone, never by its id.
- **Mappings are versioned.** `v1` stays byte for byte what the sealed shadow
  results used; `whole-brain/v2` (more descending readouts over a trailing
  window, the small-object channel) runs only for `neural-experimental`
  research subjects and is named in every header and ready line. A change to
  a channel or a readout is a new mapping, never an edit to an old one. Each
  population cites the paper that identified its cell type, and each rule's
  constants are marked as ours (`WHOLE_BRAIN_RULES`). `brain-and-cord/v3`
  runs only on the BANC v888 connectome (`banc-v888-predicted-nt`) and v1/v2
  only on FAFB v783 (`MAPPING_DATASET`; `Mapper` refuses the other); its
  motor readouts (`jump`, `motor`) are reported and decide nothing until a
  frozen protocol says otherwise (`BRAIN_AND_CORD_RULES`).
- **Pre-registered, and reported as run.** `fly-neural/experiments/*.json`
  fix conditions, seeds and criteria before a run; their bytes are hashed into
  each result. Dev seeds may run while code changes; held-out seeds run once,
  from a clean commit, and are reported whatever they show. Never change a
  criterion after seeing a result, never edit a result, and never present a
  control wiring (shuffled, rewired, random) as the connectome.
- **The integrator answers to Brian 2.** `tests/data/brian2_conformance.json`
  is Brian 2 running Shiu et al.'s unmodified `model.py` on synthetic
  networks; `test_lif.py` requires the same spikes, step for step. A change
  to `lif.py` keeps it passing; regenerate the fixture only with
  `reference/shiu_brian2.py conformance`. A change made for speed also
  answers to the code it replaces: `perf/integrator_check.py equivalence`
  must find every spike, readout and checkpoint array identical to the
  previous `lif.py`, byte for byte, on real connectomes
  (`docs/NEURAL_INTEGRATOR_PERFORMANCE.md`). Anything less is a change to
  the model's arithmetic, a separate experiment, not a speed-up.
- **No claim beyond the model.** It is a two-sign spiking network with one
  weight per synapse, no neuromodulation, gap junctions or morphology; on
  FAFB no ventral nerve cord, and on BANC the cord's chemical synapses only.
  Never call it the fly's nervous system or brain emulation, and never
  describe experience or awareness.

- **Codex is a reference layer** (`fly_neural/codex.py`). FAFB v783 and BANC
  v888 are different animals: never pool their neurons or edges into one
  graph (`Tables` refuses `+`; `compare` sets two summaries side by side).
  Codex asks a person to sign in and accept its terms, so nothing here
  downloads from it: a person downloads the tables and `codex pin` records
  their sizes, hashes, the terms quoted and the citation; every load
  re-hashes. Never type a hash, a licence or a citation for BANC that no pin
  recorded, never commit Codex tables or reports derived from them unless
  their terms allow it (reports default to `.fly-neural/codex/`), and never
  adjust a stated count to match a loaded one: `check_counts` reports the
  difference. Codex structure is not dynamics; evaluate it before any
  simulation uses it.
- **BANC in the simulator** (`fly_neural/banc.py`). The operator's pin of
  2026-10-31 (CC BY 4.0) is reviewed into `REVIEWED`; the import and the
  `banc_*` populations read only those bytes, and a new export needs its own
  review. Populations name their dataset and `resolve` refuses another
  dataset's connectome. BANC results go to `docs/benchmarks/fly-neural/banc/`
  under BANC's terms (its `LICENSE.md`), never beside the FlyWire results.
  A protocol may fix `w_syn_mV` (a free parameter of the published model);
  state the rule that chose it in the file before any run with it.

### First contact (`src/bethesda/firstContact/`) and neural augmentation (`src/bethesda/augmentation/`)

Research-only frameworks for an eventual encounter between Eva and ECHO, and
for research modules beside a fly's controller. Read `docs/FIRST_CONTACT.md`
and `docs/EVA_ECHO_AUDIT.md` first. Outside these folders they add
`scripts/first-contact-evaluate.ts`, `scripts/first-contact-observe.ts`,
`scripts/first-contact-familiarity.ts` and `scripts/first-contact-garden.ts`
(each with a `-worker.mjs`), `scripts/eva-parity.py`,
`scripts/eva-restore-check.py` (with `scripts/test_eva_restore_check.py`),
`scripts/first-contact-copy-originals.sh`, `scripts/first-contact-twins.ts`,
`scripts/augmentation-evaluate.ts`, `docs/benchmarks/first-contact/`,
`docs/benchmarks/fly-augmentation/`, the two documents above and the
`.first-contact/` line of `.gitignore`. The rule they exist to keep: **the
originals are observed, never touched; experiments run on research subjects.**

- **Copies of the originals are the owner's to take.**
  `scripts/first-contact-copy-originals.sh` (Stage 4, step 2) is run by the
  owner, never from a session; its copies stay outside the repository. A
  copy is checked without stepping it (`scripts/eva-restore-check.py`; the
  headless runner's `--check` from the release the archive names): a copy
  that stepped forward would be a second individual, not a backup.
- **A twin is someone new, made once.** `scripts/first-contact-twins.ts`
  (Stage 4, step 3) makes a research twin from those copies, on the laptop:
  a new id (`research-eva-twin-…`; for ECHO, `twinCheckpoint`'s individual,
  labelled `research-echo-twin-…`) from a recorded nonce, with its parentage.
  Eva's is made only if the port first continues her copy for a simulated
  day exactly as her own service does (`eva-parity.py from-copy`). Twins and
  copies stay outside the repository. Re-derive a recorded twin with
  `check-eva`/`check-echo` instead of making another; never present a twin as
  Eva or ECHO, and never step a copy under their ids. ECHO's era history
  refuses a durable store that begins in the plasticity era, so ECHO's twin
  is its sealed checkpoint; that rule is ECHO's engine's and is not changed
  for research.
- **Never an original.** Every subject, bridge endpoint, authorization and
  augmented adapter passes `refuseOriginal` (`originals.ts`), which refuses
  Eva's and ECHO's ids, their printed prefixes and anything containing them;
  scripts call `refuseProductionHost` before writing. The ids in
  `originals.ts` are copied from files that already record them and a test
  reads those files. Research subject ids start with `research-`.
- **Nothing in production imports this code.** `isolation.test.ts` scans the
  life, the fly, the garden, routes, components, `src/lib`, `server/`, `api/`,
  `deploy/` and the deployment scripts, and checks that the fly's experiment
  digest does not reach it. Never wire either folder into a runner, a page or
  a deployment without the separate authorization `docs/FIRST_CONTACT.md`
  (Stage 4) describes.
- **Observation stays observation.** `joint.ts` and the observe script make
  GET requests to the two public endpoints only, at the rates the originals'
  own pages use. Identity is pinned; observed, interpolated, held and
  unavailable stay apart; nothing is extrapolated; and a representation of
  one fly for the other is computed beside both lives and delivered to
  neither.
- **The other fly is only seen.** A bridged world (`bridge.ts`) adds the other
  fly as a moving thing its own eyes must find, and answers every other
  question as the wrapped world does; with nothing delivered it steps byte
  for byte as the bare world (a test). Only `ForeignPercept` (centre and
  radius) crosses: never an id, kind, velocity, mode, controller, memory or
  state. Deliveries happen only while `EncounterClock` verifies both subjects
  in step; the channel interpolates between delivered samples and never
  extrapolates or crosses a refused jump.
- **In the commons the other is a body** (`commons/`). Two research subjects
  share one world and one clock: each is solid to the other, seen by the
  other's own eyes, and felt at contact range with a sample of its surface
  chemistry (`TouchSample`: time, bearing, chemistry; never an id, name,
  mode or memory). A lone occupant steps exactly as in its bare world (a
  test). New senses live in research adapters at the organism's `shape()`
  hook (`social.ts`), never in `src/bethesda/fly/`, so the fly's source
  digest and pilots are untouched. Published parameters carry a DOI and a
  verbatim quote; the memory is synaptic weights only, never a list of
  partners.
- **Eva's port runs research gardens only** (`eva/`). It is matched step for
  step against her Python (`deploy/garden/service/`) by the parity fixtures;
  `EvaGarden.birth` and `restore` refuse any id that is not a research id.
  Its research seams (`perceive`, `obstruct`) must leave her byte for byte
  unchanged when absent (a test). Never point it at her database or service.
- **Do not script.** Partners' motion is their own recorded flight; subjects'
  responses are their unchanged controllers'. Never add a rule that makes a
  subject recognize, befriend or avoid another, and never word a result as
  social learning unless a frozen protocol's controls support it.
- **Research modules come in from outside.** `researchSubject` and
  `runSession` take an optional adapter factory that replaces the spec's
  controller (the frozen studies never pass one, and a test checks a session
  without one is unchanged). The whole-brain subject
  (`scripts/first-contact-whole-brain.ts`, the connectome model through
  `scripts/fly-neural-sync.ts`) is built in `scripts/`, so nothing under
  `src/` names the connectome backend. Its runs are demonstrations unless a
  frozen protocol says otherwise.
- **Protocols are frozen; held-out seeds run once.** The JSON files in
  `firstContact/protocols/` and `augmentation/protocols/` are hashed into
  every result. Change a criterion only in a new protocol file. Run the
  evaluation scripts from a clean checkout (each study in a worktree of its
  own, since a run writes its result into the tree) and commit what they
  write; `--check` reproduces each file byte for byte on the platform it ran
  on. A change made after seeing a held-out result is disclosed in
  `docs/FIRST_CONTACT.md` and the phase is run again. Never edit
  `docs/benchmarks/first-contact/` or `docs/benchmarks/fly-augmentation/` by
  hand.
- **The controller stays authoritative.** `AugmentedAdapter` in observe and
  advise presents the wrapped controller's descriptor and state and returns
  its commands unchanged (a test compares state hashes for every controller
  kind). Advise needs a held-out validation that clears `ADVICE_CRITERIA`;
  experimental hybrid also needs a `HybridAuthorization` naming a disposable
  research subject and the modes it may initiate, and is never a default.
  Advisors read only `AdvisorView`; a new field there must be something the
  fly can sense.

### Individual continuity (`src/bethesda/life/`)

The headless life, its durable checkpoints, and the individuality studies.
Read `docs/INDIVIDUAL_CONTINUITY.md` and `docs/BETHESDA_CONTINUOUS_LIFE.md`
first. Outside `src/bethesda/` it adds `scripts/bethesda-life-headless.ts`,
`scripts/bethesda-life-observer.ts`, `deploy/bethesda-life/`,
`scripts/bethesda-life-watch.ts`, `scripts/bethesda-life-ledger.ts`,
`scripts/bethesda-life-replay.ts`, `.github/workflows/bethesda-life-watch.yml`,
`.github/workflows/bethesda-life-replay.yml`, the `live-fly-ledger` branch,
`scripts/individuality-evaluate.ts`, `scripts/mushroom-body-evaluate.ts`,
`docs/benchmarks/fly-individuality/`, `docs/benchmarks/fly-mushroom-body/`,
and `streamPosition`/`seekStream` in `src/lib/noise.ts`. The rule it exists
to keep: **a restored life is the same individual only because it is
verified to be; a copy is always someone else.**

- **Snapshot the graph, not a summary.** `snapshot.ts` records everything
  reachable from the life's root and restores it in place into a life
  rebuilt from its genesis. New state needs no serializer, but it must be
  plain data, arrays, maps, sets, typed arrays, class instances or
  `mulberry32` streams. State held only inside a closure (other than a
  stream's position) is invisible to it: never add any. Every random stream
  goes through `mulberry32`, whose position the snapshot reads without
  drawing, so the hook changes no outcome (the pilots reproduce).
- **The graph editor's bytes are recorded.** Every continuation's projection
  digest goes through `Graph.import`/`canonical()` (`echoUpgrade.ts`) and is
  compared with digests sealed into checkpoints. `graphEditor.test.ts` keeps
  the plain definition (deep-clone each node, then rebase it) and holds the
  fast code to it byte for byte; make either faster, never different.
- **Never trust a restore.** `restoreLife` re-snapshots and compares bytes and
  the state hash; the tests step restored lives beside uninterrupted ones in
  flight, landing, grooming, feeding and the city with both controllers. A
  mismatch or a corrupt store stops; nothing starts in its place.
- **Identity is a birth.** An individual is its kind, genesis and a
  host-drawn birth nonce; `twinCheckpoint` starts someone new with its
  parentage recorded. Never reuse an individual id for a copy, never commit
  one individual's checkpoint into another's store, and never merge a fork.
- **One writer.** Commits go through `LifeStore` under the epoch-fenced lease;
  never write a store's files any other way, and never edit or prune a
  checkpoint by hand (compaction drops old graphs and keeps every header).
- **Outages are gaps.** A resumed life records a `gap` event and computes no
  catch-up ticks; never claim ticks that were not computed.
- **Watching changes nothing.** An observation (`observation.ts`) is made by
  reading the life only, and written beside it, never into a checkpoint;
  `observation.test.ts` steps a life observed every tick beside an unwatched
  one. The observer (`observer.ts`) reads that file and nothing else: it
  never opens the store, ticks, steps or restores, and serves no observation
  it could not validate. A viewer shows the witness's status (live, stale or
  unavailable) and never puts a fly of its own in the shared fly's place.
  The runner takes the observation's path from `BETHESDA_LIFE_OBSERVE`, not
  an argument, so the unit still starts a release from before it.
- **The watcher reads only what anyone may.** `watch.ts` judges the deployed
  life from the public witness and the backup's record (`/v1/backup`, which
  `backup.sh` writes and Caddy serves); its workflow pins the deployed
  individual. Never give it a secret or a way onto the machine, and never
  loosen a threshold to quiet an alert: find out why it fires. The off-site
  URL is a credential that stays in `/etc/bethesda-life/offsite.env` on the
  VM and never enters the repository, a record or a log.
- **The ledger is append-only.** `ledger.ts` anchors each verified
  checkpoint on the `live-fly-ledger` branch so that history can be checked
  later. Never edit, remove or reorder a line, never force-push or delete
  the branch, and never "fix" a contradicted line: it is the record of a
  rewrite or a restore.
- **Watching leaves no trace.** A checkpoint seals the whole graph, lookup caches
  included, and a replay can only reproduce a seal if nothing unrecorded moved them.
  Anything that reads the world for an observer goes through `untraced` in `headless.ts`.
  `replay.test.ts` seals a watched life beside an unwatched one, and they must match,
  also watched while it flies in wind: a read that only runs in flight (the velocity
  over the ground adds the wind) once escaped `untraced` and left the deployed fly's
  seals irreproducible (issue 162).
- **A replay never touches the fly.** `replay.ts` restores a checkpoint in
  memory, with no lease and no writes, on a machine that is not the VM, so it
  cannot fork the individual. Only `LIVE_FLY_BACKUP_READ_URL` lets the workflow
  read the bucket: it is read-only, a credential, and is passed to one step that
  downloads, never to the release's code, a record or a log. `/v1/backup` is
  untrusted: it reaches a shell only through `replayPlan.ts`. Never loosen what
  counts as a match, add to the caches `replay.ts` excepts by name, re-run until a
  line passes, or edit `replays.jsonl`: a failed replay is a finding, and it stays.
- **`/live` only watches.** The Worlds menu and the arrival link to it as ECHO.
  It follows the observer's stream (`src/bethesda/live/witnessFeed.ts`) and only interpolates between
  two observations it received; it never extrapolates, steps or predicts the
  fly, and draws none when there is no observation. What it says instead is in
  `absence.ts`. It carries the Worlds menu; a layer chosen there reaches
  `AnomalyGate` through `src/lib/worldRequest.ts`, in memory, so no URL opens one.
- **Exogenous inputs are life events.** Anything that changes a life other
  than its genesis is an event recorded in the checkpoint that follows it,
  so a life can be re-lived from its record. The city's headless life takes
  none in its ordinary runner. An explicit engine migration is recorded as
  an `engine-upgrade` event, preserving the birth, genesis and parent link;
  reproduction across that boundary requires both engine releases and the
  migration. Historical header verification never permits restoring an old
  graph on a mismatched engine.
- **The organism adds and never resets** (`organism.ts`,
  `organismContinuation.ts`). It puts an innate mushroom body, olfactory
  navigation and recoverable physiology beside the deployed v3 adapter's own
  controller and self-model, and the one way the deployed individual becomes
  one is the recorded continuation, whose projection (`organismProjection`)
  must give back the v3 graph's digest. Maintenance restores energy, water
  and tissue variables only: never let it touch synapses, places, the
  self-model or identity, and keep its artificial supply metered apart from
  food (`maintenanceJ`). Every command still passes the body's gate; the
  physiology gate only rests a perched fly, and olfaction only modulates a
  walk the body already allows. The archive is part of the life: the runner
  commits it with its checkpoints, and a full archive stops the clock rather
  than drop a record. Add a later component the same way: declared
  additions, a projection that removes them, a recorded continuation, and
  the old release kept for replay (`install.sh` keeps every `*_SOURCE`
  release and any commit in `/opt/bethesda-life/pinned`).
- **A new fly version reaches a deployed individual only by a recorded
  continuation** (`physicsRepair.ts`). A fly's hash names its version, so an
  older checkpoint is refused rather than run under new physics.
  `ORGANISM_LIFE` is the current era and `ORGANISM_V1_LIFE` freezes the organism
  on `digital-fly/8`; a frozen era's versions never follow `FLY_VERSION`. The
  repair changes one leaf and moves nothing: a body moved under its name is a
  refused checkpoint, never a quiet fix. A surface stops a body going in, never
  one coming out (`sweep` in `fly/world.ts`), so a restored body that is inside
  a solid can leave. Report that as the repaired physics, not as the fly
  learning or finding its way ([`docs/ECHO_COLLISION.md`](docs/ECHO_COLLISION.md)).
- **The individuality report is generated.** After a change to the fly, the
  controller or `individuality.ts`, bump `INDIVIDUALITY_VERSION` if the
  study's design changed, then run
  `node scripts/run-ts.mjs scripts/individuality-evaluate.ts` from a clean
  commit and commit what it writes (`--check` reproduces it). Never edit
  `docs/benchmarks/fly-individuality/` by hand. It is a seeded study, not a
  registered R.A.I.N. experiment: never word it as one. Study C
  (`mushroomBodyStudy.ts`, `scripts/mushroom-body-evaluate.ts`,
  `docs/benchmarks/fly-mushroom-body/`) follows the same rules, and also
  after a change to `fly/mushroomBody/`; bump `MUSHROOM_BODY_STUDY` if its
  design changed. It was designed after a pilot: never call its contrasts
  preregistered.
- **A controller that is not the reduced-order one stays off its graph.** A
  yard life's controller kind and a navigator's `PlaceValuation` are kept in
  `WeakMap`s beside the objects, so a reduced-order life's checkpoint keeps
  the bytes it had before they existed (Study A records them, and stores
  written before must restore). Keep it that way for any new option.
- **Functional words only**, as for ECHO: the fly remembers where it fed and
  acts on it. Never present continuity or a distinct history as evidence of a
  self, awareness or consciousness.
- **Embodied plasticity continues the original; it never restarts it.**
  `PLASTICITY_LIFE` (`plasticOrganism.ts`) is entered only by
  `continueWithPlasticity` from an organism checkpoint written by the pinned
  release (`PLASTICITY_CONTINUATION_SOURCE`), in shadow mode, at the same tick,
  with `plasticityProjection` reproducing the source graph digest. Mode changes
  are `changePlasticityPolicy` checkpoints, forward only: to turn it off, go
  to `disabled`, never to an older engine or checkpoint. Shadow mode must stay
  behaviour-identical to the organism (`plasticityContinuation.test.ts` compares
  them for 1,200 ticks); a change that breaks that is a change to the live fly.
  The study (`src/bethesda/plasticity/`, `scripts/echo-plasticity-evaluate.ts`,
  `docs/benchmarks/echo-plasticity/`) runs research flies only and nothing
  deployed imports it (`scope.test.ts`); its reports are generated, never edited.
  Eva's counterpart lives in `deploy/garden/service/`: her live files byte for
  byte (`MANIFEST.json`), and a patched `server.py` whose added lines all end
  `# eva-plasticity` so removing them restores her original. Keep both
  properties, and never let the extension write her state or database. Procedures
  and the record: `docs/EVA_ECHO_ACTIVATION.md`. Both originals run it in active
  mode since 2026-11-07 (ECHO entered at checkpoint 3554 on release `5cc5035`,
  active from policy checkpoint 3561). ECHO's
  store now refuses `e458f7c` and every older release, so a new ECHO release
  must keep `PLASTICITY_LIFE` restorable. Eva's off switch is removing
  `/etc/systemd/system/bethesda-fly.service.d/plasticity.conf`, done by the owner.

### Adaptation and continuity benchmarks (`src/bethesda/adaptation/`)

Thirteen benchmarks for one question: can Eva and ECHO adapt measurably while
keeping their individual histories across updates and restarts. Read
`docs/ECHO_ADAPTATION_CONTINUITY.md` first. Outside the folder it adds
`scripts/echo-adaptation-evaluate.ts` and `docs/benchmarks/echo-adaptation/`.

- **The benchmarks are fixed.** `benchmarks.ts` holds every pass rule, both
  splits' seeds and the comparison rule, committed before any result. Changing
  one after a result exists makes that result development: bump
  `ADAPTATION_SUITE`, say why, use new seeds. Never relax a rule to turn a fail
  into a pass; a fail is a finding.
- **Research flies are never the original.** They are born from the suite's seeds
  in the deployed configuration and never touch a store. An improvement is an
  added release (`update.ts`): declared additions beside `OrganismAdapter`, a
  projection that removes them and returns the parent's digest, a recorded
  continuation. Never change the deployed controller to make a benchmark pass.
- **The originals are only read.** `originals.ts` judges what their public
  witnesses and the ledger branch show, recorded with
  `scripts/first-contact-observe.ts` (GET only). What that cannot decide is
  `untestable`, never a pass. Nothing may be done to Eva or ECHO for this suite.
- **The held-out split is spent.** It ran once for the `evidence` release. A later
  improvement needs new held-out seeds, fixed before it runs.
- **The report is generated.** Run flies from a clean commit
  (`run`, then `collect`), commit the records, then `report` from that clean
  commit and commit what it writes. `adaptation.test.ts` checks in CI that the
  README and summary still follow from the records byte for byte; never edit the
  folder by hand. `scope.test.ts` keeps the suite to what its benchmarks need, and
  `isolation.test.ts` keeps production from importing it.

### The ECHO Intelligence Metrology Bench (`src/bethesda/metrology/`)

An instrument that measures whether a controller change improves adaptive
behaviour, and where it does not. Read `docs/ECHO_INTELLIGENCE_METROLOGY.md`
first. Outside the folder it adds `scripts/echo-metrology.ts`,
`scripts/echo-metrology-connectome.ts` (with its test),
`docs/ECHO_INTELLIGENCE_METROLOGY.md`, `docs/benchmarks/echo-metrology/` (and
its `.prettierignore` line), the `echo:metrology` script, the unlisted
`/metrology` page (`src/routes/metrology.tsx`, its `tools/a11y.mjs` entry, its
entry in `src/lib/pageMeta.ts` and its line in `routeTree.gen.ts`), two names in
`src/bethesda/plasticity/scope.test.ts`, claim 25 in `docs/RESEARCH_CLAIMS.md`,
a row in README section 04 and one in `docs/README.md`.

- **A protocol is frozen before its held-out run.** `protocols/*.json` holds the
  conditions, endpoints, minimum meaningful effects (each with the rule that set
  it), analysis and decision rules; held-out seeds come from its digest. Any
  change makes a new protocol id with new seeds. Never edit a protocol, an
  endpoint or a δ after its held-out records exist, and never relax a rule to
  turn a verdict into a pass: INCONCLUSIVE and NO_DEMONSTRATED_IMPROVEMENT are
  findings.
- **Real controllers, research subjects.** Controllers are the deployed ones
  (`controllers.ts`); subjects are `research-eimb-…`, refused if they name an
  original. The library imports no store, file, network or clock
  (`scope.test.ts`); nothing deployed imports it. No result promotes anything to
  Eva or ECHO.
- **Archives are generated and verified.** Run held-out splits from a clean
  commit (`run` writes a provenance sidecar; `collect` refuses records from other
  code), then `report`, then `verify --replay K --write` on the platform that made
  the records, and commit what each step writes. `archives.test.ts` re-verifies
  every archive in CI; a change to `analysis.ts` or `report.ts` that changes a
  committed summary or report fails it, by design: re-render with `report` from
  the unchanged records, re-verify, and say so in the commit. Never edit the
  folder by hand, and never re-run a spent held-out split.
- **The research view shows only what the browser can check.** `view/` re-hashes
  an archive's summary and protocol against its manifest and requires a
  VERIFIED verification of that manifest (`archiveGate.ts`); otherwise it shows
  the reasons and no numbers. It imports bench modules as types only, so no
  simulation reaches the browser (`scope.test.ts`). Green means a criterion
  passed, nothing else; every chart has its table.
- **The connectome adapter stays in `scripts/`.** Nothing under `src/` may name
  that backend (`scripts/echo-neural-shadow.test.ts`). It reads sealed results,
  runs nothing, and never gives a behavioural verdict.

### The research compound eye (`src/bethesda/vision/`)

An image-forming eye for research flies: ommatidial lattices, optics, adapting
photoreceptors, Hassenstein–Reichardt detectors and LPLC2-like looming units,
and `EyeAdapter`, which puts it in front of a decision maker. Read
`docs/FLY_VISION.md` and `docs/PROJECT_GENESIS.md` first. Outside the folder it
adds `scripts/vision-looming-evaluate.ts`, `scripts/vision-looming-report.ts`,
`scripts/vision-cost.ts`, `docs/benchmarks/fly-vision/`, the two documents,
the `.fly-vision/` line of `.gitignore`, its lines in `.prettierignore` and its
pattern in `firstContact/isolation.test.ts`.

- **Never an original, never production.** `EyeAdapter` refuses any subject
  that is not `research-…` or that names an original (`refuseOriginal`), and
  nothing in production imports the folder (the isolation test). It is not
  part of the fly's simulation: it imports the fly, the fly never imports it,
  and the fly's source digest does not cover it. Do not wire it into
  `cityFly.ts`, the life, a page or a deployment.
- **The eye sees only its image.** The renderer is given the body's pose (a
  sensor must know where it is) and the world, and everything after it reads
  luminance only. Never pass an object's id, kind, distance or position past
  the renderer; the looming the eye reports has `distance` NaN.
- **Observe changes nothing; drive goes through the controller.** In observe
  mode the wrapped controller must run step for step as without the eye (a
  test compares state hashes). In drive mode only the frame's `looming` is
  replaced, and the wrapped controller's own reflex decides, through the gate.
- **Versioned, and old versions kept.** A change to what the eye computes
  bumps `VISION_VERSION` and adds an entry to `VISION_VERSIONS` beside the old
  ones, so every record still describes code that exists. Every number lives
  in `params.ts`, marked `published` with a source or `model`.
- **Protocols are frozen; held-out splits run once.** The JSON files in
  `protocols/` are hashed into every record. A change after a held-out run is a
  new protocol with a new held-out split; say why in it. Run `dev`, commit,
  then `heldout`, commit, then `report`, commit, each from a clean commit; the
  script refuses a held-out run whose development record came from other code.
  Never edit `docs/benchmarks/fly-vision/` by hand; `--check` reproduces each
  record on its platform at the commit it names.
- **The cache is exact.** The renderer reuses the static scene for an
  unchanged pose; a world whose static geometry changes sets
  `staticGeometryChanges`. Never add an approximation to it without a version
  bump and a battery of its own.

### The research ecology (`src/bethesda/ecology/`)

R.A.I.N. Genesis Stage A: a yard whose weather, soil water, fruit, nectar and
odour evolve on their own, and `EcologicalLife`, which puts a research fly in
it. Read `docs/RAIN_GENESIS.md` first. Outside the folder it adds
`scripts/ecology-reference.ts`, `docs/benchmarks/ecology/`, the document, the
`.fly-ecology/` line of `.gitignore`, its line in `.prettierignore` and its
pattern in `firstContact/isolation.test.ts`.

- **The world lives without the fly.** The weather is a pure function of the
  seed and time; every random draw is made on a fixed schedule, the same number
  each step whatever happened. Never make a draw, a rate or a placement depend
  on a fly, its needs or its position: nothing may put food near a fly.
- **A fly changes it only by recorded interactions.** `consume` and
  `inoculate`, gathered per second and applied at its end, are the only ways
  in; a bare ecosystem replayed from them must equal the fly's world (a test).
  A new effect of a fly is a new interaction kind with its own record, never a
  side channel.
- **Books close.** Sugar, soil water and odour each have books with every
  source and sink named; the tests hold their residuals to rounding. A new
  process adds its terms to the books it touches.
- **Model choices are named.** Every constant is in `params.ts` as `model`
  (or `published` with a source). Never describe the ecology as validated
  against a real one.
- **Mortal bodies are for disposable research subjects only.** `homeostasis.ts`
  can desiccate, overheat or starve a research fly, with no artificial
  maintenance; it never reaches Eva or ECHO, which cannot die. Its policies
  (`policy.ts`) read only what a fly could sense (its own water and body
  temperature, the humidity at its antennae, water under its feet, the light
  it sees), never yield the escape reflex, and change behaviour only through
  commands the gate checks. Never give them a place's coordinates.
- **Never an original, never production.** Subjects are `research-…`
  (`refuseOriginal`), nothing in production imports the folder, and the fly's
  simulation is not changed by it. Its records are written by the reference
  script from a clean commit; never edit `docs/benchmarks/ecology/` by hand.

### The R.A.I.N. Lab (`src/bethesda/rain/`) and its runtime (`src/rain/`)

A lab behind a door in the city, also reachable from the twin's Worlds menu, where R.A.I.N.'s four perspectives meet
and their hypotheses become experiments. Its research runtime lives in
`src/rain/` — the citation corpus and the bundled papers (`data/`), the offline
meeting engine and model meetings (`meeting/`), the bounded decision router
(`judgment/`) and the experiment registry (`experiments/`) — and is served
in-process by `server/rain/handler.ts`. It was ported from
`topherchris420/james_library` (see `docs/RAIN_MIGRATION.md`); read
`docs/RAIN_LAB_BETHESDA.md` before changing either directory. The rule they
exist to keep: **models propose; host code validates; the simulator determines
world state; recorded observations become evidence.**

- **The four perspectives are drawn from the vocabulary, never from a claim.**
  `figures.ts` builds James, Jasmine, Luca and Elena from the Godot client's
  `LOOKS` (`embodiment.ts`; Jasmine's dress is the lab's own, and says so
  there) as skinned meshes on the shared rig in
  `game/characters/rig.ts` — procedural, like everything else; a Blender or
  Godot export would be a binary asset. `figureMotion.ts` animates them from
  what the neutral event vocabulary says (whose turn is shown, where the
  meeting is) and nothing else: the client's tone presets, nods and
  celebration are deliberately not ported, because each reads as agreement or
  confidence, and `figures.test.ts` fails if the animator imports a record or
  names a verdict, confidence or tone. Feet are placed by the shared IK, so a
  planted foot must not slide (the test walks them). A skirt hangs from its
  own bones, which the animator swings clear of the legs; a skirt weighted to
  the thighs tents at every stride, and the test fails if a leg comes through
  Jasmine's on her walk to the table. Routes go through
  `routeInLab`, which collides with the same `blocked` as the visitor; never
  move a figure through a wall. Check a change by eye with
  `node tools/rain-figures.mjs` against the dev server.
- **R.A.I.N.'s resonance is a view, never a source.** The plate instrument in
  the Research Panel (`ResonanceFace.tsx`) is drawn from `resonance.ts`, whose
  `snapshotOf`/`resonanceView` read the lab store and keep no state, so there is
  no second state machine beside the runtime's. A new driver is another field
  read from the store — never a timer, a random number or a guess at what a
  model is doing — and the instrument receives only `read()` and an
  `onInspect` that navigates to the Research Panel, never the store, a client or
  a provider. Where a figure must be chosen it is a hash, which says
  nothing about meaning, and no figure is evidence. `resonance.test.ts` fails if
  deriving a view changes a case, a record, the registry or the city. The plate
  numerics in `chladni.ts` are the Vers3Dynamics Cymatics studio's (MIT, see
  `NOTICE`): keep its constants, or the figures stop being the studio's.
- **The lab holds the live city read-only.** Only `runner.ts` and `replay.ts`
  call a simulator's mutating methods, and only on simulators they built.
  `authority.test.ts` scans every lab module for `step`, `inject`, `accept`,
  `humanAction`, `movePlayer`, `setFocus` and writes to `paused`, and fails on
  any other caller. A new observation goes in `tools.ts` as a read; there is
  never a tool that acts.
- **The browser bundle takes only the runtime's pure modules.** The lab may
  import `src/rain/protocol.ts`, `experiments/evaluate.ts`,
  `judgment/routing.ts` (and its `contracts`, `calibration`, `sensitive`),
  `meeting/perspectives.ts`, `sha256.ts`, `text.ts`, `corpus.ts` and
  `mathematics/contracts.ts`; `authority.test.ts` fails on anything else. The
  corpus data, the SOUL files, the offline engine, model meetings, the
  registry, the mathematical substrate's index, indexer and search, and the
  runtime itself are server-side and reach the browser only as validated
  `rain-bethesda/v2` or `rain-mathematics/v1` answers.
- **No words are written here.** A meeting is a validated R.A.I.N. record —
  LIVE from `/api/rain/meeting` (a model meeting arrives later, through
  `/api/rain/meeting-status`) or the DEMO recording — staged through
  R.A.I.N.'s neutral events. Do not add a line a perspective says. The offline
  engine's text is R.A.I.N.'s script, ported word for word: `offline.test.ts`
  asserts the engine reproduces the DEMO recording, which R.A.I.N.'s own
  engine made, by id and by every word.
- **Say who wrote every word.** A meeting and each turn carry `generation`
  (`scripted` or `model`). A model meeting names its model and the runtime's
  `rain-session-artifact/v1` by SHA-256, and has no grade and no verdict,
  because the model meeting computes neither; a line the runtime's code adds —
  the closing line, the placeholder for an unusable answer
  (`meeting/perspectives.ts`) — is `scripted` even there. Never fill in the
  offline engine's analysis for a model meeting, and never label a model's turn
  as scripted or the reverse — `validateMeeting` refuses both.
- **A model's words only ever come back as text.** `meeting/model.ts` talks
  to an OpenAI-compatible server through `fetch` and nothing else; the runtime
  starts no subprocess but `git`, for its own revision. Nothing from a request
  but the question reaches a prompt, and nothing a model writes is ever run,
  opened, fetched or linked. Under `RAIN_MEETING_PRIVACY=local` (the default)
  `meeting/privacy.ts` refuses an endpoint that is not loopback or
  private-network before the runtime starts.
- **An answer R.A.I.N. did not act on is shown, never used.**
  `decision.attempts` keeps every engine the router consulted, with its
  probabilities as returned. A person may adopt a handed-back pick
  (`adoptSuggestion`: origin `human`, no `rain_decision`); the lab never opens
  a R.A.I.N. proposal R.A.I.N. did not make. Whether Jev may be asked is
  `RAIN_DECISION_MODE=jev` with `RAIN_DECISION_REMOTE_ALLOWED=true` in the
  server's environment — never a lab setting, never on by default, and never
  a path for the browser; `laya` and `cascade` are refused because the runtime
  carries no local checkpoint.
- **R.A.I.N. chooses; the host writes.** R.A.I.N. picks among `OPTIONS` in
  `session.ts`; the proposal is built from the option. A proposal is a closed
  `rain-bethesda-experiment/v2` object with ids from the vocabulary in
  `contracts.ts` — never a coordinate, command, code, URL or path. The scenario
  is compiled by the city's own compiler (`compileFor`) and must land on the
  expected mapped place. A hand-written proposal is a person's
  (`proposeByHand`): it may not claim R.A.I.N.'s or the DEMO's authorship.
- **Nothing runs without a human authorization bound to the digest.** The
  record is a local operator attestation with `identity_verified: false`; do
  not describe it as identity, and do not add a path to `runExperiment` that
  skips `preflight`. The one other authority `preflight` accepts is a standing
  one (`standing.ts`): a charter a person authorized by its digest, listing the
  exact design digests it covers, and the autonomy policy's admission of one
  definition under it. A record carries exactly one of the two.
- **LIVE never falls back to DEMO.** `client.ts` must not import the recording
  (a test asserts it). A failure is a typed failure shown as such.
- **The DEMO recording is re-recorded, never edited.**
  `scripts/export-rain-demo.ts` (`bun run rain:demo`) writes it and its
  manifest with the real time and hashes from a clean, committed checkout, and
  refuses a recording whose meeting id differs from the first recording's;
  `scripts/validate-bethesda.ts` fails when they disagree.
- **The corpus is imported, never edited.** `src/rain/data/` is written by
  `scripts/import-rain-source.ts` from a clean checkout of the source
  repository, with per-file hashes, the corpus fingerprint and the real import
  time in `source.json`; `validate-bethesda.ts` checks every hash. The same
  discovery rules (`corpus.ts`) decide what counts as a paper on import and at
  run time.
- **A revised paper goes beside the import, never into it.**
  `scripts/import-rain-revisions.ts` writes `data/revisions.json`: each revised
  paper with the PDF it was read from (SHA-256), the entry it replaces, its
  draft status and the limits of its reading copy. `currentCorpus.ts` lays those
  over `corpus.json`, and new meetings and research read the result. Anything
  recorded earlier is checked with `corpusDocumentsAt(<its fingerprint>)`; the
  DEMO, the evidence pilot and the literature review stay on the import. Never
  cite a revision at a `james_library` commit, and keep a draft's label where it
  is cited.
- **Secrets reach the runtime by value.** Only `api/rain/_config.ts` and
  `vite.config.ts` read `RAIN_LLM_API_KEY`, `RAIN_REGISTRY_SECRET` (and, for
  Jev, `TYPESAFE_API_KEY`); nothing under `src/rain/` names a credential or
  reads the process environment, and `secretBoundary.test.ts` fails if that
  changes. Never `VITE_`-prefixed. The runtime, `contracts.ts` and
  `validation.ts` are shared with `server/rain/` and import siblings as
  `./x.js`.
- **A pre-registration is certified, not remembered.** A function deployment's
  instances share no disk, so the registry signs each pre-registration (an
  HMAC under `RAIN_REGISTRY_SECRET` over the definition) and the lab brings the
  certificate and draft back with the submission; whichever instance it reaches
  rebuilds the definition (`assembleDefinition`, the one `create` uses), checks
  the certificate and judges the run against exactly that definition. Never
  admit a run against a definition matched by ID alone — scratch registries all
  start at `V3D-EXP-0001` — and never put the certificate in a record. Without
  the secret, Vercel reports the registry unavailable; a configured
  `RAIN_REGISTRY_DIR` is refused there.
- **The registry judges its own criteria.** A submission carries measurements
  and no status or verdict; `experiments/runner.ts` evaluates the
  pre-registered criteria, and `bun run rain:conformance` runs the lab's
  output through the runtime's validators, evaluator and registry and fails if
  they disagree. `experiments/evaluate.ts` is the one `rain-criteria/v1`
  implementation, used by the browser and the registry alike.
- **Records are evidence only through replay.** Every ending is a sealed
  `bethesda-rain-experiment-record/v3`; `verifyRecord` re-simulates it. A digest
  is not a signature: an imported record stays in the store's `quarantine` —
  out of `records`, the Evidence Library and the tools — until `verifyRecord`
  passes. A change to the record, the protocol or the simulator's behaviour
  bumps its schema or `SIM_VERSION`, and older records fail verification with a
  reason.
- **Unknown stays unknown.** A commit, model or token count nobody reported is
  `null`; the submission refuses to invent the producing commit.

### The autonomous researcher (`src/rain/autonomy/`)

The registry's operator research-lineage workflow is documented in
`docs/RAIN_RESEARCH_LINEAGE.md`. `experiments/research.ts` derives claim standing
from existing definitions, runs and artifacts; all mutations remain in
`experiments/registry.ts`. Never accept a claim's own verdict or substitute
model prose for measurements. Research revisions are immutable and extend an
explicit parent; changed sources invalidate their consumers on inspection.
Follow-ups do not schedule or authorize execution. Preserve the default
hash-only artifact policy unless a definition explicitly opted into storage.
Autonomous replay receipts bind the stable run artifact SHA-256, so attaching
the registry's admission does not change the artifact that was verified.

`npm run rain:autonomous` (`tools/rain-autonomous.mjs`) runs R.A.I.N.'s
research loop with a local open model — Ollama or LM Studio — in the researcher
and analyst seats. Read "Autonomous research" in `docs/RAIN_LAB_BETHESDA.md`
first. The rule it exists to keep: **the model does not become the Lab** — it
proposes; the host writes the experiment; a charter a person authorized
decides what may run; the simulator produces the consequences; the
registry's criteria decide; the records say who did what.

- **Autonomy moves the review; it never removes it.** The charter
  (`buildCharter`) lists every design by the SHA-256 of what would run
  (`designSha256`), the model, the ceilings and the validity; a person
  authorizes its digest with the lab's ritual; `admit` (the autonomy policy)
  issues one admission per definition, only when every rule holds. Never admit
  a design the charter does not list, never let a session raise a ceiling, and
  never add a path that runs without the policy's admission or skips
  `preflight`. A changed rule bumps `POLICY_VERSION`, and a changed design is a
  new charter, authorized again.
- **A model's words never enter a definition.** The host writes the question
  and hypothesis for a design (`autonomousProposal`); the `host-written` rule
  refuses anything else. The model's question, hypothesis, rationale and
  interpretation live in the trace, labelled `generation: "model"`, and the
  registry stores the analyst's reading as `MODEL_INFERRED`, apart from its
  evaluation. Hypothesis status comes from sealed records and the criteria
  (`state.ts`), never from a model's reading; a disagreement is recorded, and
  the criteria stand.
- **The model gets a vocabulary, not a computer.** `actions.ts` is closed:
  read-only inspections, a proposal of a listed design, a stop, an analysis.
  A new tool is a read the host answers from its records; there is never one
  that writes, fetches, runs or edits. `boundary.test.ts` fails if a module
  here imports the evidence ledger or the site model, starts a process, writes
  outside `store.ts`, fetches outside `models.ts`, or touches a simulator.
- **Memory is derived, never written back.** Records are written once (`wx`)
  and left out of the state when their digest fails; the trace is append-only;
  `state.json` is a snapshot for people that nothing reads. Every model call
  leaves a `rain-autonomy-decision/v1` record with the prompt and the answer,
  and the proposal and the admission name it by SHA-256.
- **Bounded, and closed when in doubt.** There is no `while (true)`: every
  iteration, experiment, second, failed proposal, model call and token is
  counted against a budget at most the charter's ceiling. A model that does
  not answer, a registry that refuses, a run that fails or does not replay, a
  proposal repeated after its refusal: the session stops and says why.
  Token counts a server does not report are `null`; a token ceiling then stops
  the session rather than guess.
- **Local models only, and no credentials.** The endpoint must be loopback or
  private-network and an Ollama `:cloud` model is refused; nothing under
  `src/rain/autonomy/` reads the environment (`autonomyConfig` takes it by
  value) or sends a key.
- **CI never needs a model.** Tests use `fixtures.ts` (a scripted model) and
  fake servers; `tools/stand-in-model.mjs` answers both adapters' APIs for
  checking the CLI by hand. Never make a test depend on Ollama or LM Studio.

### The mathematical substrate (`src/rain/mathematics/`)

A read-only, version-pinned index of `openai/math`'s catalogue that the lab
searches for mathematical context before it proposes. Read "The mathematical
substrate" in `docs/RAIN_LAB_BETHESDA.md` first. The rule it exists to keep:
**a mathematical result is context, never evidence** — it cannot authorize,
execute, change the simulator, change a record's evidence, or pass the host
gate.

- **The index is generated, never edited.** `data/openai-math.json` is written
  by `bun run rain:math:index -- --from <clean checkout of openai/math>` with
  the real commit, generation time and content hash; `rain:math:verify`
  (and `validate-bethesda.ts`, inside `bun run build`) checks every path,
  status, count and the hash, and `--from` re-derives it from the checkout. To
  move to a newer commit, re-index; never patch an entry. No PDF, LaTeX, Lean
  source or reasoning-summary PDF is copied — only the catalogue's own words,
  and `data/LICENSE.md` carries the repository's Apache-2.0 licence verbatim.
- **Status comes from the repository, never from a reading.** `formalized`
  means a Lean scope page exists at the pinned commit — the Lean is never
  compiled or checked here, and the label says so; `reasoning-summary` is not
  a proof; `unverified` (missing or inconsistent metadata) is shown and never
  admissible in a basis. The words for every status, relation and finding live
  once, in `mathematics/contracts.ts`.
- **No relation from similarity.** Search is deterministic, lexical and
  explained: each result lists the terms it shares and the fields they came
  from, and every result arrives as `insufficient_context`. Only a person
  states a connecting relation (`supports_hypothesis`, `provides_method`, …),
  with assumptions and a rationale; the host's own rule may say no more than
  `insufficient_context` or `related_but_not_applicable`. Challenge mode
  orders counterexamples and obstructions first and never claims one refutes
  the hypothesis.
- **A basis is sealed and re-checked, never trusted.** `mathematical_basis` is
  part of the `rain-bethesda-experiment/v2` proposal and the definition
  digest. `parseBasis` refuses an unknown field, an unverified status, mixed
  revisions or a connecting relation without assumptions — in the browser, at
  pre-registration and at replay — and the runtime's `verifyBasis` refuses a
  moved commit, another index, or a wrong title, status or path before it
  pre-registers. The basis never enters the Evidence Library or the evidence
  list of a record.
- **The API reads and nothing else.** `math-status`, `math-search` and
  `math-inspect` take closed, bounded fields — never a URL, a path, code or a
  repository name — and answer `rain-mathematics/v1` objects the lab validates
  (`mathValidation.ts`) before it shows a word. A missing or broken index
  fails closed: the runtime still starts, the substrate reports itself
  unavailable, and a proposal with a basis is refused. The three routes share
  one Vercel Function, `api/rain/math.ts`, behind a rewrite in `vercel.json`:
  the Hobby plan refuses a deployment with more than twelve functions, after
  the build has passed, and `src/lib/deployFunctions.test.ts` fails first.
- **Tests never touch the network.** `fixtures/openai-math-fixture.json` is a
  small excerpt (four families verbatim from the pinned commit, plus synthetic
  entries marked as such that exist to be refused or flagged); `fixture.ts`
  builds an index from it in memory.

### Research collaboration (`src/rain/collaboration/`) and agent interop (`src/rain/interop/`)

Bounded multi-seat research over the existing numerical backend, and the
optional `agent-interop/v1` interface for the James desktop. Read
`docs/RAIN_COLLABORATION.md` and `docs/interop/agent-interop-v1/README.md`
first. Outside these folders they add `server/rain/interop.ts` (with its
test), `scripts/rain-collaboration.ts`, `scripts/interop-fixtures.ts`,
`docs/benchmarks/rain-collaboration/`, `docs/interop/`, `rainInteropApi` in
`vite.config.ts`, the `RAIN_INTEROP_` lines of `.env.example`, the interop
names in `tools/jev-secret-scan.mjs` and `secretBoundary.test.ts`, and the
`.rain-interop/` line of `.gitignore`. The rule they keep: **seats propose and
challenge; the host runs experiments; `rain-criteria/v1` decides.**

- **The perspectives are assigned, never edited.** `roster.ts` names James,
  Jasmine, Luca and Elena by `meeting/perspectives.ts` and gives them `rain-`
  agent ids. The proposer never criticises, falsifies or verifies its own
  claim. A changed roster changes `rosterSha256()`, which every result names.
- **No second simulator.** Experiments go through `experiment.ts` into the
  existing compiler, authorization, executor and `verifyNumericalRecord`.
  Authorizations by a script are `Scripted.DemoOperator` and say so.
- **Standing is derived.** The claim ledger takes standing from cited runs and
  open challenges; only a run resolves a challenge; revisions supersede and
  delete nothing. Never set a standing by hand or from agreement.
- **Preregistered, frozen, reported as run.** `protocols/*.json` are frozen
  before their held-out seeds exist (the seeds derive from each protocol's
  canonical digest). Change a criterion only in a new protocol file. Run
  `--evaluate`/`--demo` from a clean commit, commit what they write, and keep
  `--check` passing on the recording platform. Never edit
  `docs/benchmarks/rain-collaboration/` by hand.
- **Never an original.** Every subject id passes `refuseOriginal`; the module
  imports nothing from the life, fly, garden, augmentation or deployment code
  and touches no file, process, network or environment (a test scans it).
- **Interop is read-only or review-only.** `server/rain/interop.ts` is off
  without a token, answers loopback peers only, serves only evidence that
  passes its schema and digest, and queues proposals with
  `"authorizes_execution": false`. Never give it a route to the registry, a
  simulator, an organism, the controller or an agent's memory. The
  specification in `docs/interop/agent-interop-v1/` is vendored byte for byte
  into the James repository: regenerate its fixtures with
  `node scripts/run-ts.mjs scripts/interop-fixtures.ts` and update
  `AGENT_INTEROP_V1_MANIFEST_SHA256` in both repositories together.

### The invention workshop (`tools/rain-workshop/`)

Offline, dependency-free benches where R.A.I.N. invents instruments and tests
them; read the briefs in `docs/research/the-missing-instrument/`,
`docs/research/work-receipts/` and `docs/research/invention-engine/` first.
Nothing here reads or writes the live lab, the garden, an organism, a sealed
experiment or production, and nothing calls a model or the network. The rule
it keeps: **the lab may invent freely; an invention never approves itself.**

- **Cards are data in a closed language.** `engine/language.mjs` interprets a
  bounded JSON tree of reviewed operators and never evaluates, imports or runs
  what a card says. A new operator is a reviewed change to that file with a
  test designed to break it, never something a search, a model or a card adds.
  It joins a new `LANGUAGE_VERSIONS` entry, and each search is pinned to the
  version it was sealed with, so an earlier round's record never changes.
- **Prior art is transcribed exactly.** `engine/prior-art.mjs` re-expresses
  briefs 001 and 002, and `engine/self-check.mjs` fails unless every
  transcription alarms on the same ticks as the original on that brief's own
  bench. Earlier briefs, including their negative results, are never edited.
- **Held out means unreachable.** The search's world refuses held-out
  families; selection uses training episodes only; the archive and lead are
  sealed by digest before the held-out set is generated. Never tune weights,
  bounds or operators after reading a held-out result without saying so in
  the brief and re-sealing.
- **Score what the sensors could see.** A fault indistinguishable from its
  healthy twin on a card's channels is reported as blind, and an alarm on it
  as luck, never as a catch.
- **The record writes the tables.** `docs/research/invention-engine/results.json`
  and the README's tables come from `node tools/rain-workshop/engine/cli.mjs
write`, and `verify` (run by the self-check) must reproduce both under Node
  and Bun. Never edit either by hand.

## The live fly garden's exhibit (`src/garden/`)

The clay exhibit page for the live fly garden (<http://150.136.49.49/>), whose
simulation is a separate Python service on its own VM. Read
`docs/LIVE_GARDEN.md` first. Outside `src/garden/` it adds:

- `scripts/garden-build.ts`, `tools/garden.mjs` and `deploy/garden/`;
- `docs/LIVE_GARDEN.md` and `docs/media/live-garden/`;
- the `garden:build`, `garden:check` and `garden:deploy` scripts;
- `dist-garden`, `garden-check/` and `garden-recording-*.jsonl` in
  `.gitignore`.

The rule it exists to keep: **the server's fly is the only fly; the page only
watches it.**

- **Read, never write.** The page's only request to the garden is
  `GET /api/state`. Never add another endpoint, a write, a beacon or
  analytics. `ui/page.test.ts` fails on any other request in the sources, and
  `tools/garden.mjs check` fails on any non-GET request the running page
  makes.
- **Never stand in for the server.** The browser runs no simulation,
  prediction or extrapolation.
  - The page interpolates between two published states, 12 s behind the
    server's clock, and holds the last one when the next is late.
  - Never draw a fly the server did not report, and never blend two
    `life_id`s.
- **Presentation stays presentation.** Stop motion, cameras, presets and
  reduced motion change only the picture.
  - Every visible choice is seeded by the life, the tick or the journey,
    never by the visitor, so every visitor sees the same performance.
  - Never let a camera or a preset reach the timeline, the poller or anything
    sent.
- **Keep the three labels honest.** In `ui/words.ts`, these stay apart:
  - modelled: the simulation's state;
  - reported: the server's weather;
  - established: published measurements, each with its source.

  Never show a simulated number as a measurement of a real fly, and never
  fill in what the server omits.

- **The name is the keeper's.** Eva is the name the owner gave life
  `5cf42cd6-fd0a-474d-882c-4cb70e0357e8` (`NAMES` in `ui/words.ts`); the
  simulation has no names.
  - A name belongs to one `life_id`. Never move it to another individual,
    and never send it to the server.
  - Keep the panel's note that the keeper gave it. Name a new individual
    only when the owner does.
- **FlyBody is not restyled.** The fly's shape is FlyBody's meshes on its
  skeleton, posed by `src/bethesda/fly/pose.ts`; only the surface is clay.
  Give it no cartoon eyes or expressions.
- **The live CSP holds.** No inline scripts, styles or handlers, and no
  requests beyond the page's own origin. Load no images or fonts: textures
  are drawn on canvases.
- **Deploy only through `deploy/garden/`, and only with the owner's
  approval.**
  - `deploy.mjs` takes the server and its credentials from the environment;
    never commit them.
  - `publish.py` refuses without a fresh backup from the garden's own backup
    unit. It restarts nothing, never opens the life's database, and puts the
    previous page back if any check fails.
  - Never restart `bethesda-fly`, touch its database, or change nginx or
    systemd from here.
- **Check a change by looking.** Run `bunx vitest run src/garden`, then
  `bun run garden:build` and `bun run garden:check` (`--source live` reads the
  live garden). Look at the photographs it writes to `garden-check/`. For
  other hours and weather, use `node tools/garden.mjs serve --hours-later 10`
  or `--weather rain=2.5,code=63`.

## Noeterra (`noeterra/`) and the civilization backend

Noeterra is a Rust crate: a civilization simulation whose rulers are autonomous
agents, plus the workbench that plays it. Read `docs/NOETERRA.md` first. The rule
it exists to keep: **brains propose; the resolver decides.**

- **Only `noeterra/src/resolve.rs` changes the world.** Brains get an
  `Observation` (`observe.rs`), never the `World`; a new piece of knowledge is a
  field there, shown to every brain alike. A new action is a variant in
  `action.rs` with a case in `well_formed`, `validate`, `offered` and
  `describe`; the resolver re-validates every choice when it runs, and a
  refused choice is recorded with its reason, never applied.
- **Determinism is load-bearing.** All randomness goes through `rng.rs`
  streams keyed by seed, turn and purpose; never `rand`, time or iteration
  order of a hash map. Simulation code uses only `+ - * /` and `sqrt` (no
  `powf`, `exp` or trigonometry) so native and WebAssembly builds hash
  identically. A rule change bumps `SIM_VERSION`; older saves and lab plans are
  then refused, as they should be.
- **Labels are claims.** A decision is `LIVE` only from a validated model
  answer; a failure is `FALLBACK` with its reason. Letters and notes carry
  `generation`. Model text is never parsed for instructions or executed.
  Probabilities from a decision model (Sarvam-Prism) are recorded as returned
  in `scores`; no other seat gets any.
- **Keys stay out of TypeScript and out of argv.** The Anthropic and Sarvam
  keys are read by `curl` from the environment through `--variable`; nothing
  under `src/`, `server/` or `api/` handles them. LM Studio is reached only on
  loopback or private-network `http://`.
- **Tests never reach a model** (`noeterra/tests/models.rs` and
  `noeterra/tests/prism.rs` use a scripted provider and local stand-in
  servers). `noeterra run`/`noeterra design` with model seats refuse to start
  without `--live`.
- **The lab runs the engine as WebAssembly that imports nothing**
  (`src/rain/scientific/noeterraEngine.ts`, a fresh instance per call). The
  module is built by `npm run noeterra:wasm`, never committed; `noeterraLoader.ts`
  is the only file that reads it. The civilization tests skip without it and CI
  builds it first. Nothing under `src/rain` reads the environment.
- **Civilization experiments follow the scientific layer's contract**
  (`civilization.ts`, `civilizationRegistry.ts`): the host writes the question
  and hypothesis, the plan binds the engine version, an operator authorizes the
  digest, every run is re-simulated before admission, and the registry decides
  the verdict. Only rule-based arms are admitted. `BACKEND_CAPABILITIES` is
  indexed by position: append, never reorder. `CIVILIZATION_METRICS` must equal
  the engine's `METRICS` (a test pins them).
- **The archive keeps everything.** `docs/benchmarks/noeterra-civilization/` is
  written by `npm run rain:civilization`, including refusals and non-passing
  results; never edit or prune it by hand.
- **The web page (`src/noeterra/`, route `/noeterra`) drives the same engine in
  the browser** through the session ops in `noeterra/src/api.rs` and the shared
  views in `noeterra/src/views.rs`, which the workbench also renders. It shows
  what the engine answers and never computes an outcome itself. The module is
  loaded from `/noeterra/noeterra.wasm` (copied by
  `scripts/copy-noeterra-wasm.mjs`, never committed); keep the magic-byte check
  in `engine.ts`. Browser sessions hold rule-based, random and human seats
  only. The map is SVG, so `/noeterra` is gated by `bun run a11y` and
  `bun run routes`.
- **Map geography is imported, never edited.** `noeterra/data/geography-*.json`
  come from Natural Earth through `noeterra/scripts/import-geography.mjs`, with
  hashes in `geography.source.json`. It is display data only: nothing in
  `model.rs`, `resolve.rs` or the state hashes may read it. The twin's airfield
  on the Tarim map is projected from `SITE_PROFILE` (`src/lib/siteData.ts`),
  never a copied coordinate.
- **Entry points stay outside the HUD dock.** The twin links in from the
  Research panel and the Site Index (`src/noeterra/discovery.ts`); the lab
  through an `onOpenWorlds` callback threaded from `AnomalyGate`, because lab
  files render no links. `script-src` carries `'wasm-unsafe-eval'` for this
  page in all three CSP copies.
- **The scenario is illustrative.** Polities and rulers follow the standard
  record; every number is a game value and the file says so. Never present a
  Noeterra result as evidence about history.

## Claim bindings (`scripts/claims/`)

The claims register and the README state numbers copied from records. A binding
rebuilds one of their sentences from the committed records, and
`scripts/claims/claims.test.ts` fails when a document and its records disagree.
Read "The documents' own numbers" in `docs/VALIDATION.md` first. Outside the
folder it adds `scripts/claim-bindings.ts`, the generated `docs/claims/` (and
its `.prettierignore` line), the `claims` scripts, a paragraph in the register's
introduction, a sentence in README section 04 and its lines in section 07, a
link in `docs/README.md` and the section in `docs/VALIDATION.md`. The rule it
exists to keep: **a number in a document is the number in its record.**

- **Never type a number into a binding.** The words go in the `says` template
  as the document has them; every number is an interpolated value computed from
  a record read through `records.ts`. A number typed into the words is only
  quoted, and is not counted as recomputed. To change a number in a bound
  sentence, change what the record says; there is no other place to put it.
- **A failing binding is a finding.** Either the document no longer says what
  its record gives, or the record moved. Correct the sentence or find out why
  the record changed. Never quote less, round more coarsely or delete a binding
  to make it pass, and never edit a record to match a document.
- **Bindings read; they run nothing.** Committed files only, by repository
  path, through `records.ts`: no network, no simulation, no store, and no write
  anywhere but `docs/claims/`. A value from this repository's own model (the
  twin's counts) names its modules in `model`. When a sentence rests on one
  field of a file that changes for other reasons, read it with
  `readJsonField`: the record becomes `path#field` and its digest covers that
  value alone. The Node requirement reads `package.json#engines.node` this way,
  so dependency updates no longer move its evidence.
- **Bound or explained.** Every entry of the register has a binding or a line
  in `NOT_RECOMPUTED` that says why not: its evidence is not in this tree, or
  nobody has written the binding yet and the line names the record to start
  from. A new entry needs one or the other, and the test fails on an
  explanation left behind once its entry is bound.
- **The count is a rule.** `numerals.ts` decides what a quantity is. A change
  to it moves every denominator: say so in the commit, and never adjust the
  rule to raise a share.
- **`docs/claims/` is generated.** After changing a bound sentence, a binding
  or a record a binding reads, run `bun run claims:write` and commit what it
  writes. The README's count of what is recomputed is a binding too
  (`bound/coverage.ts`), so a new binding changes that sentence: the failing
  check prints the numbers it should carry.
- **It is not verification of a claim.** It shows that a document agrees with
  its record, not that the record is right, the experiment sound or the claim
  true. Word it that way everywhere.

## Offline evidence challenge

The file-only bench in `scripts/challenge/` derives its questions from the
validated evidence ledger. Keep the date rule shared via `recordKnowability`,
`availableBy` and `isRecordKnowableAt`. The citation filter sees only the
exported task and proposed answer. It cannot use the reference answer,
infer a replacement citation or change the original receipt and exit code.
Count each withheld subject and claim once even if it
had several citations. The public case export must never include the answer
key. Both built-in controls are scripted. Keep them distinct from submitted
answers and retain every missing case in the denominator. See
`docs/EVIDENCE_CHALLENGE.md` and run `bun run test:fast scripts/challenge`.
Keep the optional Python record selector separate from grading and outside
the build. Give it only the exported questions and a trusted, digest-checked
local GGUF. Test it without weights using
`python -B -m unittest discover -s scripts/challenge -p test_run_local.py`.

## Verifying changes

```sh
bun run build              # validate data + bundle + typecheck
bun run preview            # serve dist/ on :4173
```

Shader and lighting work also needs a look, not just a green build:

```sh
bun run dev &
node tools/probe.mjs                                    # → render_output.png
node tools/probe.mjs --focus "Main assembly hangar" --no-hud
```

`tools/probe.mjs` drives a headless browser, captures a frame and prints
mean luma, clipped/crushed percentages and a histogram, so exposure and
bloom values can be tuned against numbers. `--help` lists every flag.

For the combat mode, the look is only half of it — assert the simulation and
the audio too:

```sh
bun run smoke                 # 22 checks; exits non-zero on failure
bun run engagement            # 17 checks that the match actually plays
bun run gait                  # 15 checks on the walk cycle
bun run verify:touch          # a match played by touch on two phone shapes
bun run audio                 # renders each sound offline and measures it
bun run jev                   # the player seat, places included; no API calls
bun run glide                 # the Glide seat against an in-browser fake; no API calls
bun run llm                   # the LLM seat against the offline test double
bun run test:eval             # evaluation core, seat and server unit tests
bun run shots                 # regenerate the documentation screenshots
bun run readme-media          # regenerate the README's GIFs and gallery (dev server)
node tools/inspect.mjs        # dump live camera, lights, colliders, actors
node tools/closeup.mjs        # stage a soldier 3 m from the camera
node tools/frames.mjs --out shots/before   # the canonical frame set
node tools/lookdev.mjs --list               # per-subject shot sets + the ab gate
```

The analytical side has its own two, and both need the **preview** server
(`bun run build && bun run preview`) rather than the dev server, because they
test the artifact that actually ships — including its security headers:

```sh
bun run a11y                  # axe-core on every route (+ /evaluation with a run open) + CSP
bun run verify:bethesda       # the hidden city end to end (both entrances, scenarios,
                              # outage fallback, replay, a11y, CSP, WebGL failure)
bun run verify:rain-lab       # the hidden lab end to end on three previews of its own:
                              # OFFLINE (RAIN_RUNTIME=off), DEMO, authorization, run,
                              # replay, tampered import, outings, tools, a11y, CSP, no
                              # WebGL; LIVE against the in-process runtime; a model
                              # meeting against tools/stand-in-model.mjs
bun run rain:conformance      # the lab's drafts and submissions through the runtime's
                              # validators, evaluator and registry
bun run rain:fly:verify       # check every archived digital-fly folder and re-simulate
                              # each record this engine and source can (exit 3: only
                              # records from another engine were left unchecked)
node tools/rain-figures.mjs   # (dev server) the four perspectives close up, walking,
                              # and at the table -> shots/rain-figures/
bun run routes                # 220+ checks: deep links, refreshes, hostile
                              # parameters and what the state ones set,
                              # ?liveTraffic= staying opt-in, keyboard order,
                              # filtering, mobile, focus without WebGL, and
                              # HUD panels that never cover one another
```

`tools/routes.mjs` is where a URL-parameter regression shows up: it throws
`?quality=1e309`, `?at=1e308,-1e308`, `?structure=<script>…` and a 500-character
id at the app and asserts it renders normally with no page errors; on the dev
build it reads the store to assert what `?year=`, `?compare=`, `?night=`,
`?uncertainty=` and `?at=` actually set, and it answers `?liveTraffic=`
locally to prove that only the documented values make the third-party
request. Its expected timeline dates come from `src/lib/temporal.ts` itself. It also
proved a real bug into existence once — a manifest fetch whose effect aborted
its own request and left the panel reading "Reading the manifest…" forever.

Two of these exist because a screenshot could not answer the question:

- `tools/gait.mjs` drives one actor's animator with a fixed delta across
  several stride cycles and asserts the knee bends forward, the leg never
  locks out, the feet reach the ground and a planted foot does not slide. The
  render loop is no use for this — a headless capture advances a handful of
  frames and a stride takes sixty. A knee that bends backwards looks like a
  bent knee in a still frame, which is how it survived several visual reviews.
- `tools/frames.mjs` captures the _same_ six views every run and prints the
  same statistics for each, including local contrast over the lower half of
  the frame — the number that moves when ground stops being a flat wash.
  Pass `--compare shots/before` to diff against a previous run. Visual work
  went in circles for a while because every review looked at a different
  frame, and a shot into the sun disagrees with a shot away from it about
  almost everything.
- `tools/lookdev.mjs` is the same idea per subject — `viewmodel`,
  `characters`, `vfx`, `terrain`, `props`, `structures`, `sky` — plus `ab`,
  nine frames that between them cover every subject. **`ab` is the gate for
  any visual change:** capture it from the untouched code, capture it again
  after, and pass `--compare <before>`; it prints, per frame, the share of
  pixels that changed, the mean difference, the exposure statistics and the
  draw calls. A change ships when the frames it was meant to touch are better
  and the frames it was not meant to touch did not move. It can fire, aim,
  reload and inspect (it stands in for the pointer lock a headless browser
  never grants), it waits in rendered frames rather than milliseconds — under
  software WebGL a frame takes seconds, and a millisecond sleep in
  `frames.mjs` once photographed the first composited frame after load and
  reported a black spawn that no player ever saw — and it queues renders
  machine-wide, so parallel agents can capture without starving the CPU.
  `--serve <worktree>` captures another checkout without a dev server of
  its own; `--check gait|smoke|engagement` runs those the same way.

`tools/smoke.mjs` fires a ray at a bot and asserts it resolves to a named body
region, pushes lethal damage through the real queue and checks the kill is
credited, and steps the match director to confirm the clock runs. Every check
in it corresponds to something that has actually broken: a camera that never
left its spawn, an environment map full of `NaN`, bots spawned inside a
hangar, a heading convention mirrored between the camera and the simulation. A
screenshot reported the first three as "the screen is dark" and nothing more.

Two notes on testing this headlessly. The render loop advances only a handful
of frames under a headless browser and `dt` is clamped per frame, so anything
time-based has to be stepped directly rather than waited on. And a check that
only holds at yaw 0 — like comparing a heading — passes trivially, because the
default spawn faces north; deliberately turn away from the axis first.

`bun run audio` renders each sound through an `OfflineAudioContext` and checks
peak and crest factor. Peak above unity means it is clipping the bus before the
limiter sees it; crest below 8 means it will not read as percussive.

To check the **layout** rather than the look, capture a plan view:

```sh
node tools/probe.mjs --plan 700 --center "-20,-40" \
  --width 1000 --height 1000 --no-hud
```

The camera goes straight overhead at the altitude that makes the frame cover
exactly 700 m, and the probe prints the metres-per-pixel. Scale a satellite
crop to the same m/px and the two overlay directly — that is the only way to
judge whether a building is in the right place. Comparing an oblique render
to a nadir satellite image proves nothing.

Note that `--plan` needs `window.__twinStore`, exposed by `src/lib/store.ts`
in dev builds only; it is stripped from production.

Then in a browser: check all three cameras (`1`/`2`/`3`), click a structure
(dossier + fly-to), click the minimap, toggle `N`/`I`/`R`/`H`, change the
climate month, and confirm telemetry updates without React frame-loop state.

### Native generated experimental discovery

`docs/RAIN_EXPERIMENTAL_DISCOVERY.md` documents the optional discovery path.
The legacy 44-design v1 charter policy above remains intact. Generated v3
proposals/definitions use `discoveryProtocol.ts` and `discoveryCompiler.ts`,
with a v2 family charter and policy. For that version, the reviewed parameter
envelope replaces enumeration of every exact design. Host-derived operational
questions and hypotheses remain in definitions; model prose and design lineage
are immutable journal entries. `verifyDefinition` must recompile generated
protocols before execution. Never bypass `preflight`, native preregistration,
replay, or the registry's evaluator. `experiments/jsonSchema.ts` is an additional
pure browser-safe runtime import used for this closed data vocabulary.

`src/rain/autonomy/discovery.ts` uses the existing runner and registry, never
simulator mutation methods. All discovery writes go through `store.ts`; network
calls stay in `models.ts`. The local workbench service starts only on explicit
operator request. Keep its loopback/same-origin restriction, shared session lock,
cooperative stop checkpoints and no-restart-resume behavior. Scripted integration
demonstrations must be labeled as scripted, never as Qwen discoveries.

### Native research programs

`src/rain/research/` extends the discovery controller; it is not a second runner.
Read `docs/RAIN_RESEARCH_PROGRAM.md`. Research source excerpts, perspectives and
manuscripts are model context, never simulator evidence. The optional versioned
research scope binds the question, external literature permission and delivery
limits into the charter digest. Only the fixed, bounded Crossref adapter in
`autonomy/models.ts` performs approved public metadata queries; inference stays
local by default. Project Inception may use an explicitly charter-bound server-side
OpenAI collaborator only with operator remote consent and server-owned credentials;
the founder, designer and controller remain local. Network adapters remain in
`autonomy/models.ts`; keys must never enter prompts, journals or browser code.
Research modules cannot start processes, fetch, write files or mutate the
simulator. All persistence uses `autonomy/store.ts`.

Keep exact source receipts and reading scope. Numeric manuscript references bind
to actual admitted, replay-verified runs; the host writes quantitative tables and
figures. Each metric/unit has a separate figure scale. A critic cannot replace
validation, and rejected manuscript revisions or disagreements must remain in the
journal. Ready means ready for human review. Research graph views do not create
operator-reviewed claims in `experiments/research.ts`. Preserve explicit start,
shared locks, emergency stop and incomplete checkpoints on interruption. Tests and
demonstrations must label scripted reasoning and mock literature explicitly.
