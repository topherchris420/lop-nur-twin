import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { CameraJitter, JITTER } from "./temporalAA";

describe("camera jitter", () => {
  it("stays inside a pixel and leans no way over a cycle", () => {
    let x = 0;
    let y = 0;
    for (const [jx, jy] of JITTER) {
      expect(Math.abs(jx)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(jy)).toBeLessThanOrEqual(0.5);
      x += jx / JITTER.length;
      y += jy / JITTER.length;
    }
    // A lean would shift the whole converged image by this many pixels.
    expect(Math.abs(x)).toBeLessThan(0.08);
    expect(Math.abs(y)).toBeLessThan(0.08);
    expect(new Set(JITTER.map(String)).size).toBe(JITTER.length);
  });

  it("moves the image by its offset, at every depth, and puts the camera back", () => {
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.12, 26000);
    camera.updateMatrixWorld(true);
    const before = camera.projectionMatrix.clone();
    const inverse = camera.projectionMatrixInverse.clone();
    const jitter = new CameraJitter();
    for (let i = 0; i < JITTER.length; i += 1) {
      for (const z of [-0.5, -40, -9000]) {
        const point = new THREE.Vector3(z * -0.2, z * 0.1, z);
        const clean = point.clone().applyMatrix4(before);
        jitter.apply(camera, 1280, 720);
        const moved = point.clone().applyMatrix4(camera.projectionMatrix);
        expect((moved.x - clean.x) * 640).toBeCloseTo(jitter.offset.x, 4);
        expect((moved.y - clean.y) * 360).toBeCloseTo(jitter.offset.y, 4);
        jitter.restore(camera);
      }
    }
    expect(camera.projectionMatrix.equals(before)).toBe(true);
    camera.projectionMatrixInverse.elements.forEach((value, i) =>
      expect(value).toBeCloseTo(inverse.elements[i]!, 6),
    );
  });
});
