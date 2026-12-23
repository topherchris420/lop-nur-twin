import { describe, expect, it } from "vitest";
import { ARRIVAL_PIVOT, arrivalView } from "./arrival";
import { getStructure, SITE_SIZE } from "./layout";

describe("the arrival's framing", () => {
  it.each([1440 / 900, 844 / 390, 390 / 844, 768 / 1024])(
    "stands above the ground, on the site and looking down, at aspect %f",
    (aspect) => {
      const { position, target } = arrivalView(aspect);
      for (const value of [position[0], position[2], target[0], target[2]])
        expect(Math.abs(value)).toBeLessThan(SITE_SIZE / 2);
      expect(position[1]).toBeGreaterThan(30);
      expect(target[1]).toBeLessThan(position[1]);
    },
  );

  it("looks towards the main hangar, which the drift keeps in view", () => {
    const hangar = getStructure("hangar-main");
    expect(hangar).toBeDefined();
    for (const aspect of [1.6, 0.46]) {
      const { position, target } = arrivalView(aspect);
      const bearing = (x: number, z: number) =>
        Math.atan2(x - position[0], z - position[2]);
      const off = Math.abs(
        bearing(target[0], target[2]) - bearing(hangar!.position[0], hangar!.position[1]),
      );
      expect(Math.min(off, 2 * Math.PI - off)).toBeLessThan(0.45);
      expect(
        Math.hypot(ARRIVAL_PIVOT[0] - position[0], ARRIVAL_PIVOT[1] - position[2]),
      ).toBeLessThan(500);
    }
  });
});
