import * as THREE from "three";
import type { CollisionWorld } from "../physics/collisionWorld";
import { battlefield } from "./battlefield";
import { destructibles, type Destructible } from "./destructible";
import { game, queueDamage, type Actor } from "./gameState";
import { MASK_SOLID, type EntityId } from "./types";

/**
 * What an explosion does to whoever is near it.
 *
 * Damage is full inside a small core and falls to nothing at the radius, along
 * a curve that is steep close in: stepping behind a truck matters, being a few
 * metres further off matters more. A wall between you and it stops all of it.
 *
 * Only on the live battlefield (`battlefield.ts`). In a benchmark match a
 * rocket still does what it always did there, its direct hit and nothing else.
 */

export interface BlastSpec {
  /** Damage inside `coreM`. */
  damage: number;
  coreM: number;
  /** Nothing is felt past this. */
  radiusM: number;
}

export const BLASTS = {
  rocket: { damage: 140, coreM: 2, radiusM: 9 },
  /** A fuel tank and whatever was in the bed. */
  vehicle: { damage: 170, coreM: 3.5, radiusM: 13 },
} as const satisfies Record<string, BlastSpec>;

export function blastDamage(distanceM: number, spec: BlastSpec): number {
  if (distanceM >= spec.radiusM) return 0;
  if (distanceM <= spec.coreM) return spec.damage;
  const t = 1 - (distanceM - spec.coreM) / (spec.radiusM - spec.coreM);
  return spec.damage * t * t * (1.5 - 0.5 * t);
}

export interface Blast {
  point: THREE.Vector3;
  spec: BlastSpec;
  /** Who set it off; `ENVIRONMENT_ENTITY_ID` when nobody did. */
  attackerId: EntityId;
  weaponId: string;
  time: number;
  /** Already paid for by a direct hit. */
  struckId?: EntityId | null;
  /** The thing that blew up, which cannot also be hit by it. */
  source?: Destructible | null;
}

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();

/** Hurt everything in reach that the blast can see. */
export function applyBlast(world: CollisionWorld, blast: Blast): void {
  if (battlefield.rules !== "live") return;
  // A round that hit the ground is *on* it; look from just above, so the
  // surface it struck does not shade the whole blast.
  _from.copy(blast.point);
  _from.y = Math.max(_from.y, world.groundAt(_from.x, _from.z)) + 0.35;

  for (const actor of game.actors) {
    if (!actor.alive || actor.id === blast.struckId) continue;
    const amount = exposure(world, actor, blast);
    if (amount < 1) continue;
    queueDamage({
      targetId: actor.id,
      attackerId: blast.attackerId,
      amount,
      kind: "explosion",
      region: "chest",
      direction: _to.clone().sub(_from).normalize(),
      point: _to.clone(),
      distanceM: _to.distanceTo(_from),
      penetrated: false,
      weaponId: blast.weaponId,
      time: blast.time,
    });
  }

  for (const body of destructibles.bodies()) {
    if (body === blast.source) continue;
    const distance = Math.max(0, body.position.distanceTo(blast.point) - body.radius);
    const amount = blastDamage(distance, blast.spec);
    if (amount < 1) continue;
    body.strike({
      amount,
      kind: "explosion",
      attackerId: blast.attackerId,
      point: blast.point.clone(),
    });
  }
}

/**
 * How much of it reaches one person, measured to whichever of their chest and
 * head it can see. Leaves that point in `_to`.
 */
function exposure(world: CollisionWorld, actor: Actor, blast: Blast): number {
  const chest = actor.stance === "prone" ? 0.25 : actor.stance === "crouch" ? 0.8 : 1.15;
  const head = actor.stance === "prone" ? 0.4 : actor.stance === "crouch" ? 1.15 : 1.65;
  for (const height of [chest, head]) {
    _to.copy(actor.position);
    _to.y += height;
    const amount = blastDamage(_to.distanceTo(_from), blast.spec);
    if (amount < 1) continue;
    if (world.hasLineOfSight(_from, _to, MASK_SOLID, actor.id)) return amount;
  }
  return 0;
}
