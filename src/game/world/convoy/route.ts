import { compound } from "@/lib/layout";

/**
 * Where the convoy drives.
 *
 * Three trucks come in off the open lakebed west of the apron, cross in front
 * of the opening spawn and stop in a loose line on the main apron, which is
 * where the first fight of nearly every match happens. They share the road in
 * and each peels off to its own place.
 *
 * Points are compound coordinates, metres; `layout.ts` turns them into the
 * world. `route.test.ts` holds every one of them clear of the structures.
 */

type UV = readonly [number, number];

const ROAD_IN: readonly UV[] = [
  [-404, -322],
  [-330, -282],
  [-250, -236],
  [-180, -200],
  [-118, -176],
];

/** The last stretch of each truck's drive; the final point is where it stops. */
const PLACES: readonly (readonly UV[])[] = [
  // The lead truck goes furthest, and swings side-on to whoever is watching.
  [
    [-60, -164],
    [-18, -154],
    [4, -139],
    [8, -124],
  ],
  [
    [-64, -163],
    [-32, -152],
    [-17, -139],
    [-19, -122],
  ],
  [
    [-72, -165],
    [-52, -158],
    [-36, -150],
  ],
];

/** Metres between one truck's start and the next. */
export const START_GAP_M = 17;

export interface PathPoint {
  x: number;
  z: number;
  /** Heading of travel, the game's yaw: forward is (-sin, -cos). */
  yaw: number;
}

/** A smooth curve through points, walked by distance. */
export class DrivePath {
  readonly length: number;
  private readonly xs: number[] = [];
  private readonly zs: number[] = [];
  private readonly at: number[] = [];

  constructor(points: readonly (readonly [number, number])[], stepM = 1) {
    const n = points.length;
    const p = (i: number): readonly [number, number] =>
      points[Math.min(n - 1, Math.max(0, i))]!;
    let run = 0;
    for (let i = 0; i < n - 1; i += 1) {
      const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
      const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / stepM));
      for (let k = i === 0 ? 0 : 1; k <= steps; k += 1) {
        const t = k / steps;
        const x = catmull(a[0], b[0], c[0], d[0], t);
        const z = catmull(a[1], b[1], c[1], d[1], t);
        const last = this.xs.length - 1;
        if (last >= 0) run += Math.hypot(x - this.xs[last]!, z - this.zs[last]!);
        this.xs.push(x);
        this.zs.push(z);
        this.at.push(run);
      }
    }
    this.length = run;
  }

  sample(distance: number, out: PathPoint): PathPoint {
    const s = Math.min(this.length, Math.max(0, distance));
    let lo = 0;
    let hi = this.at.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.at[mid]! <= s) lo = mid;
      else hi = mid;
    }
    const span = Math.max(1e-6, this.at[hi]! - this.at[lo]!);
    const t = (s - this.at[lo]!) / span;
    const dx = this.xs[hi]! - this.xs[lo]!;
    const dz = this.zs[hi]! - this.zs[lo]!;
    out.x = this.xs[lo]! + dx * t;
    out.z = this.zs[lo]! + dz * t;
    out.yaw = Math.atan2(-dx, -dz);
    return out;
  }
}

function catmull(a: number, b: number, c: number, d: number, t: number): number {
  const t2 = t * t;
  return (
    0.5 *
    (2 * b +
      (c - a) * t +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (3 * b - a - 3 * c + d) * t2 * t)
  );
}

export const CONVOY_PATHS: readonly DrivePath[] = PLACES.map(
  (place) => new DrivePath([...ROAD_IN, ...place].map(([u, v]) => compound(u, v))),
);

/** Where each truck ends up, for keeping scenery and paths out of the way. */
export const PARKING: readonly PathPoint[] = CONVOY_PATHS.map((path) =>
  path.sample(path.length, { x: 0, z: 0, yaw: 0 }),
);

/** A test for being within `margin` metres of anywhere the convoy drives. */
export function convoyRoad(margin: number): (x: number, z: number) => boolean {
  const spots: PathPoint[] = [];
  let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const path of CONVOY_PATHS) {
    for (let s = 0; s <= path.length + 2; s += 2) {
      const p = path.sample(s, { x: 0, z: 0, yaw: 0 });
      spots.push(p);
      minX = Math.min(minX, p.x - margin);
      maxX = Math.max(maxX, p.x + margin);
      minZ = Math.min(minZ, p.z - margin);
      maxZ = Math.max(maxZ, p.z + margin);
    }
  }
  return (x, z) =>
    x > minX &&
    x < maxX &&
    z > minZ &&
    z < maxZ &&
    spots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < margin * margin);
}
