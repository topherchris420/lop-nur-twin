import { describe, expect, it } from "vitest";
import { CameraShake, SHAKE_REACH_M } from "./cameraShake";

const size = ({ offset: o }: CameraShake) =>
  Math.max(Math.abs(o.pitch), Math.abs(o.yaw), Math.abs(o.roll));

/** The largest the shake gets over `seconds`. */
function peak(shake: CameraShake, seconds: number): number {
  let most = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    shake.update(1 / 60);
    most = Math.max(most, size(shake));
  }
  return most;
}

describe("camera shake", () => {
  it("is felt less the further away the blast is, and not at all out of reach", () => {
    const at = (d: number) => {
      const shake = new CameraShake();
      shake.add(d, 1);
      return peak(shake, 0.5);
    };
    expect(at(5)).toBeGreaterThan(at(25));
    expect(at(25)).toBeGreaterThan(at(50));
    expect(at(SHAKE_REACH_M)).toBe(0);
    expect(at(Infinity)).toBe(0);
  });

  it("never throws the view further than two degrees, however many go off", () => {
    const shake = new CameraShake();
    for (let i = 0; i < 20; i += 1) shake.add(1, 2);
    const most = peak(shake, 1);
    expect(most).toBeGreaterThan(0.01);
    expect(most).toBeLessThan((2.01 * Math.PI) / 180);
  });

  it("is over inside a second", () => {
    const shake = new CameraShake();
    shake.add(0, 2);
    peak(shake, 1);
    expect(size(shake)).toBe(0);
  });

  it("does nothing for someone who asked for less motion", () => {
    const shake = new CameraShake();
    shake.add(3, 2);
    shake.update(1 / 60, true);
    expect(size(shake)).toBe(0);
    expect(peak(shake, 0.5)).toBe(0);
  });

  it("is the same every time", () => {
    const run = () => {
      const shake = new CameraShake();
      shake.add(8, 1);
      for (let i = 0; i < 9; i += 1) shake.update(1 / 60);
      return { ...shake.offset };
    };
    expect(run()).toEqual(run());
  });
});
