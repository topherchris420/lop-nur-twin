import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HUMAN_METRICS, LAYER } from "../core/types";
import {
  CollisionWorld,
  closestPointOnCollider,
  makeCollider,
  type Collider,
} from "../physics/collisionWorld";
import { ObstacleAvoidance } from "./crowd";

const DT = 1 / 60;
const RADIUS = HUMAN_METRICS.radius;
const UP = new THREE.Vector3(0, 1, 0);

interface Agent {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly wanted: THREE.Vector3;
  readonly goal: THREE.Vector3;
  /** Zero for somebody who stands there and steers for nobody. */
  readonly speed: number;
}

function agent(x: number, z: number, gx: number, gz: number, speed = 4.2): Agent {
  return {
    position: new THREE.Vector3(x, 0, z),
    velocity: new THREE.Vector3(),
    wanted: new THREE.Vector3(),
    goal: new THREE.Vector3(gx, 0, gz),
    speed,
  };
}

function wall(
  world: CollisionWorld,
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  yaw = 0,
  y = 1.5,
  halfY = 1.5,
): Collider {
  const box = makeCollider(
    new THREE.Vector3(x, y, z),
    new THREE.Vector3(halfX, halfY, halfZ),
    new THREE.Quaternion().setFromAxisAngle(UP, yaw),
    LAYER.world,
    "concrete",
  );
  world.addStatic(box);
  return box;
}

const avoidance = new ObstacleAvoidance();
const _steer = new THREE.Vector3();

/** One frame, in the order `BotManager.move` does it, without its collision. */
function step(agents: readonly Agent[], world: CollisionWorld): void {
  for (const self of agents) {
    if (self.speed === 0) continue;
    self.wanted.copy(self.goal).sub(self.position);
    const left = self.wanted.length();
    self.wanted.multiplyScalar(left > 0.3 ? self.speed / left : 0);
    avoidance.reset(self.position, RADIUS);
    for (const other of agents) {
      if (other === self) continue;
      avoidance.addAgent(
        other.position,
        RADIUS,
        other.velocity,
        other.wanted,
        other.wanted.lengthSq() > 0,
      );
    }
    avoidance.addWalls(world, 0, HUMAN_METRICS.colliderHeight.stand);
    if (left > 0.3) {
      avoidance.separation(self.wanted, self.speed);
      avoidance.sample(self.velocity, self.wanted, self.speed, _steer);
    } else {
      _steer.set(0, 0, 0);
    }
    self.velocity.lerp(_steer, Math.min(1, DT * 9));
    avoidance.brake(self.velocity);
    if (avoidance.overlap(DT, _steer)) self.velocity.add(_steer);
    self.position.addScaledVector(self.velocity, DT);
  }
}

function closestPair(agents: readonly Agent[]): number {
  let least = Infinity;
  agents.forEach((a, i) => {
    for (const b of agents.slice(i + 1)) {
      least = Math.min(least, a.position.distanceTo(b.position));
    }
  });
  return least;
}

const _point = new THREE.Vector3();
const _chest = new THREE.Vector3();
function wallGap(self: Agent, box: Collider): number {
  _chest.copy(self.position).setY(1);
  return closestPointOnCollider(box, _chest, _point).distanceTo(_chest);
}

describe("ObstacleAvoidance", () => {
  it("leaves the wanted velocity alone on open ground", () => {
    avoidance.reset(new THREE.Vector3(), RADIUS);
    avoidance.addWalls(new CollisionWorld(() => 0), 0, 1.8);
    const wanted = new THREE.Vector3(3, 0, -1);
    avoidance.sample(new THREE.Vector3(), wanted, 4, _steer);
    expect(_steer.toArray()).toEqual([3, 0, -1]);
  });

  it("rounds the corner of a building without touching it, at any angle", () => {
    for (let i = 0; i < 12; i += 1) {
      const yaw = (i / 12) * Math.PI;
      const world = new CollisionWorld(() => 0);
      const box = wall(world, 0, 0, 3, 3, yaw);
      // Aimed past the middle, so one way round is always shorter.
      const self = agent(-9, 1.2, 9, 1.8, 6.8);
      let least = Infinity;
      for (let frame = 0; frame < 480; frame += 1) {
        step([self], world);
        least = Math.min(least, wallGap(self, box));
      }
      const label = `yaw ${yaw.toFixed(2)}`;
      expect(least, label).toBeGreaterThan(RADIUS - 0.005);
      expect(self.position.distanceTo(self.goal), label).toBeLessThan(0.5);
    }
  });

  it("stops short of a wall it is sent straight at, however fast it arrives", () => {
    const world = new CollisionWorld(() => 0);
    const box = wall(world, 0, 10, 40, 1);
    const self = agent(0, 0, 0, 30, 7.4);
    self.velocity.set(0, 0, 7.4);
    for (let frame = 0; frame < 300; frame += 1) {
      step([self], world);
      expect(wallGap(self, box)).toBeGreaterThan(RADIUS - 0.005);
    }
  });

  it("walks through a doorway", () => {
    const world = new CollisionWorld(() => 0);
    const left = wall(world, -5.5, 0, 5, 0.2);
    const right = wall(world, 5.5, 0, 5, 0.2);
    const self = agent(0.1, -5, 0, 5);
    for (let frame = 0; frame < 300; frame += 1) {
      step([self], world);
      expect(Math.min(wallGap(self, left), wallGap(self, right))).toBeGreaterThan(
        RADIUS - 0.005,
      );
    }
    expect(self.position.z).toBeGreaterThan(4.5);
  });

  it("ignores a kerb it can step over and a beam it can walk under", () => {
    const world = new CollisionWorld(() => 0);
    wall(world, 0, 3, 4, 0.5, 0, 0.15, 0.15);
    wall(world, 0, 5, 4, 0.5, 0, 3, 0.5);
    avoidance.reset(new THREE.Vector3(), RADIUS);
    avoidance.addWalls(world, 0, HUMAN_METRICS.colliderHeight.stand);
    expect(avoidance.wallCount).toBe(0);
  });

  it("passes somebody coming the other way", () => {
    for (const offset of [0, 0.05, 0.3, -0.2]) {
      const pair = [agent(-8, 0, 8, 0, 6.8), agent(8, offset, -8, offset, 6.8)];
      const world = new CollisionWorld(() => 0);
      let least = Infinity;
      for (let frame = 0; frame < 300; frame += 1) {
        step(pair, world);
        least = Math.min(least, closestPair(pair));
      }
      expect(least, `offset ${offset}`).toBeGreaterThan(2 * RADIUS);
      for (const self of pair) {
        expect(self.position.distanceTo(self.goal), `offset ${offset}`).toBeLessThan(0.5);
      }
    }
  });

  it("goes round somebody who will not move", () => {
    const self = agent(-6, 0, 6, 0);
    const other = agent(0, 0.02, 0, 0, 0);
    const world = new CollisionWorld(() => 0);
    for (let frame = 0; frame < 300; frame += 1) {
      step([self, other], world);
      expect(closestPair([self, other])).toBeGreaterThan(2 * RADIUS);
    }
    expect(self.position.distanceTo(self.goal)).toBeLessThan(0.5);
  });

  it("gets eight people across a circle without a collision", () => {
    const crowd = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2 + 0.03 * i;
      return agent(Math.cos(a) * 9, Math.sin(a) * 9, -Math.cos(a) * 9, -Math.sin(a) * 9);
    });
    const world = new CollisionWorld(() => 0);
    let least = Infinity;
    for (let frame = 0; frame < 900; frame += 1) {
      step(crowd, world);
      least = Math.min(least, closestPair(crowd));
    }
    expect(least).toBeGreaterThan(2 * RADIUS - 0.02);
    for (const self of crowd) {
      expect(self.position.distanceTo(self.goal)).toBeLessThan(0.8);
    }
  });

  it("parts two people who are standing in each other", () => {
    for (const gap of [0, 0.1, 0.4]) {
      const pair = [agent(0, 0, 5, 0), agent(gap, 0, 5, 3)];
      const world = new CollisionWorld(() => 0);
      for (let frame = 0; frame < 60; frame += 1) step(pair, world);
      expect(closestPair(pair), `gap ${gap}`).toBeGreaterThan(2 * RADIUS - 0.02);
    }
  });

  it("takes the same course every time", () => {
    const course = (): string => {
      const world = new CollisionWorld(() => 0);
      wall(world, 0, 0, 2, 1, 0.4);
      const crowd = [agent(-6, 0.4, 6, 0), agent(6, 0, -6, 0.5), agent(0, -6, 0.2, 6)];
      for (let frame = 0; frame < 240; frame += 1) step(crowd, world);
      return JSON.stringify(crowd.map((self) => self.position.toArray()));
    };
    expect(course()).toBe(course());
  });
});
