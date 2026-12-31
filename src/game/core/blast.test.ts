import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { MatchDirector } from "../modes/match";
import { CollisionWorld, makeCollider } from "../physics/collisionWorld";
import { battlefield } from "./battlefield";
import { BLASTS, applyBlast, blastDamage, type Blast } from "./blast";
import { resolveDamage, type KillReport } from "./combat";
import { destructibles, type Destructible, type Strike } from "./destructible";
import {
  addActor,
  createActor,
  game,
  removeActor,
  resetPlayerForMatch,
  type Actor,
} from "./gameState";
import { LAYER } from "./types";

const added: Actor[] = [];
function stand(id: number, team: "blue" | "red", x: number): Actor {
  const actor = createActor(id, `bot-${id}`, team);
  actor.position.set(x, 0, 0);
  addActor(actor);
  added.push(actor);
  return actor;
}

/** Flat ground, with an optional wall across the x axis. */
function field(wallAt?: number): CollisionWorld {
  const world = new CollisionWorld(() => 0);
  if (wallAt !== undefined) {
    world.addStatic(
      makeCollider(
        new THREE.Vector3(wallAt, 1.5, 0),
        new THREE.Vector3(0.1, 1.5, 6),
        new THREE.Quaternion(),
        LAYER.prop,
        "concrete",
      ),
    );
  }
  return world;
}

function rocket(over: Partial<Blast> = {}): Blast {
  return {
    point: new THREE.Vector3(0, 0, 0),
    spec: BLASTS.rocket,
    attackerId: 1,
    weaponId: "pylon-at",
    time: 1,
    ...over,
  };
}

const hurt = (id: number) =>
  game.damageQueue.filter((e) => e.targetId === id).map((e) => e.amount);

beforeEach(() => {
  resetPlayerForMatch();
  // The player's seat is an actor too; keep it out of every blast.
  game.player.position.set(500, 0, 500);
  game.damageQueue.length = 0;
  battlefield.rules = "live";
});
afterEach(() => {
  for (const actor of added) removeActor(actor.id);
  added.length = 0;
  game.damageQueue.length = 0;
  game.matchDirector = null;
  destructibles.clear();
  battlefield.rules = "live";
  resetPlayerForMatch();
});

describe("blast falloff", () => {
  it.each(Object.entries(BLASTS))(
    "%s: full in the core, nothing at the radius, never rising between",
    (_, spec) => {
      expect(blastDamage(0, spec)).toBe(spec.damage);
      expect(blastDamage(spec.coreM, spec)).toBe(spec.damage);
      expect(blastDamage(spec.radiusM, spec)).toBe(0);
      let last = Infinity;
      for (let d = 0; d <= spec.radiusM; d += 0.25) {
        const now = blastDamage(d, spec);
        expect(now).toBeLessThanOrEqual(last);
        last = now;
      }
    },
  );
});

describe("a blast", () => {
  it("hurts the near more than the far, and nobody out of reach", () => {
    stand(101, "red", 3);
    stand(102, "red", 6);
    stand(103, "red", 20);
    applyBlast(field(), rocket());
    expect(hurt(101)[0]).toBeGreaterThan(hurt(102)[0]!);
    expect(hurt(102)[0]).toBeGreaterThan(0);
    expect(hurt(103)).toEqual([]);
  });

  it("is stopped by a wall", () => {
    stand(101, "red", 3);
    applyBlast(field(1.5), rocket());
    expect(hurt(101)).toEqual([]);
  });

  it("does not hit twice whoever the round itself struck", () => {
    stand(101, "red", 1);
    stand(102, "red", 2);
    applyBlast(field(), rocket({ struckId: 101 }));
    expect(hurt(101)).toEqual([]);
    expect(hurt(102)).toHaveLength(1);
  });

  it("spares a team mate and can kill the one who fired, for no score", () => {
    const shooter = stand(101, "red", 1);
    const mate = stand(102, "red", 2);
    const director = new MatchDirector("tdm");
    game.matchDirector = director;
    director.update(60);
    applyBlast(field(), rocket({ attackerId: 101 }));
    const kills: KillReport[] = [];
    resolveDamage(1, kills);
    for (const kill of kills) director.onKill(kill);
    expect(mate.health).toBe(mate.maxHealth);
    expect(shooter.alive).toBe(false);
    expect(director.phase).toBe("live");
    expect([director.scoreBlue, director.scoreRed, shooter.kills]).toEqual([0, 0, 0]);
  });

  it("breaks what can be broken, except the thing that blew up", () => {
    const strikes: string[] = [];
    const body = (name: string, x: number): Destructible => ({
      position: new THREE.Vector3(x, 1, 0),
      radius: 2,
      strike: (hit: Strike) => strikes.push(`${name} ${hit.kind}`),
    });
    const source = body("source", 0);
    destructibles.register(1, source);
    // Two colliders, one truck: it is hit once.
    const near = body("near", 6);
    destructibles.register(2, near);
    destructibles.register(3, near);
    destructibles.register(4, body("far", 60));
    applyBlast(field(), rocket({ source, spec: BLASTS.vehicle }));
    expect(strikes).toEqual(["near explosion"]);
  });

  it("does nothing in a match an AI player is measured in", () => {
    battlefield.rules = "benchmark";
    stand(101, "red", 1);
    let struck = false;
    destructibles.register(1, {
      position: new THREE.Vector3(),
      radius: 2,
      strike: () => (struck = true),
    });
    applyBlast(field(), rocket());
    expect(hurt(101)).toEqual([]);
    expect(struck).toBe(false);
  });
});
