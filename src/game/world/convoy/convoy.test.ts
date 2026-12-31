import { describe, expect, it } from "vitest";
import { STRUCTURES, structureCorners, GROUND_OVERLOOK } from "@/lib/layout";
import * as THREE from "three";
import type { Strike } from "../../core/destructible";
import { ConvoySim, TRUCK_HALF, type Bystander } from "./convoySim";
import { CONVOY_PATHS, PARKING, convoyRoad } from "./route";

const DT = 1 / 60;

function run(
  sim: ConvoySim,
  seconds: number,
  people: readonly Bystander[] = [],
  each?: () => void,
): string[] {
  const log: string[] = [];
  for (let t = 0; t < seconds; t += DT) {
    sim.update(DT, people);
    for (const e of sim.events) log.push(`${e.kind} ${e.truck.index}`);
    each?.();
  }
  return log;
}

function hit(amount: number, kind: Strike["kind"], attackerId = 7): Strike {
  return { amount, kind, attackerId, point: new THREE.Vector3() };
}

/** Metres from a point to a rectangle's edge; 0 inside. */
function toRectangle(x: number, z: number, c: [number, number][]): number {
  let inside = true;
  let best = Infinity;
  for (let i = 0; i < 4; i += 1) {
    const [ax, az] = c[i]!;
    const [bx, bz] = c[(i + 1) % 4]!;
    const ex = bx - ax;
    const ez = bz - az;
    const t = Math.min(
      1,
      Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)),
    );
    best = Math.min(best, Math.hypot(x - ax - ex * t, z - az - ez * t));
    const side = ex * (z - az) - ez * (x - ax);
    const middle = ex * (c[(i + 2) % 4]![1] - az) - ez * (c[(i + 2) % 4]![0] - ax);
    if (side * middle < 0) inside = false;
  }
  return inside ? 0 : best;
}

describe("the road in", () => {
  it("passes no closer than 2.5 m to anything standing on the site", () => {
    const p = { x: 0, z: 0, yaw: 0 };
    for (const path of CONVOY_PATHS) {
      for (let s = 0; s <= path.length; s += 1) {
        path.sample(s, p);
        for (const side of [-1, 1]) {
          const x = p.x + Math.cos(p.yaw) * TRUCK_HALF.x * side;
          const z = p.z - Math.sin(p.yaw) * TRUCK_HALF.x * side;
          for (const structure of STRUCTURES) {
            const gap = toRectangle(x, z, structureCorners(structure));
            expect(gap, `${structure.id} at ${s} m`).toBeGreaterThan(2.5);
          }
        }
      }
    }
  });

  it("ends in three separate places near where a match opens, none on the spawn", () => {
    const [sx, sz] = GROUND_OVERLOOK.position;
    for (const [i, a] of PARKING.entries()) {
      const away = Math.hypot(a.x - sx, a.z - sz);
      expect(away).toBeGreaterThan(25);
      expect(away).toBeLessThan(110);
      for (const b of PARKING.slice(i + 1)) {
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(15);
      }
      expect(convoyRoad(3)(a.x, a.z)).toBe(true);
    }
    expect(convoyRoad(12)(sx, sz)).toBe(false);
  });
});

describe("driving in", () => {
  it("parks all three inside a minute, keeping their distance on the way", () => {
    const sim = new ConvoySim(1);
    let closest = Infinity;
    const log = run(sim, 60, [], () => {
      for (const a of sim.trucks)
        for (const b of sim.trucks)
          if (a.index < b.index)
            closest = Math.min(closest, Math.hypot(a.x - b.x, a.z - b.z));
    });
    expect(log.sort()).toEqual(["arrive 0", "arrive 1", "arrive 2"]);
    expect(sim.trucks.map((t) => t.state)).toEqual(["parked", "parked", "parked"]);
    expect(closest).toBeGreaterThan(2 * TRUCK_HALF.z + 2);
    for (const [i, t] of sim.trucks.entries()) {
      expect(Math.hypot(t.x - PARKING[i]!.x, t.z - PARKING[i]!.z)).toBeLessThan(0.5);
    }
  });

  it.each([
    ["stands in the road from the start", 0],
    ["steps out in front of it", 1],
  ])("stops for someone who %s, and goes on when they leave", (_, late) => {
    const sim = new ConvoySim(1);
    const lead = sim.trucks[0]!;
    const p = CONVOY_PATHS[0]!.sample(200, { x: 0, z: 0, yaw: 0 });
    const people: Bystander[] = late ? [] : [{ x: p.x, z: p.z }];
    let nearest = Infinity;
    run(sim, 25, people, () => {
      const dx = p.x - lead.x;
      const dz = p.z - lead.z;
      const ahead = -Math.sin(lead.yaw) * dx - Math.cos(lead.yaw) * dz;
      if (late && people.length === 0 && ahead < 20 && ahead > 0)
        people.push({ x: p.x, z: p.z });
      if (people.length > 0) nearest = Math.min(nearest, Math.hypot(dx, dz));
    });
    expect(lead.speed).toBe(0);
    expect(nearest).toBeGreaterThan(TRUCK_HALF.z + 0.3);
    people.length = 0;
    run(sim, 40, people);
    expect(lead.state).toBe("parked");
  });

  it("leaves a truck stuck behind a wreck standing where it is", () => {
    const sim = new ConvoySim(1);
    run(sim, 6);
    sim.strike(sim.trucks[0]!, hit(150, "explosion"));
    run(sim, 60);
    expect(sim.trucks[0]!.state).toBe("wreck");
    for (const t of sim.trucks.slice(1)) {
      expect(t.state).toBe("parked");
      const gap = Math.hypot(t.x - sim.trucks[0]!.x, t.z - sim.trucks[0]!.z);
      expect(gap).toBeGreaterThan(2 * TRUCK_HALF.z);
    }
  });
});

describe("shooting at it", () => {
  const parked = (): ConvoySim => {
    const sim = new ConvoySim(1);
    run(sim, 60);
    return sim;
  };

  it("takes dozens of rifle rounds, smoking before it burns", () => {
    const sim = parked();
    const truck = sim.trucks[1]!;
    let rounds = 0;
    let smokedAt = 0;
    while (truck.state === "parked") {
      sim.strike(truck, hit(30, "bullet"));
      rounds += 1;
      if (truck.smoke > 0 && smokedAt === 0) smokedAt = rounds;
    }
    expect(rounds).toBeGreaterThan(24);
    expect(rounds).toBeLessThan(90);
    expect(smokedAt).toBeGreaterThan(5);
    expect(smokedAt).toBeLessThan(rounds);
  });

  it("burns four to seven seconds, then goes up once", () => {
    const sim = parked();
    const truck = sim.trucks[1]!;
    while (truck.state === "parked") sim.strike(truck, hit(30, "bullet"));
    expect(run(sim, 3.9)).toEqual(["ignite 1"]);
    expect(run(sim, 3.2)).toEqual(["explode 1"]);
    sim.strike(truck, hit(500, "explosion"));
    expect(run(sim, 20)).toEqual([]);
    expect(truck.attackerId).toBe(7);
  });

  it("goes up almost at once from one rocket, but never on the same frame", () => {
    const sim = parked();
    sim.strike(sim.trucks[0]!, hit(150, "explosion"));
    sim.update(DT, []);
    expect(sim.events.map((e) => e.kind)).toEqual(["ignite"]);
    expect(run(sim, 0.5)).toEqual(["explode 0"]);
  });
});

it("is the same convoy for the same seed", () => {
  const story = (seed: number) => {
    const sim = new ConvoySim(seed);
    run(sim, 20);
    for (let i = 0; i < 60; i += 1) sim.strike(sim.trucks[2]!, hit(30, "bullet"));
    let burned = 0;
    run(sim, 10, [], () => {
      if (sim.trucks[2]!.state === "burning") burned += 1;
    });
    return { burned, at: sim.trucks.map((t) => [t.x, t.z, t.yaw]) };
  };
  expect(story(5)).toEqual(story(5));
  expect(story(5).burned).not.toBe(story(6).burned);
});
