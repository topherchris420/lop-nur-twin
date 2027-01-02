import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Terrain } from "@/components/scene/Terrain";
import { Pavements } from "@/components/scene/Pavements";
import { Structures } from "@/components/scene/Structures";
import { Atmosphere } from "@/components/scene/Atmosphere";
import { useTwinStore } from "@/lib/store";
import { getClimateMonth } from "@/lib/siteData";
import { QualityLadder } from "@/lib/qualityLadder";
import { terrainHeight, flattenFactor } from "@/lib/terrain";
import { GROUND_OVERLOOK } from "@/lib/layout";
import { readFloatParam, readHeadingParam, readSitePointParam } from "@/lib/params";
import { CollisionWorld } from "./physics/collisionWorld";
import { GroundClutter } from "./world/GroundClutter";
import { Desert } from "./world/Desert";
import { applyDuneSand } from "./world/duneSand";
import { Convoy } from "./world/convoy/Convoy";
import { mirageState } from "./world/mirage";
import { Flightline } from "./world/Flightline";
import { DistantRelief } from "./world/DistantRelief";
import { PlayerRig, placePlayer } from "./player/PlayerRig";
import { FxManager } from "./fx/combatFx";
import { game, removeActor, resetPlayerForMatch } from "./core/gameState";
import { useGameStore } from "./core/gameStore";
import {
  damageObservers,
  resolveDamage,
  seat,
  tickActorState,
  type KillReport,
} from "./core/combat";
import { BotManager } from "./ai/bots";
import { CharacterManager } from "./characters/manager";
import { MatchDirector } from "./modes/match";
import { SpawnSelector } from "./modes/spawns";
import { WEAPONS } from "./weapons/arsenal";
import { createAudio, disposeAudio, getAudio } from "./audio";
import { forwardToYaw, type SurfaceType } from "./core/types";
import { groundLight } from "./render/skyModel";
import { blacksiteGraphics, type BlacksiteGraphics } from "./render/graphics";
import {
  FULL_RESOLUTION,
  dprAtStep,
  type ResolutionStep,
} from "./render/adaptiveResolution";
import { MenuCamera } from "./render/MenuCamera";
import {
  EnvironmentLighting as EnvironmentLightingRig,
  GROUND_SUN,
  groundSunElevationRad,
} from "./render/environment";
import { NearShadowCascade, installCascadeShadows } from "./render/shadowCascade";
import { GlobalIlluminationHost } from "./gi/GlobalIlluminationHost";

const CombatEffects = lazy(() => import("./render/CombatEffects"));

/**
 * The combat scene.
 *
 * It reuses the digital twin's terrain, pavement, structures and atmosphere
 * verbatim — the map *is* the reconstruction — and layers the simulation on
 * top. Collision is baked from the rendered scene graph once the structures
 * have mounted, so every wall, gear leg and fuel tank the player can see is
 * something they can also take cover behind.
 */

/* ------------------------------------------------------------------ */
/* Collision baking                                                    */
/* ------------------------------------------------------------------ */

/** Ground material lookup: pavement is concrete, everything else is desert. */
function groundSurfaceAt(x: number, z: number): SurfaceType {
  // `flattenFactor` is 0 exactly where pavement has levelled the ground, so it
  // doubles as a paved/unpaved mask without a second data source.
  const flat = flattenFactor(x, z);
  if (flat < 0.02) return "concrete";
  if (flat < 0.5) return "gravel";
  return "sand";
}

interface BakeProps {
  onBaked: (world: CollisionWorld) => void;
}

function CollisionBaker({ onBaked }: BakeProps) {
  const scene = useThree((s) => s.scene);

  // Bake in an effect, not on the frame loop. Effects run after every child
  // has mounted, so the structure meshes already exist, and it means the world
  // is ready on the first rendered frame rather than several frames later —
  // which matters because a headless capture may only advance a few frames.
  useEffect(() => {
    const world = new CollisionWorld(terrainHeight);
    world.setGroundSurfaceFn(groundSurfaceAt);
    scene.updateMatrixWorld(true);

    let baked = 0;
    scene.traverse((object) => {
      if (object.name === "structures") {
        baked += world.bakeFromObject(object, { minVolume: 0.05 });
      }
      // Cover-sized clutter is collidable; the dressing instances opt out with
      // `noCollide`, so nobody snags on a stone or a tuft of scrub.
      if (object.name === "ground-clutter" || object.name === "desert") {
        baked += world.bakeFromObject(object, { minVolume: 0.12 });
      }
    });
    // Fall back to walking the whole scene if the structures group was not
    // found — better a slower bake than a world with no walls in it.
    if (baked === 0) {
      for (const child of scene.children) {
        if (child.type === "PerspectiveCamera" || child.name === "combat-fx") continue;
        baked += world.bakeFromObject(child, { minVolume: 0.08 });
      }
    }

    game.world = world;
    game.stats.colliders = world.staticCount;
    onBaked(world);
  }, [scene, onBaked]);

  return null;
}

/* ------------------------------------------------------------------ */
/* Combatants                                                          */
/* ------------------------------------------------------------------ */

/**
 * Spawns the opposing force and keeps their models in step with the
 * simulation. Bots own their own movement and weapons; the character manager
 * only ever reads actor state, so the two can be reasoned about separately.
 */
function Combatants({ world }: { world: CollisionWorld }) {
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const botCount = useGameStore((s) => s.botCount);
  const botSkill = useGameStore((s) => s.botSkill);
  const matchSeed = useGameStore((s) => s.matchSeed);
  const matchNonce = useGameStore((s) => s.matchNonce);
  const mode = useGameStore((s) => s.mode);
  const setScreen = useGameStore((s) => s.setScreen);
  const managers = useRef<{
    bots: BotManager;
    characters: CharacterManager;
    director: MatchDirector;
  } | null>(null);

  useEffect(() => {
    // Every match starts from the opening spawn with a clean score — the first
    // one and every rematch alike. The nonce rebuilds on the same seed.
    void matchNonce;
    resetPlayerForMatch();
    placeOpeningSpawn(world);
    const characters = new CharacterManager(world);
    const bots = new BotManager(world, {
      count: botCount,
      skill: botSkill,
      seed: matchSeed,
      // The player has already been placed by the time this mounts, so the
      // opening spawn is banded around them like every later one.
      focus: game.player.position,
    });
    bots.onFire = (actor) => characters.reportFire(actor.id);
    // The uniform markings use the running mode's hostility rule at bind time.
    const director = new MatchDirector(mode);
    game.matchDirector = director;
    characters.syncWithActors();
    scene.add(characters.group);
    game.characters = characters;

    const spawns = new SpawnSelector(world);
    // Everyone respawns through the scored, LOS-checked spawn selector —
    // including the player, so a death puts you back into action safely.
    director.requestSpawn = (actor) =>
      spawns.pickSpawn(actor.team, game.actors, actor.position);
    director.onEnd = () => setScreen("results");

    managers.current = { bots, characters, director };
    // Dev-only: `tools/engagement.mjs` steps these with a fixed delta. A
    // headless browser renders a handful of frames a second and `dt` is
    // clamped, so a minute of match time cannot be waited for — it has to be
    // driven, the same way `tools/gait.mjs` drives one actor's animator.
    if (import.meta.env.DEV) {
      (globalThis as { __combatSim?: unknown }).__combatSim = {
        bots,
        characters,
        director,
      };
    }
    return () => {
      game.matchDirector = null;
      game.characters = null;
      scene.remove(characters.group);
      characters.dispose();
      bots.dispose();
      for (const actor of [...game.actors]) {
        if (!actor.isPlayer) removeActor(actor.id);
      }
      managers.current = null;
      if (import.meta.env.DEV) {
        (globalThis as { __combatSim?: unknown }).__combatSim = undefined;
      }
    };
  }, [world, scene, botCount, botSkill, matchSeed, matchNonce, mode, setScreen]);

  useFrame((_state, rawDelta) => {
    const held = managers.current;
    if (!held) return;
    const screen = useGameStore.getState().screen;
    held.characters.group.visible = screen !== "menu";
    if (screen === "menu") return;
    const dt = Math.min(0.05, rawDelta);
    if (screen === "playing") {
      // The player is where the match is. Zone selection and spawn scoring are
      // relative to this, which is what keeps the two forces fighting each
      // other in front of you rather than somewhere over the horizon.
      held.bots.setFocus(game.player.position);
      held.bots.update(dt, game.time);
      held.director.update(dt);
    }
    held.characters.update(dt, camera);
  });

  return null;
}

/* ------------------------------------------------------------------ */
/* Simulation driver                                                   */
/* ------------------------------------------------------------------ */

interface SimulationProps {
  world: CollisionWorld | null;
  fx: FxManager | null;
}

/**
 * Dev-only handle so `tools/probe.mjs` and the visual-verification scripts can
 * inspect the live scene — camera placement, draw calls, collider counts —
 * without guessing from pixels. Stripped from production builds.
 */
function exposeDevHandle(state: unknown, fx: FxManager | null): void {
  if (!import.meta.env.DEV) return;
  const dev = globalThis as {
    __combat?: {
      r3f: unknown;
      game: typeof game;
      store: typeof useGameStore;
      fx: FxManager | null;
    };
    __combatModules?: unknown;
    __combatWeapons?: unknown;
  };
  // The damage pipeline and the arsenal registry, so a harness can step a
  // whole frame in the order this component does instead of approximating it.
  // `damageObservers` lets the Jev benchmark count the bots' damage the same
  // read-only way the pilot counts the player's.
  dev.__combatModules = { resolveDamage, tickActorState, damageObservers };
  dev.__combatWeapons = WEAPONS;
  dev.__combat = {
    r3f: state,
    game,
    // The store, so tooling can change a setting the rig owns rather than
    // fighting it. The camera's field of view is eased toward the setting
    // every frame, so a tool that writes `camera.fov` directly is overwritten
    // before the next capture — which is why the portrait lens never took.
    store: useGameStore,
    // So a capture can set something off and step the smoke to any age.
    fx,
  };
}

function Simulation({ world, fx }: SimulationProps) {
  const gl = useThree((s) => s.gl);
  const kills = useMemo<KillReport[]>(() => [], []);

  // Own the reset, so the statistics cover the whole frame rather than
  // whichever pass happened to run last.
  useEffect(() => {
    gl.info.autoReset = false;
    return () => {
      gl.info.autoReset = true;
    };
  }, [gl]);

  const pushKillfeed = useGameStore((s) => s.pushKillfeed);
  const pruneKillfeed = useGameStore((s) => s.pruneKillfeed);
  const frameTimes = useRef<number[]>([]);

  useFrame((state, rawDelta) => {
    exposeDevHandle(state, fx);
    const dt = Math.min(0.05, rawDelta);
    const playing = useGameStore.getState().screen === "playing";
    if (playing) game.time += dt;
    game.dt = dt;
    game.frame += 1;

    // Update central spatial intelligence architecture
    if (playing) {
      resolveDamage(game.time, kills);
      for (const kill of kills) {
        game.matchDirector?.onKill(kill);
        pushKillfeed({
          attacker: kill.attacker?.name ?? "—",
          attackerTeam: kill.attacker?.team ?? "red",
          victim: kill.victim.name,
          victimTeam: kill.victim.team,
          weapon: kill.weaponId,
          headshot: kill.headshot,
          penetrated: kill.penetrated,
          time: game.time,
        });
      }
      tickActorState(dt, game.time);
      if (game.frame % 30 === 0) pruneKillfeed(game.time);
    }

    try {
      fx?.update(dt, world);
    } catch (error) {
      if (import.meta.env.DEV) {
        (globalThis as { __fxError?: unknown }).__fxError = String(error);
      }
    }

    // Frame statistics for the HUD's performance readout.
    const times = frameTimes.current;
    times.push(rawDelta);
    if (times.length > 40) times.shift();
    // Written every frame, not every tenth: a headless capture may only
    // advance two or three frames before it screenshots, and statistics that
    // never get written look identical to a simulation that never ran.
    {
      let sum = 0;
      for (const t of times) sum += t;
      const mean = sum / Math.max(1, times.length);
      game.stats.fps = mean > 0 ? 1 / mean : 0;
      game.stats.frameMs = mean * 1000;
      // `renderer.info` resets itself at the start of every `render()` call,
      // and the composer issues one per pass — so reading it here, after the
      // last fullscreen pass, reported that pass alone. It claimed 26 draws
      // and 19k triangles for a frame that actually submits 863 draws and
      // 2.06M triangles, which is not a rounding error, it is a different
      // renderer. Turning off the automatic reset and clearing it once per
      // frame accumulates every pass, at the cost of the numbers describing
      // the previous frame — which is what a frame-time average is anyway.
      game.stats.drawCalls = state.gl.info.render.calls;
      game.stats.triangles = state.gl.info.render.triangles;
      state.gl.info.reset();
      let alive = 0;
      for (const actor of game.actors) if (actor.alive) alive += 1;
      game.stats.actorsAlive = alive;
    }
  });

  return null;
}

/* ------------------------------------------------------------------ */
/* Audio                                                               */
/* ------------------------------------------------------------------ */

/**
 * Owns the audio engine and drains `game.soundQueue`.
 *
 * The context cannot start before a user gesture, so `unlock()` is wired to
 * the first click or key rather than to mount — a context created and left
 * suspended silently swallows everything scheduled against it.
 */
function AudioHost({ world }: { world: CollisionWorld | null }) {
  const masterVolume = useGameStore((s) => s.masterVolume);

  useEffect(() => {
    const engine = createAudio({
      // Injected, so the audio layer never imports the physics module.
      hasLineOfSight: (from, to) => game.world?.hasLineOfSight(from, to) ?? true,
    });
    engine.setMasterVolume(useGameStore.getState().masterVolume);
    // Every gesture, not just the first: Safari suspends a running context
    // and only a later gesture may resume it.
    const unlock = (): void => void engine.unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      disposeAudio();
    };
  }, []);

  useEffect(() => {
    getAudio()?.setMasterVolume(masterVolume);
  }, [masterVolume]);

  useFrame((_state, rawDelta) => {
    // Never create the engine from the frame loop: a frame can run before the
    // mount effect, and an engine made here would have no occlusion test.
    const engine = getAudio();
    if (!engine) return;
    engine.syncListener();
    engine.update(Math.min(0.05, rawDelta));
  });

  void world;
  return null;
}

/* ------------------------------------------------------------------ */
/* Exposure                                                            */
/* ------------------------------------------------------------------ */

/**
 * Re-exposes the ground-level view on the tiers that have no composer.
 *
 * `Atmosphere` sets the renderer's tone mapping once, at an exposure tuned for
 * the twin's aerial camera looking down at dark lakebed. Standing on a sunlit
 * concrete apron is a completely different subject: at that exposure a tenth
 * of the frame clips, against roughly a thirtieth on the tier where the
 * composer's own AgX pass is in charge. This runs after `Atmosphere`'s effect
 * and pulls the non-composer tiers back in line with the top one.
 */
/** The seat's rules, from `?seat=`: mercy for a person by default, or even. */
function SeatRulesHost() {
  const rules = useGameStore((s) => s.seatRules);
  useEffect(() => {
    seat.rules = rules;
  }, [rules]);
  return null;
}

/** Heat shimmer by day only: the lakebed is cold at night. */
function MirageByDaylight() {
  const night = useTwinStore((s) => s.night);
  useEffect(() => {
    mirageState.strength = night ? 0 : 1;
  }, [night]);
  return null;
}

function CombatExposure({ postEnabled }: { postEnabled: boolean }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    if (postEnabled) return;
    gl.toneMappingExposure = 0.52;
  }, [gl, postEnabled]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Image-based lighting                                                */
/* ------------------------------------------------------------------ */

/**
 * Builds a radiance map from the same analytic sky the atmosphere renders and
 * assigns it to the scene, so metals reflect a real sky instead of black. The
 * twin gets away without one because it is viewed from the air, where the sun
 * and hemisphere lights carry the image; at eye level, next to a rifle and a
 * fuel tank, the absence of environment reflections is the single most
 * "untextured" thing about the frame.
 */
function EnvironmentLighting({ onReady }: { onReady: (texture: THREE.Texture) => void }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const night = useTwinStore((s) => s.night);
  const volume = useTwinStore((s) => s.qualityTier >= 2);

  useEffect(() => {
    const sun = {
      elevationRad: groundSunElevationRad(night ? 0 : 1),
      azimuthRad: (GROUND_SUN.azimuthDeg * Math.PI) / 180,
      dayFactor: night ? 0 : 1,
    };
    const lighting = new EnvironmentLightingRig(gl, { volume });
    scene.environment = lighting.get(sun);
    // Daytime IBL sits under unity so sunlit concrete does not double the
    // key. Night is a separate, dimmer authoring.
    scene.environmentIntensity = night ? 0.22 : 0.68;
    // The weapon reflects the same sky with a horizon in it (see
    // `EnvironmentLighting`'s `structured`); it has its own pass and scene.
    const weaponLighting = new EnvironmentLightingRig(gl, { structured: true, volume });
    onReady(weaponLighting.get(sun));
    return () => {
      scene.environment = null;
      lighting.dispose();
      weaponLighting.dispose();
    };
  }, [gl, scene, night, onReady, volume]);

  return null;
}

/* ------------------------------------------------------------------ */
/* Near-field shadows                                                  */
/* ------------------------------------------------------------------ */

/**
 * Mounts the near-field shadow cascade and keeps it under the player.
 *
 * The twin's sun covers the whole 2 km site with one map because that is what
 * an aerial camera frames; at eye level the same map is a metre per texel and
 * nothing smaller than a building casts anything. See `render/shadowCascade.ts`
 * for why this is a second *map* rather than a second light.
 */
function ShadowCascade({ mapSize }: { mapSize: number }) {
  const scene = useThree((s) => s.scene);

  // The shader patch has to be in place before the first program is linked, so
  // it happens during render rather than in an effect. It is idempotent.
  const cascade = useMemo(() => {
    if (!installCascadeShadows()) return null;
    return new NearShadowCascade({ mapSize });
  }, [mapSize]);

  useEffect(() => {
    if (!cascade) return;
    scene.add(cascade.light, cascade.light.target);
    return () => {
      scene.remove(cascade.light, cascade.light.target);
      cascade.dispose();
    };
  }, [scene, cascade]);

  useFrame((state) => {
    // The lobby looks across the apron. Spend the same shadow map on the
    // subject in the middle distance, then return it to the player on deploy.
    const lobby = useGameStore.getState().screen === "menu";
    cascade?.update(state.camera, groundLight.keyDirection, lobby ? 80 : undefined);
  });

  return null;
}

/* ------------------------------------------------------------------ */
/* FX host                                                             */
/* ------------------------------------------------------------------ */

function FxHost({ onReady }: { onReady: (fx: FxManager) => void }) {
  const scene = useThree((s) => s.scene);
  const qualityTier = useTwinStore((s) => s.qualityTier);

  const reducedMotion = useTwinStore((s) => s.reducedMotion);
  const manager = useMemo(() => new FxManager(), []);

  useEffect(() => {
    scene.add(manager.group);
    onReady(manager);
    return () => {
      scene.remove(manager.group);
      manager.dispose();
    };
  }, [scene, manager, onReady]);

  const month = useTwinStore((s) => s.environmentMonth);
  useEffect(() => {
    // The month's own wind, as the dust field in `Atmosphere` rides it.
    const { windDirectionDeg, windSpeedMps } = getClimateMonth(month);
    const from = THREE.MathUtils.degToRad(windDirectionDeg);
    manager.setWind(-Math.sin(from) * windSpeedMps, Math.cos(from) * windSpeedMps);
  }, [manager, month]);

  useEffect(() => {
    manager.setQuality({
      particleScale: qualityTier >= 3 ? 1 : qualityTier >= 2 ? 0.7 : 0.4,
      decals: qualityTier >= 1,
      casings: qualityTier >= 2,
      flashLights: qualityTier >= 2 ? 4 : qualityTier >= 1 ? 2 : 0,
      drift: !reducedMotion,
    });
  }, [manager, qualityTier, reducedMotion]);

  return null;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

/**
 * Drop the player at the opening spawn.
 *
 * Called the instant collision finishes baking, before `Combatants` mounts,
 * because the bot manager bands its first spawn around wherever the player is
 * — and a force positioned relative to an unplaced player is a force spread
 * over the whole 6.8 km frame.
 */
function placeOpeningSpawn(world: CollisionWorld): void {
  const defaultYaw = forwardToYaw(
    GROUND_OVERLOOK.target[0] - GROUND_OVERLOOK.position[0],
    GROUND_OVERLOOK.target[1] - GROUND_OVERLOOK.position[1],
  );
  // `?look=<deg>` aims the spawn heading and `?at=<x>,<z>` moves the spawn,
  // so a frame can be captured from anywhere on the map without driving the
  // camera by hand.
  const heading = readHeadingParam("look");
  const yaw = heading !== null && heading !== 0 ? (heading * Math.PI) / 180 : defaultYaw;
  const [ax, az] = readSitePointParam("at") ?? GROUND_OVERLOOK.position;
  placePlayer(world, ax, az, yaw);
}

function CombatWorld({
  onReady,
  graphics,
}: {
  onReady: () => void;
  graphics: BlacksiteGraphics;
}) {
  const [world, setWorld] = useState<CollisionWorld | null>(null);
  const [fx, setFx] = useState<FxManager | null>(null);
  const [environment, setEnvironment] = useState<THREE.Texture | null>(null);
  const handleBaked = useCallback(
    (baked: CollisionWorld) => {
      placeOpeningSpawn(baked);
      setWorld(baked);
      onReady();
    },
    [onReady],
  );
  const handleFx = useCallback((manager: FxManager) => setFx(manager), []);
  const handleEnvironment = useCallback(
    (texture: THREE.Texture) => setEnvironment(texture),
    [],
  );
  const { tier: qualityTier, postprocessing: post, globalIllumination } = graphics;
  const battlefield = useGameStore((s) => s.battlefield);

  return (
    <>
      <Atmosphere groundLevel />
      <CombatExposure postEnabled={post} />
      <Terrain finish={applyDuneSand} />
      <Pavements />
      <Structures />
      <GroundClutter />
      <Desert />
      <Flightline />
      <DistantRelief />
      <EnvironmentLighting onReady={handleEnvironment} />
      {/* A quality change rebuilds the seeded clutter, including solid props;
          the match rules decide which scenery is there at all. */}
      <CollisionBaker key={`${qualityTier}-${battlefield}`} onBaked={handleBaked} />
      {globalIllumination && <GlobalIlluminationHost key={`gi-${qualityTier}`} />}
      <FxHost onReady={handleFx} />
      <AudioHost world={world} />
      <MirageByDaylight />
      <SeatRulesHost />
      <PlayerRig
        world={world}
        fx={fx}
        postEnabled={post}
        weaponShadows={graphics.weaponShadows}
        environment={environment}
      />
      <MenuCamera />
      {graphics.nearShadowMapSize > 0 && (
        <ShadowCascade mapSize={graphics.nearShadowMapSize} />
      )}
      {world ? <Combatants world={world} /> : null}
      {battlefield === "live" && <Convoy world={world} fx={fx} />}
      <Simulation world={world} fx={fx} />
      {post && (
        <Suspense fallback={null}>
          <CombatEffects occlusionAndGlare={graphics.occlusionAndGlare} />
        </Suspense>
      )}
    </>
  );
}

/**
 * Steps the canvas's resolution when frames run long, and back when they do
 * not. `?quality=` pins it along with the tier, so a capture never moves.
 */
function AdaptiveResolution({
  step,
  onStep,
}: {
  step: ResolutionStep;
  onStep: (step: ResolutionStep) => void;
}) {
  const ladder = useRef(new QualityLadder());
  useFrame((_state, delta) => {
    if (!useTwinStore.getState().autoQuality) return;
    const next = ladder.current.sample(delta, step);
    if (next !== null) onStep(next);
  });
  return null;
}

/** `?near=<m>` overrides the world camera's near plane, for A/B capture. */
function nearOverride(): number {
  // A near plane at 0 or beyond the far plane collapses the depth range, so
  // the capture override is bounded rather than trusted.
  return readFloatParam("near", 0.001, 100) ?? 0.12;
}

export function GameScene({ onReady }: { onReady: () => void }) {
  const qualityTier = useTwinStore((s) => s.qualityTier);
  const preset = useGameStore((s) => s.graphicsPreset);
  const graphics = blacksiteGraphics(qualityTier, preset);
  const fov = useGameStore((s) => s.fov);
  const [step, setStep] = useState<ResolutionStep>(FULL_RESOLUTION);

  return (
    <Canvas
      shadows={qualityTier > 0 ? "percentage" : false}
      dpr={dprAtStep(graphics.dpr, step, window.devicePixelRatio)}
      camera={{
        fov,
        // The viewmodel has its own pass now, so the world camera only has to
        // resolve the world. `?near=` overrides it for capture experiments.
        near: nearOverride(),
        far: 26000,
        position: [1018, 3, 1410],
      }}
      gl={{
        powerPreference: "high-performance",
        antialias: true,
        logarithmicDepthBuffer: true,
      }}
      onCreated={({ camera }) => {
        camera.rotation.order = "YXZ";
        if (camera instanceof THREE.PerspectiveCamera) camera.updateProjectionMatrix();
      }}
    >
      <Suspense fallback={null}>
        <CombatWorld onReady={onReady} graphics={graphics} />
        {/* A new tier or preset is a new cost: judge it from the start. */}
        <AdaptiveResolution
          key={`${qualityTier}-${preset}`}
          step={step}
          onStep={setStep}
        />
      </Suspense>
    </Canvas>
  );
}
