import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  APRONS,
  GROUND_OVERLOOK,
  RUNWAY_CENTER,
  STRUCTURES,
  apronCorners,
  structureCorners,
} from "@/lib/layout";
import { CollisionWorld } from "../physics/collisionWorld";
import { MASK_MOVEMENT } from "../core/types";
import { terrainHeight } from "@/lib/terrain";
import { convoyRoad } from "./convoy/route";
import { buildDesert } from "./desert";
import {
  SOLID_CLEARANCE_M,
  layoutDesert,
  pavementDistance,
  structureDistance,
} from "./desertLayout";

describe("desert layout", () => {
  it("measures from the buildings and pavement that are drawn", () => {
    for (const s of STRUCTURES)
      for (const [x, z] of structureCorners(s))
        expect(structureDistance(x, z), s.id).toBeLessThan(0.01);
    for (const a of APRONS)
      for (const [x, z] of apronCorners(a))
        expect(pavementDistance(x, z), a.id).toBeLessThan(0.01);
    expect(pavementDistance(...RUNWAY_CENTER)).toBeLessThan(-10);
  });

  it("keeps rock and poles off everything that was there first", () => {
    const { boulders, poles } = layoutDesert(1, true);
    expect(boulders.length).toBeGreaterThan(40);
    expect(poles.length).toBeGreaterThan(15);
    const road = convoyRoad(6);
    const [sx, sz] = GROUND_OVERLOOK.position;
    for (const { x, z } of [...boulders, ...poles]) {
      expect(pavementDistance(x, z)).toBeGreaterThanOrEqual(SOLID_CLEARANCE_M - 0.01);
      expect(structureDistance(x, z)).toBeGreaterThanOrEqual(SOLID_CLEARANCE_M - 0.01);
      expect(Math.hypot(x - sx, z - sz)).toBeGreaterThan(SOLID_CLEARANCE_M);
      expect(road(x, z)).toBe(false);
    }
  });

  it("is the same desert every time, whatever the device draws of it", () => {
    expect(layoutDesert(1, true)).toEqual(layoutDesert(1, true));
    const light = layoutDesert(0.25, true);
    const full = layoutDesert(1, true);
    expect(light.boulders).toEqual(full.boulders);
    expect(light.poles).toEqual(full.poles);
    expect(light.shrubs.length).toBeLessThan(full.shrubs.length / 3);
    // Taking the cover out for a benchmark moves nothing else.
    expect(layoutDesert(1, false)).toEqual({ ...full, boulders: [], poles: [] });
  });
});

describe("desert scenery", () => {
  it("is solid where there is rock or a pole, and nowhere else", () => {
    const bare = buildDesert({ density: 0.2, solids: false, shadows: false });
    const world = new CollisionWorld(terrainHeight);
    expect(world.bakeFromObject(bare.group, { minVolume: 0.12 })).toBe(0);
    bare.dispose();

    const { boulders, poles } = layoutDesert(0.2, true);
    const built = buildDesert({ density: 0.2, solids: true, shadows: false });
    expect(world.bakeFromObject(built.group, { minVolume: 0.12 })).toBe(
      boulders.length + poles.length,
    );
    const down = new THREE.Vector3(0, -1, 0);
    for (const { x, z, size } of boulders) {
      const from = new THREE.Vector3(x, terrainHeight(x, z) + 20, z);
      const hit = world.raycast(from, down, 40, MASK_MOVEMENT);
      const top = (hit?.point.y ?? -99) - terrainHeight(x, z);
      expect(top).toBeGreaterThan(size[1] * 0.8);
    }
    built.dispose();
  });
});
