# Blacksite convoy, blasts and golden light: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a regular Blacksite match look like the reference clip and give it a convoy, real explosions and a desert worth fighting in.

**Architecture:** One latched store field, `battlefield`, decides whether a match has the new rules. Rules live in small pure modules (`core/blast.ts`, `core/destructible.ts`, `world/convoy/convoySim.ts`) with unit tests; React components only place meshes and forward events. The look changes sit behind the existing `groundLevel` seam, so the twin at `/` keeps its own.

**Tech stack:** three 0.188, @react-three/fiber, zustand, vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-31-blacksite-convoy-design.md`

## Global constraints

- Procedural and seeded: no binary assets, no downloads; randomness only through `mulberry32` / `seededNoise2D`.
- `src/lib/layout.ts`, `src/lib/terrain.ts` and everything `/` renders stay as they are.
- A match an AI player controls keeps today's rules: no convoy, no blast damage, no new cover, no camera shake.
- Reduced motion adds no shake. Tiers 0 to 2 get lighter effects and still work.
- Shader patches go through `patchShader` and are listed in `src/gfx/shaderPatches.test.ts`; custom `ShaderMaterial`s carry the logdepth chunks.
- Lights sit at zero intensity instead of toggling `visible`. No React state on the frame loop. No `any`.

## Review focus

1. A person takes over from an AI mid-match: the rules must not change under a running match (Task 1).
2. Someone stands in the road: a truck stops for them and moves on after; it never drives through a body (Task 5).
3. Two trucks parked close together, one explodes: the other takes blast damage and may chain, but not in the same instant, and never forever (Task 5).
4. Rematch while a truck is burning: the next match starts with whole trucks and no leftover colliders or fire (Task 5).
5. A blast on the far side of a wall, or one that kills the person who fired it: no damage through the wall, no score for killing yourself (Task 4).

---

### Task 1: Match rules

**Files:** Modify `src/game/core/gameStore.ts`, `src/game/GameScene.tsx`. Create `src/game/core/battlefield.ts`, `src/game/core/battlefield.test.ts`.

**Produces:** `type Battlefield = "live" | "benchmark"`; `battlefieldFor(brain: BrainKind, override: Battlefield | null): Battlefield`; store field `battlefield`, recomputed by `setBrain` outside a match, by `setScreen("menu")`, and by both rematch actions; `?battlefield=live|benchmark` overrides.

- [ ] Test: human → live, every other brain → benchmark, override wins; `setBrain("human")` while `playing` keeps `benchmark`; back at the menu it becomes `live`.
- [ ] Implement; key `CollisionBaker` on tier and battlefield.

### Task 2: Ground light

**Files:** Modify `src/game/render/environment.ts`, `src/game/render/skyDome.ts`, `src/components/scene/Atmosphere.tsx`, `src/game/GameScene.tsx`, `src/game/render/CombatEffects.tsx`.

**Produces:** `GROUND_SUN.dayElevationDeg` (about 14) and `groundSunElevationRad(dayFactor)`; `SUN` is untouched and still drives `/`.

- [ ] Test: twin elevation at day is still 29°, ground elevation is lower, both agree at night.
- [ ] Implement; tune key, fog and grade against `tools/lookdev.mjs` frames until sunlit sand reads gold, shade stays readable and clipping stays under 1%.

### Task 3: Particles that burn and drift, and the new explosion

**Files:** Modify `src/game/fx/particles.ts`, `src/game/fx/combatFx.ts`. Create `src/game/fx/fires.ts`, `src/game/player/cameraShake.ts` and its test.

**Produces:** `SpawnParams.burn` (seconds a puff glows before it is smoke) and `SpawnParams.wind` (0..1); `FxManager.setWind(x, z)`; `FxManager.detonate(point, { size, fuel })`; `FxManager.addFire(source)` / `removeFire(id)`; `cameraShake.add(distanceM, size)`, `cameraShake.sample(dt): { pitch, yaw, roll }`.

- [ ] Test shake: nothing beyond 60·size m, decays to 0 inside 1.2 s, amplitude bounded, deterministic, zero under reduced motion.
- [ ] Implement; check a frame at 0.1, 0.5, 2 and 8 s after a detonation.

### Task 4: Blast damage

**Files:** Create `src/game/core/blast.ts`, `src/game/core/blast.test.ts`. Modify `src/game/weapons/runtime.ts`.

**Produces:** `blastDamage(distanceM, spec: BlastSpec): number`; `detonate(world, { point, spec, attackerId, weaponId, time, struckId })` which queues damage for actors in sight and hits destructibles in reach; `BLASTS.rocket`, `BLASTS.vehicle`.

- [ ] Test: full inside the core, zero at the radius, monotonic between; a wall stops it; the directly struck actor is not hit twice; the shooter can hurt themself; nothing happens in a benchmark match.
- [ ] Implement and call from the launcher impact.

### Task 5: Convoy rules

**Files:** Create `src/game/core/destructible.ts`, `src/game/world/convoy/route.ts`, `src/game/world/convoy/convoySim.ts` and tests. Modify `src/game/weapons/runtime.ts`, `src/game/ai/navmesh.ts`, `src/game/ai/bots.ts`.

**Produces:** `destructibles.register(colliderId, onHit)`, `destructibles.strike(colliderId, hit)`; `ConvoySim` with `update(dt, bodies)`, `hit(truck, hit)`, `trucks[]` (`x, z, yaw, speed, state`), `events[]`; states `driving | parked | smoking | burning | wreck`; nav grid option `reserved` that blocks the three parking places.

- [ ] Test the five review-focus lines that apply, plus: route clears every structure by 2.5 m, trucks keep their gap, all three park inside 60 s, rifle fire needs dozens of rounds and one rocket is enough, a burning truck explodes 4 to 7 s later, same seed gives the same match.
- [ ] Implement.

### Task 6: Convoy on screen

**Files:** Create `src/game/world/convoy/truckModel.ts`, `src/game/world/convoy/Convoy.tsx`. Modify `src/game/GameScene.tsx`, `src/game/audio/world.ts`, `src/game/audio/index.ts`, `src/game/core/types.ts`.

**Produces:** three distinct weathered pickups and their wrecks, turning wheels, wheel dust, engine and fire sound, dynamic colliders.

- [ ] Test geometry: finite, inside the collider's outline, deterministic for a seed.
- [ ] Implement; check frames of each state.

### Task 7: Desert

**Files:** Create `src/game/world/desertLayout.ts`, `src/game/world/desert.ts`, `src/game/world/Desert.tsx`, tests. Modify `src/components/scene/Terrain.tsx`, `src/gfx/groundDetail.ts`, `src/gfx/shaderPatches.test.ts`.

**Produces:** rippled warm sand (game only), swaying scrub, solid outcrops and poles (live matches only), wires.

- [ ] Test: nothing within 12 m of pavement, a structure, the spawn or the convoy route; deterministic; twin material text unchanged.
- [ ] Implement.

### Task 8: Dust in motion and the scope

**Files:** Modify `src/game/fx/combatFx.ts`, `src/game/GameScene.tsx`, `src/game/weapons/model.ts`, `src/game/weapons/materials.ts`.

- [ ] Heavier foot dust on sand for everyone who runs, sand streaming low on the wind, fine black etched crosshair on the sniper scope.

### Task 9: Prove it and write it down

- [ ] Before and after frames; `bun run build`; eslint, prettier; vitest; `test:evidence`; `smoke`, `engagement`, `gait`, `verify:touch`; tiers 0 to 3; `/` unchanged; an AI-controlled match unchanged.
- [ ] Update `docs/BLACKSITE.md`, `docs/BLACKSITE_RENDERING.md`, `AGENTS.md`, `CHANGELOG.md`.
