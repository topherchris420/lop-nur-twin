import { describe, expect, it } from "vitest";
import { ALL_SEGMENTS, APRONS, FLATTEN_PADS } from "./layout";
import { mulberry32 } from "./noise";
import { flattenFactor, rawHeight, terrainHeight } from "./terrain";

/** `flattenFactor` written the long way: the distance to everything, every time. */
function measuredTheLongWay(x: number, z: number): number {
  let edge = Infinity;
  for (const { from, to, width } of ALL_SEGMENTS) {
    const dx = to[0] - from[0];
    const dz = to[1] - from[1];
    const lenSq = dx * dx + dz * dz;
    const invLenSq = lenSq > 0 ? 1 / lenSq : 0;
    let t = ((x - from[0]) * dx + (z - from[1]) * dz) * invLenSq;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    edge = Math.min(
      edge,
      Math.hypot(from[0] + t * dx - x, from[1] + t * dz - z) - width / 2,
    );
  }
  for (const { center, rotation, size } of APRONS) {
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    const lx = (x - center[0]) * cos + (z - center[1]) * sin;
    const lz = -(x - center[0]) * sin + (z - center[1]) * cos;
    edge = Math.min(
      edge,
      Math.max(Math.abs(lx) - size[0] / 2, Math.abs(lz) - size[1] / 2),
    );
  }
  for (const { center, radius } of FLATTEN_PADS)
    edge = Math.min(edge, Math.hypot(x - center[0], z - center[1]) - radius);
  if (edge <= 0) return 0;
  const t = Math.min(1, Math.max(0, (edge - 30) / 55));
  return t * t * (3 - 2 * t);
}

describe("terrain height", () => {
  it("skips distances without changing a single height", () => {
    const next = mulberry32(7);
    const seen = { flat: 0, blend: 0, open: 0 };
    for (let i = 0; i < 40_000; i += 1) {
      // Half across the whole site, half round the compound where pads overlap.
      const span = i % 2 ? 6000 : 1200;
      const x = (next() - 0.5) * span;
      const z = (next() - 0.5) * span;
      const expected = measuredTheLongWay(x, z);
      if (flattenFactor(x, z) !== expected)
        expect.fail(`${x}, ${z}: ${flattenFactor(x, z)} is not ${expected}`);
      // `+ 0` because level ground is 0 here and may be -0 the long way.
      expect(terrainHeight(x, z) + 0).toBe(rawHeight(x, z) * expected + 0);
      seen[expected === 0 ? "flat" : expected === 1 ? "open" : "blend"] += 1;
    }
    for (const count of Object.values(seen)) expect(count).toBeGreaterThan(500);
  });
});
