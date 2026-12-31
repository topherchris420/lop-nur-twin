import { Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { COMPOUND_ROT, getGroundZone } from "@/lib/layout";
import { terrainHeight } from "@/lib/terrain";
import { buildNavGrid } from "../ai/navmesh";
import { findPathImmediate, Path, PathFinder } from "../ai/pathfinding";
import { HUMAN_METRICS, MASK_SIGHT } from "../core/types";
import { CollisionWorld } from "../physics/collisionWorld";
import { buildGroundClutter } from "./clutter";

const [cx, cz] = getGroundZone("tower-yard")!.position;
const up = new Vector3(0, 1, 0);
const { radius, colliderHeight, eyeHeight } = HUMAN_METRICS;

function point(u: number, v: number, height = 0): Vector3 {
  const p = new Vector3(u, 0, v).applyAxisAngle(up, COMPOUND_ROT);
  p.x += cx;
  p.z += cz;
  p.y = terrainHeight(p.x, p.z) + height;
  return p;
}

describe.each([
  { density: 0.34, detailed: false, seed: 42 },
  { density: 1, detailed: true },
])("Tower Yard at density $density", (options) => {
  const world = new CollisionWorld(terrainHeight);

  beforeAll(() => {
    const clutter = buildGroundClutter(options);
    try {
      // Bake the actual instanced props, including the hidden source batches
      // on the detailed tier, just as the match does.
      world.bakeFromObject(clutter.group, { minVolume: 0.12 });
    } finally {
      clutter.dispose();
    }
  });

  it("gives each approach three crouch stops with a standing sightline over them", () => {
    for (const [u, v, du, dv] of [
      [-36, 6, 2, 0],
      [-26, 10, 2, 0],
      [-16, 6, 2, 0],
      [12, -13, 0, 2],
      [8, 5, 0, 2],
      [12, 16, 0, 2],
    ] as const) {
      const seesAcross = (height: number) =>
        world.hasLineOfSight(
          point(u - du, v - dv, height),
          point(u + du, v + dv, height),
          MASK_SIGHT,
        );
      const free = (p: Vector3) => world.isPositionFree(p, radius, colliderHeight.stand);
      expect(free(point(u - du, v - dv))).toBe(true);
      expect(free(point(u + du, v + dv))).toBe(true);
      expect(free(point(u, v))).toBe(false);
      // The lower barrier or crate beside the taller piece is also solid.
      expect(free(du ? point(u, v + 2) : point(u + 1.5, v))).toBe(false);
      expect(seesAcross(eyeHeight.crouch)).toBe(false);
      expect(seesAcross(eyeHeight.stand)).toBe(true);
    }
  });

  it("leaves two body widths through the spawn and past both flanks", () => {
    const clear = (u: number, v: number) =>
      expect(
        world.isPositionFree(point(u, v), radius * 2, colliderHeight.stand),
        `blocked at (${u}, ${v})`,
      ).toBe(true);
    for (let u = -39; u <= 16; u += 0.25) {
      clear(u, 0);
      if (u <= -7) clear(u, 4);
    }
    for (let v = -15; v <= 18; v += 0.25) {
      clear(-7, v);
      clear(16, v);
    }
  });

  it("lets bots route around the obstacles from either approach", () => {
    const grid = buildNavGrid(world, { center: [cx, cz], halfExtent: 42 });
    const finder = new PathFinder(grid, world);
    for (const [from, to] of [
      [point(-39, 6), point(-12, 6)],
      [point(12, -16), point(12, 19)],
    ] as const) {
      const path = new Path();
      expect(grid.isWalkableAt(from.x, from.z)).toBe(true);
      expect(grid.isWalkableAt(to.x, to.z)).toBe(true);
      expect(findPathImmediate(finder, from.x, from.z, to.x, to.z, path)).toBe(true);
      expect(path.partial).toBe(false);
      // Each direct line crosses cover. A two-point path would mean
      // the navigation grid missed the new props.
      expect(path.count).toBeGreaterThan(2);
    }
  });
});

it("keeps the empty clutter option empty", () => {
  const clutter = buildGroundClutter({ density: 0 });
  try {
    expect(clutter.instances).toBe(0);
  } finally {
    clutter.dispose();
  }
});
