import { describe, expect, it } from "vitest";
import { ALL_SEGMENTS, APRONS, STRUCTURES, structureCorners } from "./layout";
import { localToProjected } from "./geospatial";
import { getSpatialSubject } from "./spatialCatalog";
import { analysisSearchFor, isClaimSubject } from "./claims";
import {
  PLAN_PAVEMENTS,
  PLAN_STRUCTURES,
  compoundExtent,
  formatGridValue,
  getPlanSubject,
  nearestInDirection,
  niceScaleLength,
  planGrid,
  type PlanDirection,
} from "./sitePlan";

describe("site plan subjects", () => {
  it("draws every structure, pavement and apron exactly once", () => {
    const ids = [...PLAN_PAVEMENTS, ...PLAN_STRUCTURES].map((subject) => subject.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(PLAN_STRUCTURES.map((s) => s.id).sort()).toEqual(
      STRUCTURES.map((s) => s.id).sort(),
    );
    expect(PLAN_PAVEMENTS.map((s) => s.id).sort()).toEqual(
      [...ALL_SEGMENTS, ...APRONS].map((s) => s.id).sort(),
    );
  });

  it("takes each rectangular footprint from the spatial catalog, unclosed", () => {
    for (const subject of [...PLAN_PAVEMENTS, ...PLAN_STRUCTURES]) {
      if (subject.shape.kind !== "polygon") continue;
      const ring = getSpatialSubject(subject.id)!.footprint;
      expect(subject.shape.ring).toEqual(ring.slice(0, -1));
    }
    // ...which is how the scene places a rotated building (not its mirror).
    const hangar = STRUCTURES.find((s) => s.id === "hangar-main")!;
    const shape = getPlanSubject("hangar-main")!.shape;
    expect(shape.kind === "polygon" && shape.ring).toEqual(structureCorners(hangar));
  });

  it("draws the structures the scene builds round as circles of their diameter", () => {
    const round = PLAN_STRUCTURES.filter((s) => s.shape.kind === "circle");
    expect(round.map((s) => s.id).sort()).toEqual(
      STRUCTURES.filter((s) => ["fuel-tank", "radome", "water-tower"].includes(s.type))
        .map((s) => s.id)
        .sort(),
    );
    for (const subject of round) {
      const def = STRUCTURES.find((s) => s.id === subject.id)!;
      expect(subject.shape).toEqual({
        kind: "circle",
        center: def.position,
        radius: def.size[0] / 2,
      });
    }
  });

  it("paints wide pavements before narrow ones and buildings last", () => {
    const layers = PLAN_PAVEMENTS.map((s) => s.layer);
    expect(layers.indexOf("runway")).toBeLessThan(layers.indexOf("street"));
    expect(layers.lastIndexOf("street")).toBeLessThan(layers.indexOf("apron"));
    expect(
      PLAN_STRUCTURES.every((s) => s.layer === "structure" || s.layer === "aircraft"),
    ).toBe(true);
  });

  it("lists structures north to south, so a screen reader meets them in reading order", () => {
    const bands = PLAN_STRUCTURES.map((s) => Math.floor(s.center[1] / 40));
    expect(bands).toEqual([...bands].sort((a, b) => a - b));
  });
});

describe("footprint links", () => {
  it("send every footprint to a search /analysis accepts", () => {
    // The route takes `structure` only for a structure and `claim` only for a
    // claim subject that is not one; anything else its validator drops.
    for (const subject of PLAN_STRUCTURES) {
      expect(analysisSearchFor(subject.id)).toEqual({ structure: subject.id });
    }
    for (const subject of PLAN_PAVEMENTS) {
      expect(analysisSearchFor(subject.id)).toEqual({ claim: subject.id });
      expect(isClaimSubject(subject.id)).toBe(true);
    }
  });
});

describe("compound extent", () => {
  it("contains every structure and apron, with padding", () => {
    const extent = compoundExtent(10);
    for (const subject of PLAN_STRUCTURES) {
      const [x, z] = subject.center;
      expect(x).toBeGreaterThan(extent.minX + 10);
      expect(x).toBeLessThan(extent.maxX - 10);
      expect(z).toBeGreaterThan(extent.minZ + 10);
      expect(z).toBeLessThan(extent.maxZ - 10);
    }
    for (const apron of APRONS) {
      expect(apron.center[0]).toBeGreaterThan(extent.minX);
      expect(apron.center[1]).toBeLessThan(extent.maxZ);
    }
  });
});

describe("plan grid", () => {
  const extent = compoundExtent();
  const { eastings, northings } = planGrid(extent, 100);

  it("puts lines on round EPSG:32645 values, where the grid says they are", () => {
    expect(eastings.length).toBeGreaterThan(2);
    expect(northings.length).toBeGreaterThan(2);
    for (const line of eastings) {
      expect(line.value % 100).toBe(0);
      expect(localToProjected({ x: line.at, z: 0 }).easting).toBeCloseTo(line.value, 6);
      expect(line.at).toBeGreaterThanOrEqual(extent.minX);
      expect(line.at).toBeLessThanOrEqual(extent.maxX);
    }
    for (const line of northings) {
      expect(line.value % 100).toBe(0);
      expect(localToProjected({ x: 0, z: line.at }).northing).toBeCloseTo(line.value, 6);
      expect(line.at).toBeGreaterThanOrEqual(extent.minZ);
      expect(line.at).toBeLessThanOrEqual(extent.maxZ);
    }
  });

  it("rejects a step that would never terminate", () => {
    expect(() => planGrid(extent, 0)).toThrow(RangeError);
    expect(() => planGrid(extent, Number.NaN)).toThrow(RangeError);
  });
});

describe("scale and labels", () => {
  it("picks the longest readable scale bar that fits", () => {
    expect(niceScaleLength(130)).toBe(100);
    expect(niceScaleLength(260)).toBe(200);
    expect(niceScaleLength(49)).toBe(20);
    expect(niceScaleLength(5)).toBe(5);
    expect(niceScaleLength(1000)).toBe(1000);
    expect(() => niceScaleLength(0)).toThrow(RangeError);
  });

  it("groups grid values in threes", () => {
    expect(formatGridValue(693400)).toBe("693 400");
    expect(formatGridValue(4515500)).toBe("4 515 500");
  });
});

describe("keyboard neighbours", () => {
  const grid = [
    { id: "centre", center: [0, 0] as const },
    { id: "east", center: [10, 0] as const },
    { id: "east-off-row", center: [6, 7] as const },
    { id: "north", center: [1, -12] as const },
    { id: "south", center: [-2, 9] as const },
  ];

  it("follows the row or column before jumping to another", () => {
    expect(nearestInDirection([0, 0], "right", grid)).toBe("east");
    expect(nearestInDirection([0, 0], "up", grid)).toBe("north");
    expect(nearestInDirection([0, 0], "down", grid)).toBe("south");
  });

  it("stops at the edge of the plan instead of wrapping", () => {
    expect(nearestInDirection([0, 0], "left", grid)).toBe(undefined);
    expect(nearestInDirection([10, 0], "right", grid)).toBe(undefined);
  });

  it("can reach every structure on the plan from the first with the arrow keys", () => {
    const directions: PlanDirection[] = ["up", "down", "left", "right"];
    const reached = new Set([PLAN_STRUCTURES[0]!.id]);
    const queue = [PLAN_STRUCTURES[0]!];
    while (queue.length > 0) {
      const subject = queue.shift()!;
      for (const direction of directions) {
        const next = nearestInDirection(subject.center, direction, PLAN_STRUCTURES);
        if (next === undefined || reached.has(next)) continue;
        reached.add(next);
        queue.push(getPlanSubject(next)!);
      }
    }
    expect([...reached].sort()).toEqual(PLAN_STRUCTURES.map((s) => s.id).sort());
  });
});
