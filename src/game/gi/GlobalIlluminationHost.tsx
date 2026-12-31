import { useEffect, useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { flattenFactor, terrainHeight } from "@/lib/terrain";
import { readEnumParam, readFlag } from "@/lib/params";
import { groundLight } from "../render/skyModel";
import { collectVoxelSources } from "./voxelScene";
import { setActiveIllumination } from "./eyeProbes";
import { averageTextureColor } from "./textureAverage";
import { installGlobalIllumination } from "./giShaders";
import { GlobalIllumination, type GiLight, type GroundSample } from "./probeVolume";

/**
 * Mounts the global illumination system over the combat scene.
 *
 * Mounted after the structures and the clutter, because it reads them out of
 * the scene graph in an effect, the way `CollisionBaker` does. `?gi=0` leaves
 * it out, for A/B capture; `?giview=1` shows the indirect light alone.
 */

/** Linear albedo of the ground, as the terrain and pavement shade on average. */
const DESERT = new THREE.Color(0.36, 0.285, 0.2);
const PAVED = new THREE.Color(0.33, 0.3, 0.25);

function groundSample(x: number, z: number, out: GroundSample): void {
  const open = flattenFactor(x, z);
  out.height = terrainHeight(x, z);
  out.r = PAVED.r + (DESERT.r - PAVED.r) * open;
  out.g = PAVED.g + (DESERT.g - PAVED.g) * open;
  out.b = PAVED.b + (DESERT.b - PAVED.b) * open;
}

/** The parts of the scene that stand still and block light. */
const STATIC_ROOT = /^(?:structures|ground-clutter|flightline-)/;

export function GlobalIlluminationHost() {
  const scene = useThree((s) => s.scene);
  // Before the first material links: the chunks and the number of grids are
  // both part of a program, and either arriving late would relink everything.
  const system = useMemo(() => {
    if (readEnumParam("gi", ["0", "1"] as const) === "0") return null;
    if (!installGlobalIllumination(readFlag("giview"))) return null;
    return new GlobalIllumination(groundSample);
  }, []);

  useLayoutEffect(() => {
    if (!system) return;
    scene.add(system.far, system.near);
    setActiveIllumination(system);
    return () => {
      setActiveIllumination(null);
      scene.remove(system.far, system.near);
      system.dispose();
    };
  }, [scene, system]);

  useEffect(() => {
    if (!system) return;
    const roots: THREE.Object3D[] = [];
    scene.traverse((object) => {
      if (STATIC_ROOT.test(object.name)) roots.push(object);
    });
    system.setSources(collectVoxelSources(roots, averageTextureColor));
    if (import.meta.env.DEV) {
      const dev = globalThis as { __gi?: GlobalIllumination };
      dev.__gi = system;
      return () => {
        if (dev.__gi === system) delete dev.__gi;
      };
    }
  }, [scene, system]);

  const light = useMemo<GiLight>(
    () => ({
      keyDirection: groundLight.keyDirection,
      keyColor: groundLight.keyColor,
      keyIntensity: 0,
      skyFill: groundLight.skyFill,
      groundFill: groundLight.groundFill,
      sky: null,
      skyIntensity: 1,
    }),
    [],
  );

  useFrame(({ gl, camera }, delta) => {
    if (!system) return;
    light.keyIntensity = groundLight.keyIntensity;
    light.sky = scene.environment;
    light.skyIntensity = scene.environmentIntensity;
    system.update(gl, camera.position, light, delta * 1000);
  });

  return null;
}
