import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { Sky } from "three/addons/objects/Sky.js";
import { useTwinStore } from "@/lib/store";
import { terrainHeight } from "@/lib/terrain";
import { mulberry32, SITE_SEED } from "@/lib/noise";
import { sunState } from "@/lib/sunState";
import { basinReflections } from "@/gfx/basinReflections";
import {
  GROUND_SUN,
  SUN,
  groundSunElevationRad,
  sunElevationRad,
} from "@/game/render/environment";
import { createSkyDome } from "@/game/render/skyDome";
import {
  GROUND_MOON_DIRECTION,
  groundLight,
  updateSkyUniforms,
} from "@/game/render/skyModel";
import { ENVIRONMENT_ENTITY_ID, SITE_SIZE } from "@/lib/layout";
import { climateDustFactor, getClimateMonth } from "@/lib/siteData";
import { getQualityProfile } from "@/lib/quality";

const SUN_DISTANCE = 1800;
const SHADOW_FOCUS = new THREE.Vector3(1018, 0, 1410);
const FOG_DENSITY_DAY = 0.0003;
/** Where the moon's directional light sits; its direction is `sunState.moonDirection`. */
const MOON_POSITION = sunState.moonDirection.clone().multiplyScalar(1400).toArray();

const DAY = {
  fogColor: new THREE.Color("#d6cbb9"),
  hemiSky: new THREE.Color("#c3d8ed"),
  hemiGround: new THREE.Color("#b39d78"),
  sunWarm: new THREE.Color("#ffe8c9"),
  sunLow: new THREE.Color("#ff9448"),
};
const NIGHT = {
  fogColor: new THREE.Color("#0d1420"),
  hemiSky: new THREE.Color("#1b2839"),
  hemiGround: new THREE.Color("#14110d"),
};

/**
 * The ground camera's light. A clear desert noon is a hard warm key over a
 * weak, blue sky fill: shade on the lakebed sits near a fifth of the sunlit
 * sand, and the fill is the sky's colour, so shadows go blue and lit faces go
 * warm. Most of the fill comes from the sky radiance map (`environment.ts`);
 * the hemisphere light is only a small cool/warm bias on top of it, because a
 * uniform wash was what flattened every surface to mid-grey.
 *
 * At night the shadow-casting key moves to the moon, so moonlight has a
 * direction, a source in the sky and shadows of its own.
 */
const GROUND = {
  // An evening sun seventeen degrees up. It strikes level sand at a glance, so the
  // same light that puts a wall well past white leaves the ground only a few
  // stops over its shade; the key is set by the ground, which is most of the
  // frame, and lands it where the grade below expects sunlit sand.
  sunKey: 34,
  sunLow: new THREE.Color(1.0, 0.44, 0.17),
  sunWarm: new THREE.Color(1.0, 0.77, 0.5),
  hemiScale: 0.04,
  hemiSky: new THREE.Color(0.55, 0.7, 1.0),
  hemiGround: new THREE.Color(0.62, 0.48, 0.32),
  // The horizon haze `skyModel.ts` draws, for tiers where scene fog is the
  // only aerial perspective.
  fogDay: new THREE.Color("#a7a6af"),
  fogNight: new THREE.Color("#161c27"),
  // A low moon, so its light on the ground is ~0.33 of this. Moonlit sand
  // then sits near 0.027 scene-linear, which the night grade lifts to a dim,
  // readable luma ~30 with the moon itself white and blooming.
  moonKey: 0.85,
  moonColor: new THREE.Color(0.66, 0.75, 1.0),
};

/** The shared renderer-transform owner, including scenes with their own lighting. */
export function useRendererToneMapping({
  postprocessing,
  exposure = 1.05,
  restoreOnUnmount = false,
}: {
  postprocessing: boolean;
  exposure?: number;
  restoreOnUnmount?: boolean;
}) {
  const { gl } = useThree();
  // A layout effect, like the fog below: tone mapping is part of every lit
  // program's key, so setting it after the first frame compiles them all twice.
  useLayoutEffect(() => {
    const previousToneMapping = gl.toneMapping;
    const previousExposure = gl.toneMappingExposure;
    gl.toneMapping = postprocessing ? THREE.NoToneMapping : THREE.AgXToneMapping;
    gl.toneMappingExposure = exposure;
    return () => {
      if (!restoreOnUnmount) return;
      gl.toneMapping = previousToneMapping;
      gl.toneMappingExposure = previousExposure;
    };
  }, [gl, postprocessing, exposure, restoreOnUnmount]);
}

/**
 * On the ground the site's shadow map is redrawn once in this many frames. It
 * was half of every draw call in a match, for a box that stands still under a
 * sun that does too. The fastest thing in it, a truck, goes half a metre
 * between redraws at 60 fps, under two of the map's 0.29 m texels and well
 * inside its bias, and near the player the cascade is redrawn every frame.
 */
const SITE_SHADOW_FRAMES = 3;

export interface AtmosphereProps {
  /**
   * Tune for a camera standing on the ground rather than flying over it.
   *
   * The two cameras want genuinely different light, and the difference is not
   * a matter of taste. From five kilometres up you are looking almost entirely
   * at horizontal surfaces, so the ratio between sun and sky barely shows and
   * a shadow map spanning the whole site is the right call. At eye level the
   * frame is mostly *vertical* surfaces, and the sun-to-sky ratio is the only
   * thing that gives them form — at the aerial balance a barrier's top face
   * and its front face came out one luma value apart, which is why everything
   * read as flat plastic. A site-wide shadow map is also 0.98 m per texel,
   * which cannot resolve anything smaller than a building.
   *
   * So this switches both, and only for the ground camera: the twin keeps the
   * balance and the frustum it was tuned with.
   */
  groundLevel?: boolean;
}

export function Atmosphere({ groundLevel = false }: AtmosphereProps = {}) {
  const night = useTwinStore((s) => s.night);
  const qualityTier = useTwinStore((s) => s.qualityTier);
  const environmentMonth = useTwinStore((s) => s.environmentMonth);
  const reducedMotion = useTwinStore((s) => s.reducedMotion);
  const climate = getClimateMonth(environmentMonth);
  const dustFactor = climateDustFactor(climate);
  const quality = getQualityProfile(qualityTier);
  const { scene } = useThree();

  // A box around the built-up area rather than the whole site: 300 m at 2048
  // is a 0.29 m texel against 0.98 m, and the near cascade covers what is
  // still too small for that.
  const shadowExtent = groundLevel ? 300 : 1000;
  // Clear-sky desert is a hard key and a comparatively weak sky. Shadowed sand
  // measured 0.54 of lit sand, where it should sit nearer 0.2 — the key was
  // being swamped, so nothing had a lit side and a shade side.
  const SUN_KEY = groundLevel ? GROUND.sunKey : 3.9;
  const HEMI_SCALE = groundLevel ? GROUND.hemiScale : 0.78;
  // Cloud self-shadow samples on the ground sky: the dome is the most
  // expensive pixel on screen, so the lower tiers take fewer.
  const cloudTaps = qualityTier >= 3 ? 3 : qualityTier >= 2 ? 2 : 0;

  const sky = useMemo((): THREE.Mesh => {
    if (groundLevel) return createSkyDome(cloudTaps);
    const s = new Sky();
    s.scale.setScalar(30000);
    const u = s.material.uniforms;
    // Sky includes a procedural cloud deck by default. Keep only sparse
    // high wisps over the basin; the dominant veil here is airborne dust.
    if (u.cloudCoverage) u.cloudCoverage.value = groundLevel ? 0.39 : 0.22;
    if (u.cloudScale) u.cloudScale.value = groundLevel ? 0.00034 : 0.00058;
    if (u.cloudDensity) u.cloudDensity.value = groundLevel ? 0.32 : 0.09;
    if (u.turbidity) u.turbidity.value = groundLevel ? 6.2 : 5.7;
    if (u.rayleigh) u.rayleigh.value = groundLevel ? 2.05 : 2.8;
    if (u.mieCoefficient) u.mieCoefficient.value = groundLevel ? 0.0085 : 0.008;
    if (u.mieDirectionalG) u.mieDirectionalG.value = groundLevel ? 0.8 : 0.85;
    return s;
  }, [groundLevel, cloudTaps]);
  useEffect(
    () => () => {
      sky.geometry.dispose();
      (sky.material as THREE.Material).dispose();
    },
    [sky],
  );

  const sunRef = useRef<THREE.DirectionalLight>(null);
  const moonRef = useRef<THREE.DirectionalLight>(null);
  const hemiRef = useRef<THREE.HemisphereLight>(null);
  const starsRef = useRef<THREE.Group>(null);
  /** 1 = full day, 0 = full night; eased toward the toggle each frame */
  const dayFactor = useRef(groundLevel && night ? 0 : 1);

  const fog = useMemo(() => new THREE.FogExp2(DAY.fogColor, FOG_DENSITY_DAY), []);
  // Fog is compiled into every lit program. A passive effect runs after the first
  // frame has rendered, which linked every shader in the scene without fog and then
  // linked them all again with it: 16 of the 33 programs at tier 2, ~1.5 s of blocked
  // main thread on an integrated GPU, spent on one frame nobody saw.
  useLayoutEffect(() => {
    scene.fog = fog;
    return () => {
      scene.fog = null;
    };
  }, [scene, fog]);

  // Tone mapping lives in exactly one place. On the top tier the composer's
  // AgX pass owns it and the renderer must stay linear (`Effects.tsx`);
  // below that the renderer applies AgX itself so every tier shares a look.
  useRendererToneMapping({ postprocessing: quality.postprocessing });

  // The orbital camera can also come right down to a facade. Give glass
  // and metal sky radiance there. Blacksite owns its own environment map.
  useLayoutEffect(() => {
    if (groundLevel) return;
    const previous = scene.environment;
    const intensity = scene.environmentIntensity;
    const probe = basinReflections();
    scene.environment = probe;
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = intensity;
      probe.dispose();
    };
  }, [scene, groundLevel]);

  // On the ground the moon is `GROUND_MOON_DIRECTION`. Publish it through
  // the shared sun state, so everything lit in a pass of its own (the weapon,
  // muzzle-flash light) is lit by the moon the world shows.
  useLayoutEffect(() => {
    if (!groundLevel) return;
    const previous = sunState.moonDirection.clone();
    sunState.moonDirection.copy(GROUND_MOON_DIRECTION);
    return () => {
      sunState.moonDirection.copy(previous);
    };
  }, [groundLevel]);

  // aim the sun's shadow frustum at the built-up area
  useEffect(() => {
    const sun = sunRef.current;
    if (!sun) return;
    sun.target.position.copy(SHADOW_FOCUS);
    scene.add(sun.target);
    return () => {
      scene.remove(sun.target);
    };
  }, [scene]);

  // adaptive quality: shrink the shadow map on the lowest tier
  useEffect(() => {
    const sun = sunRef.current;
    if (!sun) return;
    const size = quality.shadowMapSize;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.needsUpdate = true;
    }
  }, [quality.shadowMapSize]);

  const siteShadowAge = useRef(SITE_SHADOW_FRAMES);
  const scratchColor = useMemo(() => new THREE.Color(), []);
  const sunDir = useMemo(() => new THREE.Vector3(), []);
  const keyDir = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, delta) => {
    const target = night ? 0 : 1;
    const d = dayFactor.current;
    const next =
      reducedMotion || Math.abs(target - d) < 1e-4
        ? target
        : d + Math.sign(target - d) * Math.min(Math.abs(target - d), delta * 0.45);
    dayFactor.current = next;
    if (!groundLevel) scene.environmentIntensity = 0.018 + 0.622 * next;

    const elev = groundLevel ? groundSunElevationRad(next) : sunElevationRad(next);
    const az = THREE.MathUtils.degToRad(
      groundLevel ? GROUND_SUN.azimuthDeg : SUN.azimuthDeg,
    );
    sunDir.set(
      Math.sin(az) * Math.cos(elev),
      Math.sin(elev),
      -Math.cos(az) * Math.cos(elev),
    );

    const skyMaterial = sky.material as THREE.ShaderMaterial;
    skyMaterial.uniforms.sunPosition?.value.copy(sunDir);
    if (groundLevel) {
      updateSkyUniforms(
        sunDir,
        GROUND_MOON_DIRECTION,
        next,
        reducedMotion ? 0 : clock.elapsedTime,
        dustFactor,
      );
    }

    // On the ground the one shadow-casting key follows the moon once the sun
    // is down, so moonlight has a direction and shadows of its own.
    const moonKey = groundLevel && sunDir.y < 0;
    keyDir.copy(moonKey ? GROUND_MOON_DIRECTION : sunDir);

    const sun = sunRef.current;
    if (sun) {
      siteShadowAge.current += 1;
      if (groundLevel && (next !== d || siteShadowAge.current >= SITE_SHADOW_FRAMES)) {
        sun.shadow.needsUpdate = true;
        siteShadowAge.current = 0;
      }
      sun.position.copy(SHADOW_FOCUS).addScaledVector(keyDir, SUN_DISTANCE);
      const strength = THREE.MathUtils.clamp(Math.sin(elev), 0, 1);
      const seasonalSolar = THREE.MathUtils.clamp(
        (climate.solarKwhM2Day - 2) / 5.5,
        0,
        1,
      );
      sun.intensity =
        SUN_KEY *
        Math.pow(strength, 0.65) *
        THREE.MathUtils.lerp(0.82, 1.08, seasonalSolar);
      sun.color.lerpColors(
        groundLevel ? GROUND.sunLow : DAY.sunLow,
        groundLevel ? GROUND.sunWarm : DAY.sunWarm,
        THREE.MathUtils.clamp(strength * 2.2, 0, 1),
      );
      if (moonKey) {
        // Fades in as the sun's last light goes, so the hand-over is dark.
        const moonUp = THREE.MathUtils.smoothstep(-sunDir.y, 0.0, 0.12);
        sun.intensity = GROUND.moonKey * (1 - next) * moonUp;
        sun.color.copy(GROUND.moonColor);
      }
      sunState.intensity = sun.intensity;
      if (groundLevel) {
        groundLight.keyColor.copy(sun.color);
        groundLight.keyIntensity = sun.intensity;
      }
    }
    // Published for anything that has to aim at the same key mid-transition —
    // the near-field shadow cascade in `src/game/render/shadowCascade.ts`
    // cannot re-derive this from the `night` toggle without lagging the ease.
    // This stays the sun even when the ground's key is the moon: the weapon's
    // night key reads its height from here. The moon key is `groundLight`.
    sunState.direction.copy(sunDir);
    sunState.dayFactor = next;
    const moon = moonRef.current;
    if (moon) moon.intensity = groundLevel ? 0 : (1 - next) * 0.5;

    const hemi = hemiRef.current;
    if (hemi) {
      hemi.intensity = (0.16 + 0.46 * next) * HEMI_SCALE;
      if (groundLevel) {
        hemi.color.lerpColors(NIGHT.hemiSky, GROUND.hemiSky, next);
        hemi.groundColor.lerpColors(NIGHT.hemiGround, GROUND.hemiGround, next);
        groundLight.skyFill.copy(hemi.color).multiplyScalar(hemi.intensity);
        groundLight.groundFill.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
      } else {
        hemi.color.lerpColors(NIGHT.hemiSky, DAY.hemiSky, next);
        hemi.groundColor.lerpColors(NIGHT.hemiGround, DAY.hemiGround, next);
      }
    }
    if (groundLevel) {
      groundLight.keyDirection.copy(keyDir);
      groundLight.moonKey = moonKey;
      groundLight.dayFactor = next;
    }

    if (groundLevel) {
      fog.color.copy(scratchColor.lerpColors(GROUND.fogNight, GROUND.fogDay, next));
    } else {
      fog.color.copy(scratchColor.lerpColors(NIGHT.fogColor, DAY.fogColor, next));
    }
    fog.density =
      THREE.MathUtils.lerp(
        groundLevel ? 0.00045 : 0.00022,
        // Keep distant relief just legible in dry months. At the previous
        // fixed density the horizon was fully opaque even on a clear day.
        groundLevel
          ? 0.000098 + dustFactor * 0.00013
          : FOG_DENSITY_DAY * (0.72 + dustFactor * 0.5),
        next,
      ) *
      // On the top tier the composer's aerial perspective pass does this
      // job properly; scene fog stays only as a trace (and stays in every
      // program's key, so nothing recompiles).
      (groundLevel && quality.postprocessing ? 0.08 : 1);

    // The ground dome draws its own star field and Milky Way.
    if (starsRef.current) starsRef.current.visible = !groundLevel && next < 0.4;
  });

  return (
    <group name="atmosphere" userData={{ entityId: ENVIRONMENT_ENTITY_ID }}>
      <primitive object={sky} />
      <directionalLight
        ref={sunRef}
        castShadow={qualityTier > 0}
        position={[600, 1100, -600]}
        shadow-autoUpdate={!groundLevel}
        shadow-mapSize={[quality.shadowMapSize, quality.shadowMapSize]}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-camera-near={200}
        shadow-camera-far={4200}
        shadow-bias={-0.0004}
        // Normal bias exists to hide self-shadowing across one texel, so it
        // has to shrink with the texel or it detaches a shadow from its
        // caster. At the site-wide extent a texel is nearly a metre.
        // On the ground the sun is low over long, flat roofs, and one texel
        // of normal offset left wobbling acne bands on the far ones.
        shadow-normalBias={
          (shadowExtent / quality.shadowMapSize) * (groundLevel ? 1.8 : 1.2)
        }
      />
      <directionalLight
        ref={moonRef}
        position={MOON_POSITION}
        color="#9db4d8"
        intensity={0}
      />
      <hemisphereLight
        ref={hemiRef}
        intensity={0.6}
        color="#cfe2f8"
        groundColor="#b39d78"
      />
      <group ref={starsRef} visible={false}>
        <Stars
          radius={4000}
          depth={100}
          count={3500}
          factor={14}
          saturation={0}
          fade
          speed={reducedMotion ? 0 : 0.4}
        />
      </group>
      <DustLayer />
    </group>
  );
}

const DUST_DAY = new THREE.Color("#d8c393");
const DUST_NIGHT = new THREE.Color("#222a36");

/**
 * A soft round mote. Points drawn without a map are hard-edged squares,
 * which is what floated over the horizon in every frame.
 */
function makeDustMoteTexture(): THREE.CanvasTexture {
  const S = 64;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.45, "rgba(255,255,255,0.4)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Thin drifting dust field hugging the ground. */
function DustLayer() {
  const pointsRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.PointsMaterial>(null);
  const mote = useMemo(makeDustMoteTexture, []);
  useEffect(() => () => mote.dispose(), [mote]);
  const qualityTier = useTwinStore((state) => state.qualityTier);
  const environmentMonth = useTwinStore((state) => state.environmentMonth);
  const reducedMotion = useTwinStore((state) => state.reducedMotion);
  const climate = getClimateMonth(environmentMonth);
  const dustFactor = climateDustFactor(climate);
  const count = getQualityProfile(qualityTier).dustParticles;

  const { base, speeds, span } = useMemo(() => {
    const rand = mulberry32(SITE_SEED + 900);
    const span = SITE_SIZE * 0.82;
    const base = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const x = (rand() - 0.5) * span;
      const z = (rand() - 0.5) * span;
      base[i * 3] = x;
      base[i * 3 + 1] = terrainHeight(x, z) + 0.4 + rand() * rand() * 5;
      base[i * 3 + 2] = z;
      speeds[i] = 0.65 + rand() * 0.7;
    }
    return { base, speeds, span };
  }, [count]);

  const positions = useMemo(() => base.slice(), [base]);
  const windFrom = THREE.MathUtils.degToRad(climate.windDirectionDeg);
  const driftX = -Math.sin(windFrom) * climate.windSpeedMps;
  const driftZ = Math.cos(windFrom) * climate.windSpeedMps;

  const baseOpacity = 0.05 + dustFactor * 0.14;
  useFrame(({ clock }) => {
    // Dust is lit by whatever lights the plain: sunlit tan by day, and by
    // night nearly invisible. A fixed colour glowed tan against the stars.
    const material = materialRef.current;
    if (material) {
      const day = sunState.dayFactor;
      material.color.lerpColors(DUST_NIGHT, DUST_DAY, day);
      material.opacity = baseOpacity * (0.35 + 0.65 * day);
    }
    if (reducedMotion) return;
    const points = pointsRef.current;
    if (!points) return;
    const t = clock.elapsedTime;
    const attr = points.geometry.attributes.position;
    if (!attr) return;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < speeds.length; i++) {
      const bx = base[i * 3] ?? 0;
      const bz = base[i * 3 + 2] ?? 0;
      const s = speeds[i] ?? 3;
      let x = bx + t * s * driftX;
      let z = bz + t * s * driftZ;
      x = ((((x + span / 2) % span) + span) % span) - span / 2;
      z = ((((z + span / 2) % span) + span) % span) - span / 2;
      arr[i * 3] = x;
      arr[i * 3 + 2] = z;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        ref={materialRef}
        map={mote}
        size={2.4}
        sizeAttenuation
        color={DUST_DAY}
        transparent
        opacity={baseOpacity}
        depthWrite={false}
      />
    </points>
  );
}
