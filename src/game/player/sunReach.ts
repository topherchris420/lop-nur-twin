import * as THREE from "three";
import { groundLight } from "../render/skyModel";
import { MASK_SIGHT } from "../core/types";
import type { CollisionWorld } from "../physics/collisionWorld";

/**
 * How much of the sun reaches the weapon in the player's hands.
 *
 * The weapon is drawn in a scene that holds nothing else, so no shadow map
 * can tell it that a hangar stands in the way. Rays can: a handful of points
 * where the weapon is held, each asked whether it sees the sun, give a share
 * that goes through the half-lit moment of stepping out from a wall instead
 * of switching at it.
 */

/** Metres from the eye; about the volume a held rifle takes up. */
const POINTS: readonly THREE.Vector3[] = [
  new THREE.Vector3(0, -0.15, 0),
  new THREE.Vector3(0.35, -0.2, 0.2),
  new THREE.Vector3(-0.35, -0.2, -0.2),
  new THREE.Vector3(0.2, 0.05, -0.35),
  new THREE.Vector3(-0.2, -0.35, 0.35),
];

/** Nothing on the site casts a shadow longer than this at a playable hour. */
const RANGE = 220;

/** How fast the light on the weapon follows the player's step, per second. */
const RATE = 14;

export class SunReach {
  private readonly clear = POINTS.map(() => true);
  private readonly origin = new THREE.Vector3();
  private next = 0;
  private value = -1;

  /** One ray a frame; the first call asks all of them. Returns 0 to 1. */
  update(world: CollisionWorld, eye: THREE.Vector3, dt: number): number {
    const first = this.value < 0;
    for (let i = first ? POINTS.length : 1; i > 0; i -= 1) {
      this.origin.copy(eye).add(POINTS[this.next]!);
      this.clear[this.next] =
        world.raycast(this.origin, groundLight.keyDirection, RANGE, MASK_SIGHT) === null;
      this.next = (this.next + 1) % POINTS.length;
    }
    const share = this.clear.filter(Boolean).length / POINTS.length;
    this.value = first
      ? share
      : this.value + (share - this.value) * (1 - Math.exp(-dt * RATE));
    return this.value;
  }
}
