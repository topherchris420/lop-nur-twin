import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  FaceMosaicEffect,
  MOSAIC_HEADS,
  MOSAIC_MIN_PX,
  MOSAIC_RADIUS_M,
  projectHead,
} from "./faceMosaic";

function cameraAt(z: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 1000);
  camera.position.set(0, 1.7, z);
  camera.updateMatrixWorld();
  return camera;
}

const HEAD = new THREE.Vector3(0, 1.7, 0);

describe("finding the faces in view", () => {
  it("centres on the head and sizes with distance", () => {
    const near = new THREE.Vector4();
    const far = new THREE.Vector4();
    expect(projectHead(HEAD, cameraAt(2), 720, near)).toBe(true);
    expect(projectHead(HEAD, cameraAt(8), 720, far)).toBe(true);
    expect(near.x).toBeCloseTo(0.5, 6);
    expect(near.y).toBeCloseTo(0.5, 6);
    expect(near.w).toBeCloseTo(2, 6);
    expect(near.z / far.z).toBeCloseTo(4, 6);
    // The top of the oval is where the top of the head projects.
    const camera = cameraAt(2);
    const top = HEAD.clone().add(new THREE.Vector3(0, MOSAIC_RADIUS_M, 0));
    expect(near.y + near.z).toBeCloseTo(top.project(camera).y * 0.5 + 0.5, 6);
  });

  it("skips a head behind the camera, off the picture, or too small to have a face", () => {
    const out = new THREE.Vector4();
    expect(projectHead(HEAD, cameraAt(-3), 720, out)).toBe(false);
    expect(projectHead(new THREE.Vector3(40, 1.7, 0), cameraAt(5), 720, out)).toBe(false);
    let limit = 0;
    for (let z = 1; z < 200; z += 1)
      if (projectHead(HEAD, cameraAt(z), 720, out)) limit = z;
    projectHead(HEAD, cameraAt(limit), 720, out);
    expect(out.z * 720).toBeGreaterThanOrEqual(MOSAIC_MIN_PX);
    expect(projectHead(HEAD, cameraAt(limit + 1), 720, out)).toBe(false);
  });

  it("keeps the nearest when there are more heads than slots", () => {
    const effect = new FaceMosaicEffect();
    effect.setSize(1280, 720);
    const camera = cameraAt(3);
    effect.begin();
    for (let i = MOSAIC_HEADS + 3; i >= 0; i -= 1) {
      effect.add(new THREE.Vector3(0, 1.7, -i), camera);
    }
    effect.commit();
    const heads = effect.uniforms.get("heads")!.value as THREE.Vector4[];
    expect(effect.uniforms.get("headCount")!.value).toBe(MOSAIC_HEADS);
    expect(heads.map((h) => Math.round(h.w))).toEqual(
      Array.from({ length: MOSAIC_HEADS }, (_, i) => i + 3),
    );
    effect.begin();
    effect.commit();
    expect(effect.uniforms.get("headCount")!.value).toBe(0);
  });
});
