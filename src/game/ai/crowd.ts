import * as THREE from "three";
import { HUMAN_METRICS, MASK_MOVEMENT } from "../core/types";
import type { Collider, CollisionWorld } from "../physics/collisionWorld";
import { projectBox } from "./navmesh";

/**
 * Local steering: how a bot gets to its next waypoint without walking into a
 * wall or into somebody else.
 *
 * This is the steering half of DetourCrowd, ported to TypeScript from Recast
 * Navigation (https://github.com/recastnavigation/recastnavigation, Copyright
 * (c) 2009 Mikko Mononen, zlib licence; see NOTICE). It is an altered version:
 *
 *  - `ObstacleAvoidance` is `dtObstacleAvoidanceQuery`. It tries a fan of
 *    velocities around the one the bot wants, prices each by how far it is from
 *    that, how much of a change it is and how soon it hits something, then
 *    looks again in a finer fan around the cheapest. Other bots are moving
 *    circles that are assumed to do half the avoiding (a reciprocal velocity
 *    obstacle); walls are line segments. Changed here: somebody who will not
 *    step aside, such as the player, is avoided in full.
 *  - `addWalls` is `dtLocalBoundary`, the nearest walls around the agent.
 *    Detour reads them off navmesh polygon edges, which Recast has already
 *    pulled in by the agent's radius. Here they are the collision boxes' own
 *    outlines pushed out by the radius, so they are exact and need no mesh.
 *  - `separation` and `overlap` are the two loops of the same names in
 *    `dtCrowd::update`.
 *
 * Routes still come from the grid (`navmesh.ts`): the bots read cover and
 * exposure off it, which a polygon mesh does not carry.
 *
 * Everything is a pure function of what is passed in, with no clock and no
 * random numbers, so a stepped match is the same match on every run.
 */

/** `dtCrowd::init`'s own defaults. */
const TUNING = {
  velBias: 0.4,
  weightDesVel: 2,
  weightCurVel: 0.75,
  weightSide: 0.75,
  weightToi: 2.5,
  /** Seconds ahead a collision is worth avoiding. */
  horizTime: 2.5,
  divs: 7,
  rings: 2,
  depth: 5,
} as const;

/** Agents and walls considered at once, nearest first. */
const MAX_CIRCLES = 6;
const MAX_SEGMENTS = 8;
/** How far off others and walls are looked for, metres. */
export const NEIGHBOUR_RANGE_M = 8;
const WALL_RANGE_M = 6;

/** Kept between a bot's capsule and a wall it walks along, metres. */
const WALL_CLEARANCE_M = 0.03;
/** A bot already closer than its clearance is this far outside the outline. */
const WALL_SLACK_M = 0.02;

/** Personal space, and how hard it is defended: `separationWeight`. */
const SEPARATION_M = 2;
const SEPARATION_WEIGHT = 2;
/** Seconds in which a body closes the last of the gap to whatever is ahead. */
const BRAKE_SECONDS = 0.15;
/** Further off than this nothing in the game is moving fast enough to need to. */
const BRAKE_WITHIN_M = 2;
/** `COLLISION_RESOLVE_FACTOR`, and the fastest an overlap is pushed apart. */
const RESOLVE = 0.7;
const MAX_PUSH_SPEED = 2;

const EPS = 1e-4;

interface Circle {
  x: number;
  z: number;
  radius: number;
  vx: number;
  vz: number;
  /** The velocity it wants, which decides the side to pass on. */
  dvx: number;
  dvz: number;
  yields: boolean;
  /** Direction to it, and that turned a quarter toward the side to pass on. */
  dpx: number;
  dpz: number;
  npx: number;
  npz: number;
  distance: number;
}

interface Segment {
  px: number;
  pz: number;
  qx: number;
  qz: number;
  touch: boolean;
  distanceSq: number;
}

/** The nearest point of one wall: which way it lies, and how far off touching. */
interface Contact {
  nx: number;
  nz: number;
  gap: number;
}

/** A box seen from above: outward normals in order round it, and how far each edge is out. */
interface Outline {
  readonly x: number;
  readonly z: number;
  readonly nx: readonly number[];
  readonly nz: readonly number[];
  readonly reach: readonly number[];
}

/** Static boxes do not move, so each outline is worked out once. */
const outlines = new WeakMap<Collider, Outline>();

function outlineOf(box: Collider): Outline {
  const known = outlines.get(box);
  if (known) return known;
  const flat = projectBox(box);
  const sides: { angle: number; reach: number }[] = [];
  for (let i = 0; i < flat.axes; i += 1) {
    let angle = Math.atan2(flat.nz[i]!, flat.nx[i]!);
    if (angle < 0) angle += Math.PI;
    if (angle >= Math.PI) angle -= Math.PI;
    // Two sides this close to parallel meet too far away to be a corner.
    if (sides.some((side) => Math.abs(Math.sin(side.angle - angle)) < 0.05)) continue;
    sides.push({ angle, reach: flat.nr[i]! });
  }
  sides.sort((a, b) => a.angle - b.angle);
  const round = [
    ...sides,
    ...sides.map(({ angle, reach }) => ({ angle: angle + Math.PI, reach })),
  ];
  const outline: Outline = {
    x: flat.cx,
    z: flat.cz,
    nx: round.map((side) => Math.cos(side.angle)),
    nz: round.map((side) => Math.sin(side.angle)),
    reach: round.map((side) => side.reach),
  };
  outlines.set(box, outline);
  return outline;
}

/** Squared distance from a point to a segment: `dtDistancePtSegSqr2D`. */
function distanceToSegmentSq(
  x: number,
  z: number,
  px: number,
  pz: number,
  qx: number,
  qz: number,
): number {
  const dx = qx - px;
  const dz = qz - pz;
  const d = dx * dx + dz * dz;
  let t = dx * (x - px) + dz * (z - pz);
  if (d > 0) t /= d;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ox = px + t * dx - x;
  const oz = pz + t * dz - z;
  return ox * ox + oz * oz;
}

const _min = new THREE.Vector3();
const _max = new THREE.Vector3();
const _near: Collider[] = [];
const _offset: number[] = [];
const _none: readonly number[] = [0, 0, 0, 0, 0, 0];
const _corner = { x: 0, z: 0 };

/** Where edge `i` of an outline, each pushed out by its `offset`, meets the next. */
function corner(outline: Outline, i: number, offset: readonly number[]): void {
  const j = (i + 1) % outline.nx.length;
  const ax = outline.nx[i]!;
  const az = outline.nz[i]!;
  const bx = outline.nx[j]!;
  const bz = outline.nz[j]!;
  const a = outline.reach[i]! + offset[i]!;
  const b = outline.reach[j]! + offset[j]!;
  const det = ax * bz - az * bx;
  _corner.x = outline.x + (a * bz - b * az) / det;
  _corner.z = outline.z + (b * ax - a * bx) / det;
}

export class ObstacleAvoidance {
  private readonly circles: Circle[] = [];
  private readonly segments: Segment[] = [];
  private readonly contacts: Contact[] = [];
  private readonly pattern = new Float64Array((TUNING.divs * TUNING.rings + 1) * 2);

  /** The agent, for the query being built. */
  private x = 0;
  private z = 0;
  private radius = 0;
  private vx = 0;
  private vz = 0;
  private dvx = 0;
  private dvz = 0;
  private invVmax = 0;

  /** Start a query for an agent at `position`. */
  reset(position: THREE.Vector3, radius: number): void {
    this.circles.length = 0;
    this.segments.length = 0;
    this.contacts.length = 0;
    this.x = position.x;
    this.z = position.z;
    this.radius = radius;
  }

  get wallCount(): number {
    return this.segments.length;
  }

  /**
   * Somebody to keep clear of. `yields` is whether they are steering by this
   * same rule and will do their half.
   */
  addAgent(
    position: THREE.Vector3,
    radius: number,
    velocity: THREE.Vector3,
    desired: THREE.Vector3,
    yields: boolean,
  ): void {
    const distance = Math.hypot(position.x - this.x, position.z - this.z);
    if (distance > NEIGHBOUR_RANGE_M) return;
    let at = this.circles.length;
    while (at > 0 && this.circles[at - 1]!.distance > distance) at -= 1;
    if (at >= MAX_CIRCLES) return;
    this.circles.splice(at, 0, {
      x: position.x,
      z: position.z,
      radius,
      vx: velocity.x,
      vz: velocity.z,
      dvx: desired.x,
      dvz: desired.z,
      yields,
      dpx: 0,
      dpz: 0,
      npx: 0,
      npz: 0,
      distance,
    });
    if (this.circles.length > MAX_CIRCLES) this.circles.length = MAX_CIRCLES;
  }

  /** The nearest walls a body of `height` standing at `feetY` could walk into. */
  addWalls(world: CollisionWorld, feetY: number, height: number): void {
    const low = feetY + HUMAN_METRICS.stepHeight + 0.02;
    const high = feetY + height - 0.02;
    _min.set(this.x - WALL_RANGE_M, low, this.z - WALL_RANGE_M);
    _max.set(this.x + WALL_RANGE_M, high, this.z + WALL_RANGE_M);
    for (const box of world.queryAABB(_min, _max, _near)) {
      if ((box.layer & MASK_MOVEMENT) === 0 || box.entityId !== null) continue;
      if (box.max.y <= low || box.min.y >= high) continue;
      this.addOutline(outlineOf(box));
    }
  }

  private addOutline(outline: Outline): void {
    const clear = this.radius + WALL_CLEARANCE_M;
    const sides = outline.nx.length;
    if (sides < 4) return;
    for (let i = 0; i < sides; i += 1) {
      const out =
        (this.x - outline.x) * outline.nx[i]! +
        (this.z - outline.z) * outline.nz[i]! -
        outline.reach[i]!;
      // An agent is never on the wrong side of a navmesh edge. This one can be,
      // by the clearance, so the edge gives way until it is not.
      _offset[i] = out > 0 ? Math.min(clear, Math.max(0, out - WALL_SLACK_M)) : clear;
    }
    let nearest = BRAKE_WITHIN_M;
    let nearX = 0;
    let nearZ = 0;
    for (let i = 0; i < sides; i += 1) {
      const nx = outline.nx[i]!;
      const nz = outline.nz[i]!;
      const out =
        (this.x - outline.x) * nx + (this.z - outline.z) * nz - outline.reach[i]!;
      // Facing away: `dtCrowd::update` skips these too.
      if (out <= _offset[i]!) continue;
      corner(outline, (i + sides - 1) % sides, _offset);
      const px = _corner.x;
      const pz = _corner.z;
      corner(outline, i, _offset);
      // Wound so that `price` can tell the wall's side of it from the agent's.
      this.addSegment(px, pz, _corner.x, _corner.z);

      // The wall itself, for `brake`: round its corners, not square.
      if (out > nearest) continue;
      corner(outline, i, _none);
      const along = Math.max(
        0,
        Math.min(
          (this.x - _corner.x) * nz - (this.z - _corner.z) * nx,
          this.edgeLength(outline, i),
        ),
      );
      const dx = _corner.x + nz * along - this.x;
      const dz = _corner.z - nx * along - this.z;
      const distance = Math.hypot(dx, dz);
      if (distance >= nearest || distance < EPS) continue;
      nearest = distance;
      nearX = dx / distance;
      nearZ = dz / distance;
    }
    if (nearest < BRAKE_WITHIN_M) {
      this.contacts.push({ nx: nearX, nz: nearZ, gap: Math.max(0, nearest - clear) });
    }
  }

  /** Length of edge `i`, whose far end is left in `_corner`. */
  private edgeLength(outline: Outline, i: number): number {
    corner(outline, (i + outline.nx.length - 1) % outline.nx.length, _none);
    const x = _corner.x;
    const z = _corner.z;
    corner(outline, i, _none);
    return Math.hypot(_corner.x - x, _corner.z - z);
  }

  private addSegment(px: number, pz: number, qx: number, qz: number): void {
    const distanceSq = distanceToSegmentSq(this.x, this.z, px, pz, qx, qz);
    if (distanceSq > WALL_RANGE_M * WALL_RANGE_M) return;
    let at = this.segments.length;
    while (at > 0 && this.segments[at - 1]!.distanceSq > distanceSq) at -= 1;
    if (at >= MAX_SEGMENTS) return;
    this.segments.splice(at, 0, {
      px,
      pz,
      qx,
      qz,
      touch: distanceSq < 0.01 * 0.01,
      distanceSq,
    });
    if (this.segments.length > MAX_SEGMENTS) this.segments.length = MAX_SEGMENTS;
  }

  /**
   * The best velocity to move at, given the one wanted: `sampleVelocityAdaptive`.
   * Never faster than `vmax`.
   */
  sample(
    velocity: THREE.Vector3,
    desired: THREE.Vector3,
    vmax: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    this.vx = velocity.x;
    this.vz = velocity.z;
    this.dvx = desired.x;
    this.dvz = desired.z;
    this.invVmax = vmax > 0 ? 1 / vmax : Number.MAX_VALUE;
    if (this.circles.length === 0 && this.segments.length === 0) {
      return out.set(desired.x, 0, desired.z);
    }
    this.prepare();
    const count = this.buildPattern();

    let reach = vmax * (1 - TUNING.velBias);
    let rx = desired.x * TUNING.velBias;
    let rz = desired.z * TUNING.velBias;
    for (let k = 0; k < TUNING.depth; k += 1) {
      let least = Number.MAX_VALUE;
      let bx = 0;
      let bz = 0;
      for (let i = 0; i < count; i += 1) {
        const vx = rx + this.pattern[i * 2]! * reach;
        const vz = rz + this.pattern[i * 2 + 1]! * reach;
        if (vx * vx + vz * vz > (vmax + 0.001) ** 2) continue;
        const penalty = this.price(vx, vz, least);
        if (penalty < least) {
          least = penalty;
          bx = vx;
          bz = vz;
        }
      }
      rx = bx;
      rz = bz;
      reach *= 0.5;
    }
    return out.set(rx, 0, rz);
  }

  private prepare(): void {
    for (const circle of this.circles) {
      const dx = circle.x - this.x;
      const dz = circle.z - this.z;
      const d = Math.hypot(dx, dz) || 1;
      circle.dpx = dx / d;
      circle.dpz = dz / d;
      const dvx = circle.dvx - this.dvx;
      const dvz = circle.dvz - this.dvz;
      // `dtTriArea2D(origin, dp, dv)`: which way it is crossing.
      const area = dvx * circle.dpz - circle.dpx * dvz;
      const side = area < 0.01 ? 1 : -1;
      circle.npx = -circle.dpz * side;
      circle.npz = circle.dpx * side;
    }
  }

  /** Zero, then rings of directions laid out around the wanted one. */
  private buildPattern(): number {
    const pattern = this.pattern;
    const length = Math.hypot(this.dvx, this.dvz);
    const ux = length > 0 ? this.dvx / length : 0;
    const uz = length > 0 ? this.dvz / length : 0;
    const step = (Math.PI * 2) / TUNING.divs;
    let count = 0;
    pattern[0] = 0;
    pattern[1] = 0;
    count += 1;
    for (let ring = 0; ring < TUNING.rings; ring += 1) {
      const r = (TUNING.rings - ring) / TUNING.rings;
      // Every other ring is turned half a step, so the two interleave.
      const first = (ring % 2) * step * 0.5;
      for (let i = 0; i < TUNING.divs; i += 1) {
        // Outward from straight ahead, right then left, so a tie goes ahead.
        const turn = first + (i % 2 === 0 ? -1 : 1) * Math.ceil(i / 2) * step;
        const c = Math.cos(turn);
        const s = Math.sin(turn);
        pattern[count * 2] = (ux * c - uz * s) * r;
        pattern[count * 2 + 1] = (ux * s + uz * c) * r;
        count += 1;
      }
    }
    return count;
  }

  /** What moving at `(vx, vz)` costs, or `least` once it cannot be cheaper. */
  private price(vx: number, vz: number, least: number): number {
    const strayed =
      TUNING.weightDesVel * Math.hypot(vx - this.dvx, vz - this.dvz) * this.invVmax;
    const changed =
      TUNING.weightCurVel * Math.hypot(vx - this.vx, vz - this.vz) * this.invVmax;
    const left = least - strayed - changed;
    // A hit sooner than this already costs more than the best so far.
    const soonest = (TUNING.weightToi / left - 0.1) * TUNING.horizTime;
    if (left <= 0 || soonest - TUNING.horizTime > -Number.EPSILON) return least;

    let hit: number = TUNING.horizTime;
    let side = 0;
    for (const circle of this.circles) {
      // Reciprocal: half the change of course is theirs, so aim for the average.
      const wx = circle.yields ? vx * 2 - this.vx - circle.vx : vx - circle.vx;
      const wz = circle.yields ? vz * 2 - this.vz - circle.vz : vz - circle.vz;
      const ahead = (circle.dpx * wx + circle.dpz * wz) * 0.5 + 0.5;
      const across = (circle.npx * wx + circle.npz * wz) * 2;
      side += Math.max(0, Math.min(1, ahead, across));

      const reach = this.radius + circle.radius;
      const sx = circle.x - this.x;
      const sz = circle.z - this.z;
      const a = wx * wx + wz * wz;
      if (a < EPS) continue;
      const b = wx * sx + wz * sz;
      const d = b * b - a * (sx * sx + sz * sz - reach * reach);
      if (d < 0) continue;
      const root = Math.sqrt(d);
      let enter = (b - root) / a;
      const leave = (b + root) / a;
      // Already overlapping: the longer it takes to get out, the worse.
      if (enter < 0 && leave > 0) enter = -enter * 0.5;
      if (enter >= 0 && enter < hit) {
        hit = enter;
        if (hit < soonest) return least;
      }
    }
    for (const wall of this.segments) {
      const dx = wall.qx - wall.px;
      const dz = wall.qz - wall.pz;
      let enter = 0;
      if (wall.touch) {
        if (-dz * vx + dx * vz < 0) continue;
      } else {
        const across = vz * dx - vx * dz;
        if (Math.abs(across) < 1e-6) continue;
        const wx = this.x - wall.px;
        const wz = this.z - wall.pz;
        enter = (dz * wx - dx * wz) / across;
        if (enter < 0 || enter > 1) continue;
        const along = (vz * wx - vx * wz) / across;
        if (along < 0 || along > 1) continue;
        // "Avoid less when facing walls."
        enter *= 2;
      }
      if (enter < hit) {
        hit = enter;
        if (hit < soonest) return least;
      }
    }
    if (this.circles.length > 0) side /= this.circles.length;
    return (
      strayed +
      changed +
      TUNING.weightSide * side +
      TUNING.weightToi / (0.1 + hit / TUNING.horizTime)
    );
  }

  /**
   * Lean the wanted velocity away from anybody inside personal space, without
   * making it any faster.
   */
  separation(desired: THREE.Vector3, speed: number): void {
    let x = 0;
    let z = 0;
    let crowding = 0;
    for (const circle of this.circles) {
      if (circle.distance > SEPARATION_M || circle.distance < 1e-3) continue;
      const near = circle.distance / SEPARATION_M;
      const weight = (SEPARATION_WEIGHT * (1 - near * near)) / circle.distance;
      x += (this.x - circle.x) * weight;
      z += (this.z - circle.z) * weight;
      crowding += 1;
    }
    if (crowding === 0) return;
    desired.x += x / crowding;
    desired.z += z / crowding;
    const got = Math.hypot(desired.x, desired.z);
    if (got > speed) desired.multiplyScalar((speed * speed) / (got * got));
  }

  /**
   * Take off whatever part of `velocity` would carry the agent into a wall or a
   * body it is about to touch. `sample` picks a clear course, but momentum has
   * to turn onto it, and Detour's agents have a navmesh to be held inside.
   */
  brake(velocity: THREE.Vector3): void {
    for (const { nx, nz, gap } of this.contacts) {
      const into = velocity.x * nx + velocity.z * nz;
      const most = gap / BRAKE_SECONDS;
      if (into <= most) continue;
      velocity.x -= nx * (into - most);
      velocity.z -= nz * (into - most);
    }
    for (const circle of this.circles) {
      if (circle.distance < EPS) continue;
      const nx = (circle.x - this.x) / circle.distance;
      const nz = (circle.z - this.z) / circle.distance;
      const into = velocity.x * nx + velocity.z * nz;
      const gap = Math.max(0, circle.distance - this.radius - circle.radius);
      const most = gap / BRAKE_SECONDS + Math.max(0, circle.vx * nx + circle.vz * nz);
      if (into <= most) continue;
      velocity.x -= nx * (into - most);
      velocity.z -= nz * (into - most);
    }
  }

  /**
   * How fast to move, on top of steering, to get out of anybody this agent is
   * standing in. False when it is standing in nobody.
   */
  overlap(dt: number, out: THREE.Vector3): boolean {
    out.set(0, 0, 0);
    let count = 0;
    for (const circle of this.circles) {
      const depth = this.radius + circle.radius - circle.distance;
      if (depth <= 0) continue;
      count += 1;
      if (circle.distance < EPS) {
        // On the same spot: go the way this one wants to, the other will not.
        out.x += -this.dvz * 0.01;
        out.z += this.dvx * 0.01;
        continue;
      }
      const push = (depth * 0.5 * RESOLVE) / circle.distance;
      out.x += (this.x - circle.x) * push;
      out.z += (this.z - circle.z) * push;
    }
    if (count === 0) return false;
    out.multiplyScalar(1 / (count * dt)).clampLength(0, MAX_PUSH_SPEED);
    return true;
  }
}
