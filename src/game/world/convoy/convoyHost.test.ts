import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { battlefield } from "../../core/battlefield";
import { destructibles } from "../../core/destructible";
import {
  addActor,
  createActor,
  game,
  removeActor,
  resetPlayerForMatch,
} from "../../core/gameState";
import { MASK_BULLET, MASK_MOVEMENT } from "../../core/types";
import { CollisionWorld } from "../../physics/collisionWorld";
import { getWeapon } from "../../weapons/arsenal";
import { WeaponRuntime } from "../../weapons/runtime";
import { ConvoyHost } from "./convoyHost";
import { parkedTrucks } from "./truckBody";
import { buildTruckViews } from "./truckView";

const DT = 1 / 30;
let world: CollisionWorld;
let built: ReturnType<typeof buildTruckViews>;
let host: ConvoyHost;
let time = 0;

function run(seconds: number): void {
  for (let t = 0; t < seconds; t += DT) {
    time += DT;
    host.update(DT, time, null);
  }
}

beforeEach(() => {
  battlefield.rules = "live";
  resetPlayerForMatch();
  game.player.position.set(0, 0, 0);
  game.damageQueue.length = 0;
  world = new CollisionWorld(() => 0);
  built = buildTruckViews(3);
  host = new ConvoyHost(1, world, built.views);
  time = 0;
});
afterEach(() => {
  host.dispose(null);
  built.dispose();
  game.damageQueue.length = 0;
  destructibles.clear();
  resetPlayerForMatch();
});

describe("a convoy in the world", () => {
  it("is solid where it is drawn, and parks where the bots were told it would", () => {
    run(60);
    const planned = parkedTrucks(world);
    const real: THREE.Vector3[] = [];
    for (const truck of host.sim.trucks) {
      const from = new THREE.Vector3(truck.x, 30, truck.z);
      const hit = world.raycast(from, new THREE.Vector3(0, -1, 0), 40, MASK_MOVEMENT);
      expect(hit?.surface).toBe("metal");
      const view = built.views[truck.index]!.group.position;
      expect(Math.hypot(view.x - truck.x, view.z - truck.z)).toBeLessThan(0.01);
      real.push(new THREE.Vector3(truck.x, 0.78, truck.z));
    }
    for (const [i, at] of real.entries()) {
      expect(planned[i * 2]!.center.distanceTo(at)).toBeLessThan(0.5);
    }
  });

  it("can be shot to pieces, and hurts whoever is beside it when it goes", () => {
    run(60);
    const truck = host.sim.trucks[0]!;
    const near = createActor(101, "near", "red");
    // Behind the truck from the shooter: its own steel must not shade the blast.
    near.position.set(truck.x + 4, 0, truck.z);
    addActor(near);
    const gun = new WeaponRuntime(getWeapon("m4a1"));
    const shooter = createActor(7, "shooter", "blue");
    addActor(shooter);
    shooter.position.set(truck.x - 30, 0, truck.z);
    const origin = new THREE.Vector3(truck.x - 30, 0.8, truck.z);
    let rounds = 0;
    while (truck.state === "parked" && rounds < 400) {
      gun.ammo = 30;
      gun.ads = 1;
      const direction = new THREE.Vector3(1, 0, 0);
      gun.fire({ shooter, world, time, direction, origin, accuracy: 1 });
      rounds += 1;
    }
    expect(truck.state).toBe("burning");
    expect(rounds).toBeGreaterThan(24);
    game.damageQueue.length = 0;
    run(8);
    expect(truck.state).toBe("wreck");
    const [event] = game.damageQueue.filter((e) => e.targetId === 101);
    expect(event?.attackerId).toBe(7);
    expect(event?.amount).toBeGreaterThan(80);
    removeActor(101);
    removeActor(7);
  });

  it("leaves nothing behind when the match is rebuilt, wreck or not", () => {
    run(5);
    const truck = host.sim.trucks[0]!;
    const { x, z } = truck;
    host.sim.strike(truck, {
      amount: 150,
      kind: "explosion",
      attackerId: 7,
      point: new THREE.Vector3(x, 1, z),
    });
    run(1);
    expect(truck.state).toBe("wreck");
    host.dispose(null);
    expect(world.dynamicCount).toBe(0);
    expect(destructibles.size).toBe(0);
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3(x, 30, z);
    expect(world.raycast(from, down, 29, MASK_BULLET)).toBeNull();

    built.dispose();
    built = buildTruckViews(3);
    host = new ConvoyHost(1, world, built.views);
    expect(host.sim.trucks.map((t) => t.state)).toEqual(Array(3).fill("driving"));
  });
});
