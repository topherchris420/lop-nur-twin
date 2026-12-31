import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
} from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { EffectPass, RenderPass } from "postprocessing";
import { Bloom, EffectComposer, N8AO, SMAA, Vignette } from "@react-three/postprocessing";
import {
  AgXToneMappingEffect,
  AnamorphicStreaksPass,
  CameraMotionBlurEffect,
  LensArtifactsEffect,
  OpticalLensDirtAndFlareEffect,
} from "@/gfx/postfx";
import { useTwinStore } from "@/lib/store";
import { readEnumParam, readFlag, readIntParam } from "@/lib/params";
import { sunState } from "@/lib/sunState";
import { CombatScreenEffect, HdrGuardEffect, setPostExposure } from "./screenEffects";
import { ViewmodelCompositePass, setViewmodelPassMounted } from "./viewmodelPass";
import { HeatHazeEffect } from "./heatHaze";
import { mirageState } from "../world/mirage";
import { game } from "../core/gameState";
import { useGameStore } from "../core/gameStore";
import { B } from "../characters/rig";
import { rigState } from "../pilot/rigState";
import { AerialPerspectiveEffect } from "./aerialPerspective";
import { BODYCAM_DISTORTION, bodycamLens, rollingShutterSkew } from "./bodycamLens";
import { BodycamLensEffect } from "./bodycamLensEffect";
import { FaceMosaicEffect } from "./faceMosaic";
import { EyeAdaptationPass } from "./eyeAdaptation";
import { groundAmbientOcclusion } from "./groundedAO";
import { CameraJitter, JitteredRenderPass, TemporalAAPass } from "./temporalAA";
import {
  compileComposerFrame,
  warmProgramsThenRender,
} from "@/components/scene/programWarmup";

/**
 * The top tier's post stack: a camera looking across a hot, bright lakebed.
 *
 *   Scene (HDR linear)          lit by the probe grids of ../gi
 *     -> HdrGuard               finite radiance clamp (NaN/Inf protection)
 *     -> N8AO                   metre-scale occlusion: full in shade, a contact line in sun
 *     -> AerialPerspective      height fog toward the sky's own horizon, sun shafts
 *     -> TemporalAA             jittered frames averaged where they show the same place
 *     -> EyeAdaptation          meters the world, sets the stops AgX adds
 *     -> HeatHaze               distant air wavers (the visible face of world/mirage.ts)
 *     -> Viewmodel              the weapon, composited unfogged and unoccluded
 *     -> Bloom                  dual-filter mipmap highlight bloom
 *     -> AnamorphicStreaks      anamorphic horizontal lens flares
 *     -> OpticalLensDirtFlare   restrained solar ghosts, lens dust under glare
 *     -> AgXToneMapping         log-contrast AgX, CDL and split tone
 *     -> CombatScreenFeedback   directional hit flash, suppression, low-health vignette
 *     -> CameraMotionBlur       dynamic velocity-driven rotation/slide/sprint motion blur
 *     -> Vignette               natural optical corner falloff
 *     -> SMAA                   edges of the weapon, which temporal AA cannot follow
 *     -> LensArtifacts          light chromatic aberration + film grain
 *
 * Through the body camera (`?bodycam=0` for the clean lens), FaceMosaic runs on
 * the world before the weapon, BodycamLens takes LensArtifacts' place, and
 * `BODYCAM` below lays its grade over `LOOK`.
 *
 * The grade is a confident one on purpose. Scene-linear sunlit sand is ~0.42
 * and its shade ~0.08: exposure puts the sand near 0.5 display and the shade
 * near 40 of 255, so the darkest occluded corners and dark paint reach a real
 * black, and the slope lets the sun clip to white instead of stopping at 238.
 * Bloom and streak thresholds sit well above anything diffuse (lit cloud
 * crowns peak near 3), so only the sun, its corona and real emitters glow.
 */

const LOOK = {
  day: {
    // Sunlit sand (~0.42 scene-linear) lands near 0.5 display; shade (~0.08)
    // near 40 of 255; the darkest crevices and dark paint reach single
    // digits; the slope above 1 lets the sun and its corona clip to white.
    exposure: 0.445,
    // `key` is the luminance the eye meters at the spawn, which this exposure
    // was set by, so that view keeps it.
    adaptation: { key: 0.39, strength: 0.4, range: [-0.8, 1.1] },
    slope: 1.18,
    offset: 0,
    power: 1.1,
    saturation: 1.14,
    logContrast: 1.1,
    // Evening gold in the highlights only; shade goes slate blue.
    shadowTint: new THREE.Color(0.95, 0.98, 1.05),
    highlightTint: new THREE.Color(1.06, 1.0, 0.92),
    bloomIntensity: 0.55,
    bloomThreshold: 2.5,
    streakIntensity: 0.12,
    streakThreshold: 8.0,
    sunFlareIntensity: 0.12,
    dirtIntensity: 0.12,
    grain: 0.018,
    aberration: 0.00035,
    radialBlur: 0.00045,
    aoRadius: 1.1,
    aoIntensity: 3.0,
    aoFalloff: 2.0,
    vignette: 0.5,
    motionBlurIntensity: 0.42,
    // Dust hangs in evening air: the ranges are a tone, not a drawing.
    fogDensity: 0.00026,
    fogFalloff: 1 / 900,
    fogStart: 160,
    shafts: 0.5,
  },
  night: {
    // Moonlit sand is ~0.027 scene-linear; this lifts it to a dim, readable
    // ~30 of 255 with the sky darker still and the moon clipping to white.
    // Low saturation stands in for the eye's night vision.
    exposure: 0.9,
    adaptation: { key: 0.029, strength: 0.3, range: [-1.2, 0.5] },
    slope: 1.14,
    offset: 0.048,
    power: 1.06,
    saturation: 0.7,
    logContrast: 1.035,
    shadowTint: new THREE.Color(0.9, 0.98, 1.12),
    highlightTint: new THREE.Color(1.0, 1.0, 1.02),
    bloomIntensity: 0.8,
    bloomThreshold: 0.9,
    streakIntensity: 0.5,
    streakThreshold: 1.6,
    sunFlareIntensity: 0,
    dirtIntensity: 0.25,
    grain: 0.018,
    aberration: 0.0009,
    radialBlur: 0.0012,
    aoRadius: 1.1,
    aoIntensity: 2.2,
    aoFalloff: 2.0,
    vignette: 0.55,
    motionBlurIntensity: 0.9,
    fogDensity: 0.00016,
    fogFalloff: 1 / 900,
    fogStart: 160,
    shafts: 0,
  },
} as const;

/**
 * What a body camera changes. A small sensor behind a plastic lens: it holds
 * fewer stops than an eye, so the sky clips and shade goes black; its iris is
 * strong but late, so stepping out of a hangar whites the picture out before it
 * settles; its colour is thin and a little cold. No anamorphic streaks: those
 * belong to cinema glass.
 */
const BODYCAM = {
  day: {
    exposure: 0.58,
    adaptation: { key: 0.39, strength: 0.68, range: [-1.5, 1.35], rates: [1.5, 0.8] },
    slope: 1.24,
    power: 1.18,
    saturation: 0.96,
    logContrast: 1.17,
    shadowTint: new THREE.Color(0.96, 0.99, 1.03),
    highlightTint: new THREE.Color(1.04, 1.0, 0.94),
    bloomIntensity: 0.8,
    bloomThreshold: 1.5,
    streakIntensity: 0,
    sunFlareIntensity: 0.2,
    dirtIntensity: 0.22,
    grain: 0.06,
    aberration: 0.0045,
    vignette: 0.3,
    motionBlurIntensity: 0.55,
  },
  night: {
    exposure: 1.0,
    adaptation: { key: 0.029, strength: 0.5, range: [-1.6, 0.8], rates: [1.5, 0.8] },
    offset: 0.03,
    power: 1.16,
    saturation: 0.5,
    logContrast: 1.1,
    streakIntensity: 0,
    grain: 0.13,
    aberration: 0.0045,
    vignette: 0.5,
  },
} as const;

/** The parts of the body camera's lens that are the same day and night. */
const BODYCAM_LENS = {
  distortion: BODYCAM_DISTORTION,
  sharpen: 0.45,
  softness: 1.4,
  chroma: 0.6,
  vignette: 0.5,
} as const;
/** The same pass as a clean lens, behind the menus. */
const FLAT_LENS = {
  distortion: 0,
  sharpen: 0,
  softness: 0,
  chroma: 0,
  vignette: 0,
} as const;

/** `?ao=0` / `?ao=1` overrides the occlusion pass, for A/B capture. */
function aoOverride(): boolean | null {
  const raw = readEnumParam("ao", ["0", "1"] as const);
  return raw === null ? null : raw === "1";
}

/**
 * `?stage=<n>` mounts only the first n passes of the chain, for bisecting a
 * misbehaving pass against a captured frame. 0 (the default) means all of them.
 */
function stageLimit(): number {
  return readIntParam("stage", 0, 16) ?? 0;
}

/** `?taa=0` and `?adapt=0` leave one pass out, for A/B capture. */
function passEnabled(name: "taa" | "adapt"): boolean {
  return readEnumParam(name, ["0", "1"] as const) !== "0";
}

/** `?aoview=1` shows the occlusion buffer alone, for tuning it. */
function aoView(): boolean {
  return readFlag("aoview");
}

/** `?minpost=1` mounts only the tone mapper, for bisecting the chain. */
function minimalPost(): boolean {
  return readFlag("minpost");
}

/** Shared handle so the game layer can drive the combat feedback pass. */
let activeCombatEffect: CombatScreenEffect | null = null;

export function getCombatScreenEffect(): CombatScreenEffect | null {
  return activeCombatEffect;
}

const _scratchVec3 = new THREE.Vector3();
const _prevEuler = new THREE.Euler(0, 0, 0, "YXZ");
const _head = new THREE.Vector3();
/** From the head bone, at the top of the neck, to the middle of the helmet. */
const HEAD_CENTRE = new THREE.Vector3(0, 0.12, -0.01);

export function CombatEffects({ occlusionAndGlare }: { occlusionAndGlare: boolean }) {
  const night = useTwinStore((s) => s.night);
  const [aoEnabled] = useState(() => aoOverride() ?? true);
  const [minimal] = useState(minimalPost);
  const [showAo] = useState(aoView);
  const [stage] = useState(stageLimit);
  const [temporal] = useState(() => passEnabled("taa") && !minimal && stage === 0);
  const [adaptive] = useState(() => passEnabled("adapt") && !minimal && stage === 0);
  const inMatch = useGameStore((s) => s.screen === "playing");
  const blur = useGameStore((s) => s.motionBlur);
  const reduced = useTwinStore((s) => s.reducedMotion);
  const filmGrain = useGameStore((s) => s.filmGrain);
  // Which passes are mounted follows the setting alone, so starting a match
  // links no shader; whether they show follows the screen.
  const bodyCamera = useGameStore((s) => s.bodyCamera) && stage === 0;
  const mounted = useGameStore(
    (s) => s.screen !== "menu" && !(s.screen === "loadout" && s.loadoutOrigin === "menu"),
  );
  const recording = bodyCamera && mounted;
  const look = useMemo(() => {
    const time = night ? "night" : "day";
    return recording ? { ...LOOK[time], ...BODYCAM[time] } : LOOK[time];
  }, [night, recording]);

  const camera = useThree((s) => s.camera);

  const guard = useMemo(() => new HdrGuardEffect({ ceiling: 40 }), []);
  // A second guard after the weapon is drawn, in a pass of its own: the
  // viewmodel renders straight into the buffer after the first guard, and
  // bloom's mip chain reads its pass's input, so a guard merged into the
  // bloom pass would not protect it. One NaN pixel on the weapon otherwise
  // blacks out the whole frame through the bloom chain.
  const lateGuard = useMemo(
    () => new EffectPass(camera, new HdrGuardEffect({ ceiling: 40 })),
    [camera],
  );
  useEffect(() => () => lateGuard.dispose(), [lateGuard]);
  const aerial = useMemo(() => new AerialPerspectiveEffect(), []);
  // The fog runs in a pass of its own, before the heat haze. Merged into one
  // pass the haze (a convolution) samples the pass's input, so either it
  // undoes the fog (fog first) or the fog is decided by an undisplaced depth
  // for a displaced colour (haze first): a mountain crest shifted a pixel
  // into the sky stayed unfogged, a dark hairline along every ridge.
  const aerialPass = useMemo(() => new EffectPass(camera, aerial), [camera, aerial]);
  useEffect(() => () => aerialPass.dispose(), [aerialPass]);
  const haze = useMemo(() => new HeatHazeEffect(), []);
  const combat = useMemo(() => new CombatScreenEffect(), []);
  const adaptation = useMemo(() => new EyeAdaptationPass(), []);
  const agx = useMemo(
    () => new AgXToneMappingEffect({ adaptation: adaptation.output }),
    [adaptation],
  );
  const jitter = useMemo(() => new CameraJitter(), []);
  const temporalAA = useMemo(
    () => new TemporalAAPass(jitter, camera as THREE.PerspectiveCamera),
    [jitter, camera],
  );
  // Only with the pass that undoes it: nothing else puts the camera back.
  const renderPass = useMemo(
    () => (scene: THREE.Scene, view: THREE.Camera) =>
      temporal
        ? new JitteredRenderPass(scene, view, jitter)
        : new RenderPass(scene, view),
    [temporal, jitter],
  );
  const opticalFlare = useMemo(() => new OpticalLensDirtAndFlareEffect(), []);
  const motionBlur = useMemo(() => new CameraMotionBlurEffect(), []);
  const lens = useMemo(() => new LensArtifactsEffect(), []);
  const bodycam = useMemo(() => new BodycamLensEffect(adaptation.output), [adaptation]);
  const mosaic = useMemo(() => new FaceMosaicEffect(), []);
  const viewmodelPass = useMemo(() => new ViewmodelCompositePass(), []);
  const streaks = useMemo(
    () =>
      new AnamorphicStreaksPass({
        iterations: 4,
        resolutionScale: 4,
        tint: "#93b6ff",
      }),
    [],
  );

  useEffect(() => () => guard.dispose(), [guard]);
  useEffect(() => () => aerial.dispose(), [aerial]);
  // The composer wraps effects in EffectPasses without ever setting an
  // effect's mainCamera (only EffectGroup does), so the aerial perspective
  // never saw the camera: its matrices stayed identity, distances came out
  // ten thousand times too long and the fog followed screen height instead
  // of range. Hand it the camera directly.
  useLayoutEffect(() => {
    aerial.mainCamera = camera;
  }, [aerial, camera]);

  // Linking this stack on its first frame held the page; warm it inside the
  // commit, after the composer has added its passes, the same way the twin's
  // post stack does. The composer frame compiles the scene, the occlusion and
  // bloom chains, the new sky and fog, and the weapon pass in one walk.
  const get = useThree((s) => s.get);
  const composer = useRef<ComponentRef<typeof EffectComposer>>(null);
  // A preset switch changes the drawing buffer without a CSS resize. Resize
  // the HDR targets as well, including temporal history, before warming them.
  const dpr = useThree((s) => s.viewport.dpr);
  useLayoutEffect(() => {
    const { size } = get();
    composer.current?.setSize(size.width, size.height);
    void warmProgramsThenRender(
      get(),
      composer.current ? compileComposerFrame(composer.current) : undefined,
    );
  }, [get, dpr, occlusionAndGlare]);

  // N8AO multiplies sunlight too; make it occlude the ambient share only.
  const occlusion = useRef<unknown>(null);
  useLayoutEffect(() => {
    groundAmbientOcclusion(occlusion.current);
  });
  useEffect(() => () => combat.dispose(), [combat]);
  useEffect(() => () => agx.dispose(), [agx]);
  useEffect(() => () => adaptation.dispose(), [adaptation]);
  useEffect(() => () => temporalAA.dispose(), [temporalAA]);
  useEffect(() => () => opticalFlare.dispose(), [opticalFlare]);
  useEffect(() => () => motionBlur.dispose(), [motionBlur]);
  useEffect(() => () => lens.dispose(), [lens]);
  useEffect(() => () => bodycam.dispose(), [bodycam]);
  useEffect(() => () => mosaic.dispose(), [mosaic]);
  // The rig draws the world wider, and the HUD opens the crosshair, for the
  // lens that is on screen. Nothing else sets this.
  useLayoutEffect(() => {
    bodycamLens.distortion = recording && !minimal ? BODYCAM_DISTORTION : 0;
    return () => {
      bodycamLens.distortion = 0;
    };
  }, [recording, minimal]);
  useEffect(() => () => streaks.dispose(), [streaks]);
  useEffect(() => {
    setViewmodelPassMounted(true);
    return () => setViewmodelPassMounted(false);
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    // For tools: `__adaptation.inspect()` reads what the eye metered.
    Object.assign(globalThis, { __adaptation: adaptation });
  }, [adaptation]);

  useEffect(() => {
    activeCombatEffect = combat;
    return () => {
      if (activeCombatEffect === combat) activeCombatEffect = null;
    };
  }, [combat]);

  useEffect(() => {
    setPostExposure(look.exposure);
    adaptation.configure(look.adaptation);
    agx.exposure = look.exposure;
    agx.slope = look.slope;
    agx.offset = look.offset;
    agx.power = look.power;
    agx.saturation = look.saturation;
    agx.logContrast = look.logContrast;
    agx.setSplitTone(look.shadowTint, look.highlightTint);

    aerial.configure({
      density: look.fogDensity,
      falloff: look.fogFalloff,
      start: look.fogStart,
      shafts: look.shafts,
    });

    streaks.intensity = look.streakIntensity;
    streaks.threshold = look.streakThreshold;

    opticalFlare.sunFlareIntensity = look.sunFlareIntensity;
    opticalFlare.dirtIntensity = look.dirtIntensity;

    motionBlur.intensity = inMatch && blur && !reduced ? look.motionBlurIntensity : 0;

    lens.grainIntensity = filmGrain ? look.grain : 0;
    lens.aberration = look.aberration;
    lens.blurStrength = look.radialBlur;
    bodycam.set({
      ...(recording ? BODYCAM_LENS : FLAT_LENS),
      aberration: recording ? look.aberration : 0,
      noise: filmGrain ? look.grain : 0,
      skew: 0,
    });
  }, [
    bodycam,
    recording,
    adaptation,
    agx,
    aerial,
    lens,
    streaks,
    opticalFlare,
    motionBlur,
    look,
    filmGrain,
    blur,
    reduced,
    inMatch,
  ]);

  // Track previous camera angles for velocity motion blur
  const lastState = useRef({
    yaw: 0,
    pitch: 0,
    roll: 0,
    initialized: false,
    playing: false,
  });

  useFrame((_state, delta) => {
    haze.drive(game.time, night ? 0 : mirageState.strength);
    const dt = Math.max(0.001, Math.min(0.1, delta));

    if (occlusionAndGlare) {
      // Screen-space sun position and muzzle flash for the optical flare.
      _scratchVec3.copy(camera.position).addScaledVector(sunState.direction, 1000);
      _scratchVec3.project(camera);
      const inFront = _scratchVec3.z < 1.0 && sunState.direction.y > 0;
      const sunUvX = _scratchVec3.x * 0.5 + 0.5;
      const sunUvY = _scratchVec3.y * 0.5 + 0.5;
      opticalFlare.setSunScreenPos(sunUvX, sunUvY, inFront);

      const timeSinceFire = game.time - game.player.lastFireTime;
      opticalFlare.muzzleFlashIntensity =
        timeSinceFire >= 0 && timeSinceFire < 0.09 ? 1.0 - timeSinceFire / 0.09 : 0;
    }

    // Dynamic camera velocity motion blur
    _prevEuler.setFromQuaternion(camera.quaternion, "YXZ");
    const curYaw = _prevEuler.y;
    const curPitch = _prevEuler.x;
    const curRoll = _prevEuler.z;

    if (!lastState.current.initialized || lastState.current.playing !== inMatch) {
      lastState.current = {
        yaw: curYaw,
        pitch: curPitch,
        roll: curRoll,
        initialized: true,
        playing: inMatch,
      };
    }

    let dYaw = curYaw - lastState.current.yaw;
    // Normalize angular wrapping across +/- PI
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;

    const dPitch = curPitch - lastState.current.pitch;
    const dRoll = curRoll - lastState.current.roll;

    lastState.current.yaw = curYaw;
    lastState.current.pitch = curPitch;
    lastState.current.roll = curRoll;

    // Screen velocity: yaw turns create horizontal sweep, pitch tilts create vertical sweep
    const rotVelX = (-dYaw / dt) * 0.016;
    const rotVelY = (-dPitch / dt) * 0.016;
    const rollVel = (dRoll / dt) * 0.02;

    // Linear motion (sprint / sliding expansion blur)
    const playerSpeed = game.player.speed ?? 0;
    const forwardVel = Math.min(
      0.045,
      (playerSpeed / 8.0) * (game.player.state === "slide" ? 0.035 : 0.018),
    );

    // A turn also leans what the sensor reads row by row.
    bodycam.set({
      skew:
        recording && inMatch && !reduced
          ? rollingShutterSkew(dYaw / dt, rigState.horizontalFovDeg)
          : 0,
    });

    // The faces in view, where they are drawn rather than where they are.
    mosaic.begin();
    if (recording) {
      camera.updateMatrixWorld();
      for (const actor of game.actors) {
        const head = game.characters?.bonesOf(actor.id)?.[B.head];
        if (!head) continue;
        _head.copy(HEAD_CENTRE).applyMatrix4(head.matrixWorld);
        mosaic.add(_head, camera as THREE.PerspectiveCamera);
      }
    }
    mosaic.commit();

    motionBlur.setVelocity(rotVelX, rotVelY);
    motionBlur.setRollVelocity(rollVel);
    motionBlur.setForwardVelocity(forwardVel);
  });

  if (minimal) {
    return (
      <EffectComposer
        ref={composer}
        multisampling={0}
        frameBufferType={THREE.HalfFloatType}
      >
        <primitive object={viewmodelPass} />
        <primitive object={agx} />
      </EffectComposer>
    );
  }

  const upTo = stage === 0 ? 99 : stage;
  const passes: ReactElement[] = [];

  // Always first: finite radiance guard
  passes.push(<primitive key="guard" object={guard} />);
  if (occlusionAndGlare && upTo >= 7) {
    passes.push(
      <N8AO
        key="ao"
        ref={occlusion}
        aoRadius={look.aoRadius}
        intensity={aoEnabled ? look.aoIntensity : 0}
        distanceFalloff={look.aoFalloff}
        renderMode={showAo ? 1 : 0}
        halfRes
      />,
    );
  }
  // The fog first, in its own pass (see `aerialPass`); before the weapon,
  // which must never be fogged.
  if (upTo >= 2) passes.push(<primitive key="aerial" object={aerialPass} />);
  // On fogged light, or the history would hold a crest at two fog densities.
  // Before the haze, whose wavering it would average away, and before the
  // weapon, which has a camera of its own.
  if (temporal) passes.push(<primitive key="taa" object={temporalAA} />);
  if (adaptive) passes.push(<primitive key="adaptation" object={adaptation} />);
  // Heat haze on the world only: before the first-person weapon is composited,
  // because the depth it reads is the world's, not the rifle's. It displaces
  // the already fogged image, so fog and colour always agree.
  if (upTo >= 2) passes.push(<primitive key="haze" object={haze} />);
  // Over the finished world and under the weapon: it reads the world's depth,
  // and a rifle raised across a face must stay a rifle.
  if (bodyCamera) passes.push(<primitive key="mosaic" object={mosaic} />);
  // After occlusion, before bloom, so the rifle shares the world's glare
  // and AgX without being darkened by the ambient-occlusion pass.
  passes.push(<primitive key="viewmodel" object={viewmodelPass} />);
  passes.push(<primitive key="lateGuard" object={lateGuard} />);
  if (occlusionAndGlare && upTo >= 2) {
    passes.push(
      <Bloom
        key="bloom"
        mipmapBlur
        intensity={look.bloomIntensity}
        luminanceThreshold={look.bloomThreshold}
        luminanceSmoothing={0.6}
        radius={0.84}
      />,
    );
  }
  if (occlusionAndGlare && upTo >= 3) {
    passes.push(<primitive key="streaks" object={streaks} />);
    passes.push(<primitive key="opticalFlare" object={opticalFlare} />);
  }
  passes.push(<primitive key="agx" object={agx} />);
  if (upTo >= 4) {
    passes.push(<primitive key="combat" object={combat} />);
    passes.push(<primitive key="motionBlur" object={motionBlur} />);
    passes.push(
      <Vignette key="vignette" eskil={false} offset={0.3} darkness={look.vignette} />,
    );
  }
  if (upTo >= 5) passes.push(<SMAA key="smaa" />);
  if (upTo >= 6) {
    passes.push(
      bodyCamera ? (
        <primitive key="bodycam" object={bodycam} />
      ) : (
        <primitive key="lens" object={lens} />
      ),
    );
  }

  return (
    <EffectComposer
      ref={composer}
      multisampling={0}
      frameBufferType={THREE.HalfFloatType}
      renderPass={renderPass}
    >
      {passes}
    </EffectComposer>
  );
}

export default CombatEffects;
