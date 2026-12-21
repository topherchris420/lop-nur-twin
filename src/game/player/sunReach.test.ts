import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { LAYER } from "../core/types";
import { CollisionWorld, makeCollider } from "../physics/collisionWorld";
import { groundLight } from "../render/skyModel";
import { SunReach } from "./sunReach";

const EYE = new THREE.Vector3(0, 1.6, 0);

/** A wall to the east, and a sun low behind it. */
function walled(): CollisionWorld {
  const world = new CollisionWorld(() => 0);
  world.addStatic(
    makeCollider(
      new THREE.Vector3(6, 5, 0),
      new THREE.Vector3(0.5, 5, 20),
      new THREE.Quaternion(),
      LAYER.world,
      "concrete",
    ),
  );
  return world;
}

describe("SunReach", () => {
  const before = groundLight.keyDirection.clone();
  afterEach(() => void groundLight.keyDirection.copy(before));

  it("is all or nothing in the open and behind a wall, from the first frame", () => {
    groundLight.keyDirection.set(1, 0.4, 0).normalize();
    expect(new SunReach().update(new CollisionWorld(() => 0), EYE, 0.016)).toBe(1);
    expect(new SunReach().update(walled(), EYE, 0.016)).toBe(0);
  });

  it("eases between them when the player steps out", () => {
    groundLight.keyDirection.set(1, 0.4, 0).normalize();
    const world = walled();
    const reach = new SunReach();
    reach.update(world, EYE, 0.016);
    const out = new THREE.Vector3(0, 1.6, 40);
    let last = 0;
    for (let i = 0; i < 40; i += 1) {
      const now = reach.update(world, out, 0.016);
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now - last).toBeLessThan(0.25);
      last = now;
    }
    expect(last).toBeGreaterThan(0.97);
  });
});
