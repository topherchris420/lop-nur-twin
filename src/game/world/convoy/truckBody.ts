import * as THREE from "three";
import { LAYER } from "../../core/types";
import {
  makeCollider,
  updateCollider,
  type Collider,
  type CollisionWorld,
} from "../../physics/collisionWorld";
import { PARKING, type PathPoint } from "./route";

/** What a truck is to a bullet, a boot and a path planner. */

const UP = new THREE.Vector3(0, 1, 0);
const _center = new THREE.Vector3();
const _turn = new THREE.Quaternion();

export interface Part {
  collider: Collider;
  /** Offset in the truck's own frame. */
  at: THREE.Vector3;
}

/** A box for the body and a box for the cab. */
export function truckParts(): Part[] {
  const part = (half: THREE.Vector3, at: THREE.Vector3): Part => ({
    collider: makeCollider(at, half, new THREE.Quaternion(), LAYER.prop, "metal"),
    at,
  });
  return [
    part(new THREE.Vector3(0.93, 0.4, 2.6), new THREE.Vector3(0, 0.78, 0)),
    part(new THREE.Vector3(0.78, 0.34, 0.78), new THREE.Vector3(0, 1.5, 0.06)),
  ];
}

/** Stand a truck's solid parts at a place on the ground. */
export function placeParts(
  parts: readonly Part[],
  { x, z, yaw }: PathPoint,
  groundY: number,
): void {
  _turn.setFromAxisAngle(UP, yaw);
  for (const { collider, at } of parts) {
    _center.copy(at).applyQuaternion(_turn);
    _center.x += x;
    _center.y += groundY;
    _center.z += z;
    updateCollider(collider, _center, _turn);
  }
}

/** The trucks where they will stop, for a nav grid built before they do. */
export function parkedTrucks(world: CollisionWorld): Collider[] {
  return PARKING.flatMap((place) => {
    const parts = truckParts();
    placeParts(parts, place, world.groundAt(place.x, place.z));
    return parts.map((p) => p.collider);
  });
}
