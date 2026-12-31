import { mulberry32 } from "@/lib/noise";
import type { EntityId } from "../../core/types";
import type { Strike } from "../../core/destructible";
import { ENVIRONMENT_ENTITY_ID } from "../../core/combat";
import { CONVOY_PATHS, START_GAP_M, type PathPoint } from "./route";

/**
 * What the convoy does: drive in, stop for people, park, take damage, burn,
 * blow up. No meshes, no colliders, no sound; `Convoy.tsx` reads this and puts
 * it on screen. The same seed and the same frames give the same convoy.
 */

/** Half extents of a truck, metres: across, up, along. */
export const TRUCK_HALF = { x: 1.0, y: 0.95, z: 2.65 } as const;

const CRUISE_MPS = 14;
/** Comfortable, and as hard as the brakes go. */
const ACCEL = 3.4;
const BRAKE = 7;
/** Room a driver leaves in front of the bumper. */
const PERSON_ROOM_M = 2;
const TRUCK_ROOM_M = 7;
/** Stuck this long behind something that will not move, it stays there. */
const GIVE_UP_S = 4;

const HEALTH = 1000;
const SMOKES_BELOW = 0.55;
/**
 * A blast is written for people, and a truck is mostly thin steel and fuel. At
 * this scale a rocket's direct hit (150) is enough on its own, and a truck
 * going up beside another sets it alight.
 */
const EXPLOSION_SCALE = 8;
const BULLET_SCALE = 0.8;
/** A blast that takes it below this does not wait for the fire. */
const COOK_OFF_AT = -150;

export type TruckState = "driving" | "parked" | "burning" | "wreck";

export interface Truck {
  readonly index: number;
  x: number;
  z: number;
  /** Heading of travel, the game's yaw. */
  yaw: number;
  /** m/s. */
  speed: number;
  /** m/s², smoothed, for how the body leans on its springs. */
  accel: number;
  /** Radians the front wheels are turned. */
  steer: number;
  state: TruckState;
  health: number;
  /** 0..1, how much is leaking out of the engine bay. */
  smoke: number;
  /** Who gets the credit when it goes up. */
  attackerId: EntityId;
}

export type ConvoyEvent =
  | { kind: "arrive"; truck: Truck }
  | { kind: "ignite"; truck: Truck }
  | { kind: "explode"; truck: Truck };

export interface Bystander {
  x: number;
  z: number;
}

interface Held extends Truck {
  distance: number;
  blockedFor: number;
  fuse: number;
}

const point: PathPoint = { x: 0, z: 0, yaw: 0 };

export class ConvoySim {
  readonly trucks: readonly Truck[];
  /** What happened since the last `update` began. Read it, do not keep it. */
  readonly events: ConvoyEvent[] = [];
  private readonly held: Held[];
  private readonly rand: () => number;
  private readonly struck: ConvoyEvent[] = [];

  constructor(seed: number) {
    this.rand = mulberry32((seed ^ 0xc04407) >>> 0);
    this.held = CONVOY_PATHS.map((path, index) => {
      // All start on the shared road, the lead truck furthest along.
      const distance = (CONVOY_PATHS.length - 1 - index) * START_GAP_M;
      path.sample(distance, point);
      return {
        index,
        x: point.x,
        z: point.z,
        yaw: point.yaw,
        speed: CRUISE_MPS,
        accel: 0,
        steer: 0,
        state: "driving",
        health: HEALTH,
        smoke: 0,
        attackerId: ENVIRONMENT_ENTITY_ID,
        distance,
        blockedFor: 0,
        fuse: Infinity,
      };
    });
    this.trucks = this.held;
  }

  /** `people` is everyone on foot a driver should not run over. */
  update(dt: number, people: readonly Bystander[]): void {
    this.events.length = 0;
    this.events.push(...this.struck);
    this.struck.length = 0;
    for (const truck of this.held) {
      if (truck.state === "driving") this.drive(truck, dt, people);
      if (truck.state === "burning") {
        truck.fuse -= dt;
        if (truck.fuse <= 0) {
          truck.state = "wreck";
          truck.speed = 0;
          this.events.push({ kind: "explode", truck });
        }
      }
    }
  }

  /** Something hit a truck. A wreck has nothing left to give. */
  strike(truck: Truck, hit: Strike): void {
    const held = this.held[truck.index]!;
    if (held.state === "wreck") return;
    held.health -=
      hit.amount * (hit.kind === "explosion" ? EXPLOSION_SCALE : BULLET_SCALE);
    held.attackerId = hit.attackerId;
    held.smoke = Math.min(1, Math.max(0, 1 - held.health / HEALTH / SMOKES_BELOW));
    if (held.health > 0) return;
    if (held.state !== "burning") {
      held.state = "burning";
      held.speed = 0;
      held.accel = 0;
      // Long enough to run, short enough to matter.
      held.fuse = 4 + this.rand() * 3;
      this.struck.push({ kind: "ignite", truck: held });
    }
    // Never on the frame it was hit: two trucks side by side go one after the
    // other, which is both what happens and what can be followed.
    if (hit.kind === "explosion" && held.health < COOK_OFF_AT)
      held.fuse = Math.min(held.fuse, 0.3);
  }

  private drive(truck: Held, dt: number, people: readonly Bystander[]): void {
    const path = CONVOY_PATHS[truck.index]!;
    const left = path.length - truck.distance;
    const fx = -Math.sin(truck.yaw);
    const fz = -Math.cos(truck.yaw);

    // How far it may still roll: to its place, to whoever is in the road, to
    // the truck in front.
    let room = left;
    let standing = false;
    const reach =
      TRUCK_HALF.z + PERSON_ROOM_M + (truck.speed * truck.speed) / (2 * BRAKE);
    for (const body of people) {
      const dx = body.x - truck.x;
      const dz = body.z - truck.z;
      const ahead = dx * fx + dz * fz;
      const aside = Math.abs(dx * -fz + dz * fx);
      if (ahead < 0 || ahead > reach + 6 || aside > TRUCK_HALF.x + 0.9) continue;
      room = Math.min(room, ahead - TRUCK_HALF.z - PERSON_ROOM_M);
    }
    for (const other of this.held) {
      if (other === truck) continue;
      const dx = other.x - truck.x;
      const dz = other.z - truck.z;
      const ahead = dx * fx + dz * fz;
      const aside = Math.abs(dx * -fz + dz * fx);
      if (ahead < 0 || aside > TRUCK_HALF.z + 0.6) continue;
      const gap = ahead - 2 * TRUCK_HALF.z - TRUCK_ROOM_M;
      // A truck pulling away needs less room than one standing still.
      const rolling = (other.speed * other.speed) / (2 * BRAKE);
      if (gap + rolling >= room) continue;
      room = gap + rolling;
      standing = other.state !== "driving";
    }

    // Slow for the bend: compare the heading a little further on.
    path.sample(truck.distance + 4 + truck.speed * 0.6, point);
    const bend = Math.abs(wrap(point.yaw - truck.yaw));
    const target =
      room <= 0
        ? 0
        : Math.min(CRUISE_MPS / (1 + bend * 2.2), Math.sqrt(2 * ACCEL * 0.9 * room));
    const before = truck.speed;
    const change = target - truck.speed;
    truck.speed = Math.max(
      0,
      truck.speed + Math.max(-BRAKE * dt, Math.min(ACCEL * dt, change)),
    );
    // Someone stepped in front too late for the brakes: stand on them anyway.
    if (room < 0.05 - PERSON_ROOM_M * 0.5) truck.speed = 0;
    truck.accel += ((truck.speed - before) / Math.max(dt, 1e-4) - truck.accel) * 0.12;

    truck.distance += truck.speed * dt;
    path.sample(truck.distance, point);
    const turned = wrap(point.yaw - truck.yaw);
    truck.x = point.x;
    truck.z = point.z;
    truck.yaw = point.yaw;
    const rate = truck.speed > 0.5 ? turned / Math.max(dt, 1e-4) / truck.speed : 0;
    truck.steer += (Math.atan(rate * 3.2) - truck.steer) * Math.min(1, dt * 6);

    truck.blockedFor = standing && truck.speed < 0.2 ? truck.blockedFor + dt : 0;
    if (left < 0.15 || truck.blockedFor > GIVE_UP_S) {
      truck.state = "parked";
      truck.speed = 0;
      this.events.push({ kind: "arrive", truck });
    }
  }
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}
