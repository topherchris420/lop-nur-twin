import { expect, it, vi } from "vitest";
import type * as THREE from "three";
import { bakeCloudVolume, createCloudVolume } from "./cloudVolume";
import { createSkyDome } from "./skyDome";
import { GROUND_SUN } from "./environment";

it("bakes consistent density and sun occlusion, with open boundaries", () => {
  const a = bakeCloudVolume(1, 0.45);
  const b = bakeCloudVolume(1, 0.45);
  expect(a.byteLength).toBe(128 * 128 * 24 * 2);
  expect(a.every((value, i) => value === b[i])).toBe(true);
  let cloud = 0,
    shaded = 0;
  for (let i = 0; i < a.length; i += 2) {
    if (a[i]! > 64) cloud++;
    if (a[i + 1]! < 80) shaded++;
  }
  expect(cloud).toBeGreaterThan(1500);
  expect(shaded).toBeGreaterThan(500);
  const layer = 128 * 128 * 2;
  expect(a.subarray(0, layer).every((v, i) => i % 2 || v === 0)).toBe(true);
  expect(a.subarray(-layer).every((v, i) => v === (i % 2 ? 255 : 0))).toBe(true);
});
it("keeps the low tier volume-free and releases each high tier upload independently", () => {
  const low = createSkyDome(0),
    high = createSkyDome(2),
    ultra = createSkyDome(3);
  const lowMat = low.material as THREE.ShaderMaterial;
  const highMat = high.material as THREE.ShaderMaterial;
  const ultraMat = ultra.material as THREE.ShaderMaterial;
  expect(lowMat.uniforms.cloudDeck).toBeUndefined();
  expect(highMat.defines.CLOUD_STEPS).toBe(12);
  expect(ultraMat.defines.CLOUD_STEPS).toBe(18);
  const map = highMat.uniforms.cloudDeck!.value as THREE.Data3DTexture;
  const other = createCloudVolume(GROUND_SUN.azimuthDeg, GROUND_SUN.dayElevationDeg);
  expect(other.image.data).toBe(map.image.data);
  expect(other).not.toBe(map);
  const release = vi.fn();
  map.addEventListener("dispose", release);
  highMat.dispose();
  expect(release).toHaveBeenCalledOnce();
  other.dispose();
  lowMat.dispose();
  ultraMat.dispose();
  for (const dome of [low, high, ultra]) dome.geometry.dispose();
});
