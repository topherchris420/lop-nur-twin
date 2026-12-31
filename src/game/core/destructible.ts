import type * as THREE from "three";
import type { DamageKind, EntityId } from "./types";

/**
 * Things in the world that a round or a blast can break: the convoy's trucks.
 *
 * They are not actors. An actor has a team, an aim and a place on the
 * scoreboard, and everything that lists actors would have had to learn to skip
 * a truck. A destructible is only a collider somebody answers for. With none
 * registered, which is every match an AI player is measured in, a strike is a
 * failed map lookup and the weapon code behaves exactly as it did.
 */

export interface Strike {
  amount: number;
  kind: DamageKind;
  /** Who gets the credit for what the damage leads to. */
  attackerId: EntityId;
  point: THREE.Vector3;
}

export interface Destructible {
  /** Its middle, for blast falloff and line of sight. */
  readonly position: THREE.Vector3;
  /** Metres from its middle that still count as touching it. */
  readonly radius: number;
  strike(hit: Strike): void;
}

class DestructibleRegistry {
  private readonly byCollider = new Map<number, Destructible>();

  register(colliderId: number, body: Destructible): void {
    this.byCollider.set(colliderId, body);
  }

  unregister(colliderId: number): void {
    this.byCollider.delete(colliderId);
  }

  /** The body behind a collider, or undefined for a wall. */
  at(colliderId: number): Destructible | undefined {
    return this.byCollider.get(colliderId);
  }

  /** A round landed on this collider. */
  strike(colliderId: number, hit: Strike): void {
    this.byCollider.get(colliderId)?.strike(hit);
  }

  /** Every body once, though a truck has several colliders. */
  bodies(): Set<Destructible> {
    return new Set(this.byCollider.values());
  }

  get size(): number {
    return this.byCollider.size;
  }

  clear(): void {
    this.byCollider.clear();
  }
}

export const destructibles = new DestructibleRegistry();
