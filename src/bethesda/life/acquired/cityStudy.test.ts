import { describe, expect, it } from "vitest";
import { FLY_VERSION } from "../../fly/fly.js";
import type { V3 } from "../../fly/units.js";
import { OrganismLife } from "../organism.js";
import { AcquiredLife } from "./adapter.js";
import { CollisionProbe, livePeriods } from "./cityStudy.js";

const SMALL = {
  seed: 193884,
  pedestrians: 1,
  vehicles: 0,
  buses: 0,
  statisticalPopulation: 4,
};

/** A stand-in life whose body is wherever the test puts it, in a world that says when that is solid. */
function puppet() {
  const state = { p: [0, 0, 0] as V3, counts: { meals: 0 } };
  let inside = false;
  const life = {
    cityFly: {
      fly: {
        state,
        world: {
          solid: () => inside,
          raycast: () => ({ id: "building 7" }),
        },
      },
    },
  } as unknown as OrganismLife;
  return {
    probe: new CollisionProbe(life),
    set(next: { inside?: boolean; meals?: number }) {
      if (next.inside !== undefined) inside = next.inside;
      if (next.meals !== undefined) state.counts.meals = next.meals;
    },
  };
}

describe("the city study's collision probe", () => {
  it("counts a stay only after 60 seconds inside, as the collision study does", () => {
    const { probe, set } = puppet();
    set({ inside: true });
    for (let i = 0; i < 59; i++) probe.sample();
    set({ inside: false });
    probe.sample();
    expect(probe.insideS).toBe(59);
    expect(probe.stays).toEqual([]);
    set({ inside: true });
    for (let i = 0; i < 60; i++) probe.sample();
    expect(probe.stays).toHaveLength(1);
    expect(probe.stays[0]!.h).toBeCloseTo(61 / 3600, 12);
    expect(probe.stays[0]!.in).toBe("building 7");
    expect(probe.stays[0]!.leftH).toBeNull();
    set({ inside: false });
    probe.sample();
    expect(probe.stays[0]!.leftH).toBeCloseTo(121 / 3600, 12);
    const s = probe.summary();
    expect(s.trapped).toBe(true);
    expect(s.insideS).toBe(119);
    expect(s.sampledS).toBe(121);
    expect(s.physics).toBe(FLY_VERSION);
  });

  it("measures the longest stretch without a meal, birth and end included", () => {
    const { probe, set } = puppet();
    for (let i = 0; i < 100; i++) probe.sample();
    set({ meals: 1 });
    probe.sample(); // a meal at 101 s: 101 s since birth
    for (let i = 0; i < 30; i++) probe.sample();
    set({ meals: 2 });
    probe.sample(); // 31 s later
    for (let i = 0; i < 400; i++) probe.sample();
    const s = probe.summary();
    expect(s.longestFastH).toBeCloseTo(400 / 3600, 12);
    expect(s.fastAtEndH).toBeCloseTo(400 / 3600, 12);
    expect(s.trapped).toBe(false);
  });

  it("changes nothing the life does: a watched life is an unwatched one", () => {
    for (const make of [() => new OrganismLife(SMALL), () => new AcquiredLife(SMALL)]) {
      const watched = make();
      const alone = make();
      const probe = new CollisionProbe(watched);
      const a = livePeriods(watched, 0.1, 0.05, undefined, probe);
      const b = livePeriods(alone, 0.1, 0.05);
      const strip = (rows: typeof a) =>
        rows.map(({ insideS: _i, stays: _s, layerActs: _l, ...rest }) => rest);
      expect(strip(a)).toEqual(b);
      expect(a.every((p) => p.insideS === 0 && p.stays === 0)).toBe(true);
      expect(watched.city.stateHash()).toBe(alone.city.stateHash());
      expect(watched.cityFly.stateHash()).toBe(alone.cityFly.stateHash());
      expect(JSON.stringify(watched.archive)).toBe(JSON.stringify(alone.archive));
      expect(probe.sampledS).toBe(360);
    }
  }, 240_000);
});
