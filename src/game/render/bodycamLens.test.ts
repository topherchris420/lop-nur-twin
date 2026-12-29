import { describe, expect, it } from "vitest";
import {
  BODYCAM_DISTORTION,
  BodycamSway,
  lensCentreScale,
  lensSourceScale,
  lensWiden,
  rollingShutterSkew,
  widenFovForLens,
} from "./bodycamLens";

const ASPECTS = [16 / 9, 21 / 9, 4 / 3, 9 / 16];
const K = BODYCAM_DISTORTION;

/** The source coordinate, in half-heights, for a point of the picture. */
function source(x: number, y: number, aspect: number, k: number): [number, number] {
  const s = lensSourceScale((x * x + y * y) / (aspect * aspect + 1), k);
  return [x * s, y * s];
}

describe("the body camera's lens", () => {
  it("leaves the crosshair where it is", () => {
    for (const a of ASPECTS) expect(source(0, 0, a, K)).toEqual([0, 0]);
  });

  it("fills the frame: the corner comes from the corner and nothing from outside", () => {
    for (const a of ASPECTS) {
      const [cx, cy] = source(a, 1, a, K);
      expect(cx).toBeCloseTo(a, 10);
      expect(cy).toBeCloseTo(1, 10);
      for (let i = 0; i <= 20; i += 1) {
        const t = i / 20;
        expect(source(a, t, a, K)[0]).toBeLessThanOrEqual(a + 1e-9);
        expect(source(a * t, 1, a, K)[1]).toBeLessThanOrEqual(1 + 1e-9);
      }
    }
  });

  it("squeezes the edges and never folds the picture over itself", () => {
    let last = 0;
    let lastStep = 0;
    for (let i = 1; i <= 50; i += 1) {
      const r = i / 50;
      const at = r * lensSourceScale(r * r, K);
      const step = at - last;
      expect(step).toBeGreaterThan(lastStep);
      last = at;
      lastStep = step;
    }
  });

  it("shows the field of view the player set, edge to edge", () => {
    for (const a of ASPECTS) {
      for (const fov of [50, 80, 120]) {
        const drawn = Math.tan((widenFovForLens(fov, a, K) * Math.PI) / 360);
        const [x] = source(a, 0, a, K);
        const shown = (Math.atan((x / a) * drawn) * 360) / Math.PI;
        expect(shown).toBeCloseTo(fov, 8);
      }
    }
  });

  it("magnifies the middle by the scale the HUD is given", () => {
    for (const a of ASPECTS) {
      const eps = 1e-4;
      const [x] = source(eps, 0, a, K);
      // Angle per unit of picture, against a flat lens with the same field.
      const measured = eps / (x * lensWiden(a, K));
      expect(lensCentreScale(a, K)).toBeCloseTo(measured, 6);
      expect(lensCentreScale(a, K)).toBeGreaterThan(1);
    }
  });

  it("is a flat lens at zero", () => {
    expect(lensSourceScale(0.7, 0)).toBe(1);
    expect(lensWiden(16 / 9, 0)).toBe(1);
    expect(lensCentreScale(16 / 9, 0)).toBe(1);
    expect(widenFovForLens(80, 16 / 9, 0)).toBe(80);
  });
});

describe("rolling shutter and sway", () => {
  it("leans uprights with the turn, both ways, and is bounded", () => {
    expect(rollingShutterSkew(0, 80)).toBe(0);
    expect(rollingShutterSkew(1, 80)).toBeGreaterThan(0);
    expect(rollingShutterSkew(-1, 80)).toBe(-rollingShutterSkew(1, 80));
    expect(rollingShutterSkew(500, 80)).toBe(0.03);
  });

  it("follows a turn late, settles level, and is steadier when aiming", () => {
    const hip = new BodycamSway();
    const aimed = new BodycamSway();
    hip.update(1 / 60, 3, 0, 0, 0);
    const first = hip.roll;
    for (let i = 0; i < 30; i += 1) {
      hip.update(1 / 60, 3, 0, 0, 0);
      aimed.update(1 / 60, 3, 0, 0, 1);
    }
    expect(hip.roll).toBeGreaterThan(first);
    expect(Math.abs(aimed.roll)).toBeLessThan(Math.abs(hip.roll) * 0.5);
    for (let i = 0; i < 240; i += 1) hip.update(1 / 60, 0, 0, 0, 0);
    expect(Math.abs(hip.roll)).toBeLessThan(1e-4);
  });
});
