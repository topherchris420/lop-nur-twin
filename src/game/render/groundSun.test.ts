import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GROUND_SUN, SUN, groundSunElevationRad, sunElevationRad } from "./environment";

const deg = THREE.MathUtils.radToDeg;

describe("the sun over a match", () => {
  it("leaves the twin's own daylight where it was", () => {
    expect(deg(sunElevationRad(1))).toBeCloseTo(29);
    expect(SUN.azimuthDeg).toBe(112);
  });

  it("stands low enough for long shadows and high enough to light the apron", () => {
    const elevation = groundSunElevationRad(1);
    expect(elevation).toBeLessThan(sunElevationRad(1));
    // The hangar is 22 m tall and the match opens 70 m and more from it.
    expect(22 / Math.tan(elevation)).toBeLessThan(75);
  });

  it("is the same moonlit sky at night", () => {
    expect(groundSunElevationRad(0)).toBe(sunElevationRad(0));
    expect(GROUND_SUN.nightElevationDeg).toBe(SUN.nightElevationDeg);
  });
});
