import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { createActor, type Actor } from "../core/gameState";
import { LAYER } from "../core/types";
import { CollisionWorld, makeCollider } from "../physics/collisionWorld";
import { CharacterAnimator } from "./animation";
import { Ragdoll } from "./ragdoll";
import { B, createBones, resetToRest } from "./rig";

const DT = 1 / 60;
const NO_OFFSET = new THREE.Vector3();
const UPRIGHT = new THREE.Quaternion();

interface Body {
  readonly actor: Actor;
  readonly bones: THREE.Bone[];
  readonly group: THREE.Group;
  readonly ragdoll: Ragdoll;
  readonly world: CollisionWorld;
}

/** A soldier who has been walking (or standing) long enough to be mid-pose. */
function soldier(
  options: {
    world?: CollisionWorld;
    yaw?: number;
    velocity?: THREE.Vector3;
    at?: THREE.Vector3;
    seed?: number;
  } = {},
): Body {
  const world = options.world ?? new CollisionWorld(() => 0);
  const actor = createActor(7, "TEST", "red", false);
  actor.seed = options.seed ?? 11;
  actor.yaw = options.yaw ?? 0;
  if (options.at) actor.position.copy(options.at);
  if (options.velocity) {
    actor.velocity.copy(options.velocity);
    actor.speed = options.velocity.length();
  }
  const bones = createBones();
  const group = new THREE.Group();
  group.add(bones[B.root]!);
  const animator = new CharacterAnimator();
  animator.reset(actor);
  const ragdoll = new Ragdoll(world);
  for (let i = 0; i < 40; i += 1) {
    actor.position.addScaledVector(actor.velocity, DT);
    group.position.copy(actor.position);
    animator.update(bones, group, actor, DT, true);
    group.updateMatrixWorld(true);
    ragdoll.track(bones, NO_OFFSET, DT);
  }
  return { actor, bones, group, ragdoll, world };
}

/** Kill the soldier with a round travelling along `dir`, landing at `height`. */
function kill(body: Body, dir = new THREE.Vector3(0, 0, 1), head = false): void {
  const { actor } = body;
  actor.alive = false;
  actor.state = "dead";
  actor.deaths += 1;
  actor.deathDir.copy(dir).setY(0).normalize();
  actor.deathPoint.copy(actor.position).setY(actor.position.y + (head ? 1.65 : 1.25));
  actor.deathHeadshot = head;
  body.ragdoll.begin(actor, body.bones, null);
}

function draw(body: Body): void {
  body.ragdoll.pose(body.bones, body.group, NO_OFFSET);
  body.group.updateMatrixWorld(true);
}

function at(body: Body, bone: number): THREE.Vector3 {
  return new THREE.Vector3().setFromMatrixPosition(body.bones[bone]!.matrixWorld);
}

function highest(body: Body): number {
  return Math.max(
    ...[B.head, B.spine3, B.pelvis, B.shinL, B.shinR].map((b) => at(body, b).y),
  );
}

function run(body: Body, seconds: number, each?: () => void): void {
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i += 1) {
    body.ragdoll.step(DT);
    each?.();
  }
  draw(body);
}

/** How far a hinge is bent, positive the way it is built to bend. */
function bend(body: Body, bone: number): number {
  const q = body.bones[bone]!.quaternion;
  return 2 * Math.acos(Math.min(1, Math.abs(q.w)));
}

const HEADINGS = Array.from({ length: 8 }, (_, i) => (i / 8) * Math.PI * 2);

describe("Ragdoll", () => {
  it("starts from exactly the pose the soldier died in", () => {
    const body = soldier({ yaw: 0.7, velocity: new THREE.Vector3(1.5, 0, -4) });
    const before = body.bones.map((_, i) => at(body, i));
    kill(body);
    draw(body);
    body.bones.forEach((bone, i) => {
      // The root skins nothing; it moves so that the cull sphere can follow.
      if (i === B.root) return;
      expect(at(body, i).distanceTo(before[i]!), bone.name).toBeLessThan(1e-3);
    });
  });

  it("goes down within two seconds, whichever way it was shot", () => {
    for (const heading of HEADINGS) {
      const body = soldier();
      const standing = highest(body);
      const start = at(body, B.head);
      const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      kill(body, dir);
      run(body, 2);
      expect(highest(body), `heading ${heading.toFixed(2)}`).toBeLessThan(
        standing * 0.45,
      );
      const along = at(body, B.head).sub(start).dot(dir);
      expect(along, `heading ${heading.toFixed(2)}`).toBeGreaterThan(0.35);
    }
  });

  it("never sinks into the ground, comes apart or bends past its limits", () => {
    for (const heading of HEADINGS) {
      for (const head of [false, true]) {
        const body = soldier({ yaw: heading * 1.7, seed: 3 + heading });
        kill(body, new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), head);
        let lowest = 0;
        let gap = 0;
        let overrun = 0;
        run(body, 4, () => {
          lowest = Math.min(lowest, body.ragdoll.clearance());
          const strain = body.ragdoll.strain();
          gap = Math.max(gap, strain.gapM);
          overrun = Math.max(overrun, strain.overrunRad);
        });
        const label = `heading ${heading.toFixed(2)}, head ${head}`;
        expect(lowest, label).toBeGreaterThan(-0.03);
        expect(gap, label).toBeLessThan(0.03);
        expect(overrun, label).toBeLessThan(0.7);
      }
    }
  });

  it("leaves no arm standing in the air", () => {
    // The trunk stops before a flung arm has come down. Bringing the whole body
    // to rest with the trunk used to leave a hand 80 cm up, 1 fall in 20.
    for (let i = 0; i < 24; i += 1) {
      const yaw = i * 1.37;
      const speed = [0, 3, 6][i % 3]!;
      const velocity = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
      const body = soldier({ yaw, seed: i * 7 + 1, velocity: velocity.setLength(speed) });
      const heading = i * 0.83;
      kill(body, new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)), i % 4 === 0);
      run(body, 12);
      for (const hand of [B.handL, B.handR]) {
        expect(at(body, hand).y, `fall ${i}`).toBeLessThan(0.5);
      }
    }
  });

  it("comes to rest, and then does not move", () => {
    for (const heading of HEADINGS) {
      const body = soldier({ yaw: heading });
      kill(body, new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)));
      // Half of 120 measured falls were at rest in 2.8 s and the slowest in 9.5.
      run(body, 12);
      expect(body.ragdoll.asleep, `heading ${heading.toFixed(2)}`).toBe(true);
      const resting = at(body, B.head);
      run(body, 1);
      expect(at(body, B.head).distanceTo(resting)).toBe(0);
    }
  });

  it("carries a sprinter on in the direction he was running", () => {
    const body = soldier({ velocity: new THREE.Vector3(0, 0, -6) });
    const start = at(body, B.pelvis);
    kill(body, new THREE.Vector3(1, 0, 0));
    run(body, 3);
    expect(at(body, B.pelvis).z - start.z).toBeLessThan(-0.8);
  });

  it("lies on a slope", () => {
    const world = new CollisionWorld((x) => x * 0.35);
    const body = soldier({ world });
    kill(body, new THREE.Vector3(1, 0, 0));
    run(body, 5);
    expect(body.ragdoll.clearance()).toBeGreaterThan(-0.05);
    expect(at(body, B.head).y - world.groundAt(at(body, B.head).x, 0)).toBeLessThan(0.7);
  });

  it("is stopped by a wall", () => {
    const world = new CollisionWorld(() => 0);
    world.addStatic(
      makeCollider(
        new THREE.Vector3(0, 1.5, 1.2),
        new THREE.Vector3(4, 1.5, 0.3),
        UPRIGHT,
        LAYER.world,
        "concrete",
      ),
    );
    const body = soldier({ world });
    kill(body, new THREE.Vector3(0, 0, 1));
    run(body, 4, () => {
      draw(body);
      for (const bone of [B.head, B.spine3, B.pelvis, B.handL, B.handR, B.footL]) {
        expect(at(body, bone).z).toBeLessThan(0.93);
      }
    });
  });

  it("comes to rest on top of what it falls on", () => {
    const world = new CollisionWorld(() => 0);
    world.addStatic(
      makeCollider(
        new THREE.Vector3(0, 0.5, 0),
        new THREE.Vector3(4, 0.5, 4),
        UPRIGHT,
        LAYER.world,
        "concrete",
      ),
    );
    const body = soldier({ world, at: new THREE.Vector3(0, 1, 0) });
    // The animator reads the ground under a foot; here that is a deck.
    kill(body);
    run(body, 5);
    expect(at(body, B.pelvis).y).toBeGreaterThan(1.02);
    expect(at(body, B.head).y).toBeLessThan(1.7);
  });

  it("falls the same way twice, and differently for a different soldier", () => {
    const end = (seed: number): number[] => {
      const body = soldier({ seed });
      kill(body);
      run(body, 3);
      return body.bones.flatMap((_, i) => at(body, i).toArray());
    };
    const first = JSON.stringify(end(5));
    expect(JSON.stringify(end(5)) === first).toBe(true);
    expect(JSON.stringify(end(6)) === first).toBe(false);
  });

  it("holds together at the longest frame the game allows", () => {
    const body = soldier({ velocity: new THREE.Vector3(3, 0, -5) });
    kill(body);
    for (let i = 0; i < 80; i += 1) {
      body.ragdoll.step(0.05, i % 2 === 0);
      expect(body.ragdoll.strain().gapM).toBeLessThan(0.06);
    }
    draw(body);
    expect(highest(body)).toBeLessThan(0.8);
  });

  it("does not write to the actor", () => {
    const body = soldier();
    kill(body);
    const before = JSON.stringify(body.actor);
    run(body, 2);
    expect(JSON.stringify(body.actor)).toBe(before);
  });

  it("gives the bones back when the actor respawns", () => {
    const body = soldier();
    kill(body);
    run(body, 1);
    body.ragdoll.stop();
    expect(body.ragdoll.active).toBe(false);
    resetToRest(body.bones);
    const rest = createBones();
    body.bones.forEach((bone, i) => {
      expect(bone.position.distanceTo(rest[i]!.position), bone.name).toBeLessThan(1e-9);
      expect(bone.quaternion.angleTo(rest[i]!.quaternion), bone.name).toBeLessThan(1e-9);
    });
  });

  it("ends up on the pavement that is drawn, not in it", () => {
    const world = new CollisionWorld(() => 0);
    world.setGroundSurfaceFn(() => "concrete");
    const body = soldier({ world });
    kill(body);
    let fastest = 0;
    let last = body.ragdoll.clearance();
    run(body, 5, () => {
      const now = body.ragdoll.clearance();
      fastest = Math.max(fastest, now - last);
      last = now;
    });
    expect(body.ragdoll.clearance()).toBeGreaterThan(0.08);
    expect(fastest).toBeLessThan(0.02);
  });

  it("drops the rifle", () => {
    const body = soldier();
    kill(body);
    run(body, 3);
    expect(at(body, B.weapon).y).toBeLessThan(0.5);
    expect(bend(body, B.shinL)).toBeLessThan(2.6);
  });
});
