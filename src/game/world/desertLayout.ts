import {
  ALL_SEGMENTS,
  APRONS,
  GROUND_OVERLOOK,
  STRUCTURES,
  compound,
  type ApronDef,
} from "@/lib/layout";
import { mulberry32, seededNoise2D } from "@/lib/noise";
import { convoyRoad } from "./convoy/route";

/**
 * Where the desert's own things stand: shrubs, rock outcrops, and a line of
 * telephone poles. Placement only, in world metres; `desert.ts` builds them.
 *
 * All of it is laid out in the compound frame from the same tables as the
 * buildings, on ground nobody uses: off the pavement, clear of every
 * structure, of the spawn and of the road the convoy drives in on.
 */

export interface Shrub {
  x: number;
  z: number;
  yaw: number;
  scale: number;
  kind: number;
}

export interface Boulder {
  x: number;
  z: number;
  yaw: number;
  /** Full width, height above ground, and depth, in metres. */
  size: readonly [number, number, number];
  /** Lean about the two level axes, radians. */
  lean: readonly [number, number];
  kind: number;
}

export interface Pole {
  x: number;
  z: number;
  /** Which way its cross-arm faces. */
  yaw: number;
  lean: readonly [number, number];
  /** Whether wire runs from the pole before this one. */
  wired: boolean;
}

export interface DesertLayout {
  shrubs: Shrub[];
  boulders: Boulder[];
  poles: Pole[];
}

/** Everything solid keeps this far from anything built, in metres. */
export const SOLID_CLEARANCE_M = 12;
const SHRUB_CLEARANCE_M = 3;
const POLE_SPACING_M = 46;

function rectangleDistance(
  x: number,
  z: number,
  [cx, cz]: readonly [number, number],
  width: number,
  depth: number,
  turn: number,
): number {
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const dx = x - cx;
  const dz = z - cz;
  const lx = Math.abs(dx * c + dz * s) - width / 2;
  const lz = Math.abs(-dx * s + dz * c) - depth / 2;
  return Math.hypot(Math.max(0, lx), Math.max(0, lz)) + Math.min(0, Math.max(lx, lz));
}

const apronDistance = (x: number, z: number, a: ApronDef): number =>
  rectangleDistance(x, z, a.center, a.size[0], a.size[1], a.rotation);

/** Metres to the nearest edge of any paved surface; negative on it. */
export function pavementDistance(x: number, z: number): number {
  let best = Infinity;
  for (const s of ALL_SEGMENTS) {
    const dx = s.to[0] - s.from[0];
    const dz = s.to[1] - s.from[1];
    const t = ((x - s.from[0]) * dx + (z - s.from[1]) * dz) / (dx * dx + dz * dz);
    const u = Math.min(1, Math.max(0, t));
    const d = Math.hypot(x - s.from[0] - dx * u, z - s.from[1] - dz * u) - s.width / 2;
    best = Math.min(best, d);
  }
  for (const a of APRONS) best = Math.min(best, apronDistance(x, z, a));
  return best;
}

/** Metres to the nearest building or parked airframe; negative inside. */
export function structureDistance(x: number, z: number): number {
  let best = Infinity;
  for (const s of STRUCTURES)
    best = Math.min(
      best,
      rectangleDistance(x, z, s.position, s.size[0], s.size[2], -s.rotation),
    );
  return best;
}

export function layoutDesert(
  density: number,
  solids: boolean,
  seed = 0x5a4d,
): DesertLayout {
  const rand = mulberry32(seed);
  const road = convoyRoad(SOLID_CLEARANCE_M);
  const [spawnX, spawnZ] = GROUND_OVERLOOK.position;
  const clear = (x: number, z: number, margin: number): boolean =>
    pavementDistance(x, z) >= margin &&
    structureDistance(x, z) >= margin &&
    Math.hypot(x - spawnX, z - spawnZ) >= margin &&
    !road(x, z);

  /* ------------------------------------------------------------ rock */
  const boulders: Boulder[] = [];
  const outcrops: [number, number][] = [];
  // The open ground between the apron and the runway, and east of the ramps.
  const fields = [
    { u: [-330, 330], v: [-300, -168], count: 15, gap: 38 },
    { u: [232, 360], v: [-150, 60], count: 5, gap: 34 },
  ] as const;
  for (const field of fields) {
    let placed = 0;
    for (let tries = 0; tries < 400 && placed < field.count; tries += 1) {
      const [x, z] = compound(
        field.u[0] + rand() * (field.u[1] - field.u[0]),
        field.v[0] + rand() * (field.v[1] - field.v[0]),
      );
      // Five metres of rock round the middle, all of it clear.
      if (!clear(x, z, SOLID_CLEARANCE_M + 5)) continue;
      if (outcrops.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < field.gap)) continue;
      outcrops.push([x, z]);
      placed += 1;
      outcrop(boulders, x, z, rand);
    }
  }

  /* ----------------------------------------------------------- poles */
  const poles: Pole[] = [];
  // The arm lies across the line, which runs along the compound's u axis.
  const [ox, oz] = compound(0, 0);
  const [ux, uz] = compound(1, 0);
  const armYaw = Math.atan2(-(ux - ox), -(uz - oz));
  let missing = Infinity;
  for (let u = -760; u <= 640; u += POLE_SPACING_M) {
    const [x, z] = compound(u + (rand() - 0.5) * 2, -204 + (rand() - 0.5) * 1.6);
    const lean = [(rand() - 0.5) * 0.07, (rand() - 0.5) * 0.07] as const;
    const free =
      clear(x, z, SOLID_CLEARANCE_M) &&
      outcrops.every(([cx, cz]) => Math.hypot(cx - x, cz - z) > 7);
    if (!free) {
      missing += 1;
      continue;
    }
    // One pole missing is a long span; two is a break in the line.
    poles.push({ x, z, yaw: armYaw, lean, wired: missing <= 1 });
    missing = 0;
  }

  /* ---------------------------------------------------------- shrubs */
  const shrubs: Shrub[] = [];
  const growth = seededNoise2D(seed + 1);
  const wanted = Math.round(2300 * density);
  for (let tries = 0; tries < wanted * 8 && shrubs.length < wanted; tries += 1) {
    // Most of them where the apron looks out; the rest thin, to the horizon.
    const near = rand() < 0.6;
    const [x, z] = near
      ? compound(-300 + rand() * 620, -340 + rand() * 185)
      : compound(-470 + rand() * 900, -455 + rand() * 640);
    const roll = rand();
    const yaw = rand() * Math.PI * 2;
    const size = rand();
    const kind = Math.floor(rand() * 3);
    // They grow where water stood: in patches, with bare ground between.
    const patch = growth(x / 70, z / 70) * 0.6 + growth(x / 19, z / 19) * 0.4;
    if (roll > 0.35 + patch * 0.9) continue;
    if (!clear(x, z, SHRUB_CLEARANCE_M)) continue;
    if (boulders.some((b) => Math.hypot(b.x - x, b.z - z) < b.size[0] * 0.55)) continue;
    shrubs.push({ x, z, yaw, scale: 0.6 + size * size * 1.05, kind });
  }

  return { shrubs, boulders: solids ? boulders : [], poles: solids ? poles : [] };
}

/** One big block, one or two leaning on it, and a low shelf. */
function outcrop(out: Boulder[], x: number, z: number, rand: () => number): void {
  const strike = rand() * Math.PI;
  const block = (
    along: number,
    across: number,
    size: readonly [number, number, number],
  ): void => {
    out.push({
      x: x + Math.cos(strike) * along - Math.sin(strike) * across,
      z: z - Math.sin(strike) * along - Math.cos(strike) * across,
      yaw: strike + (rand() - 0.5) * 0.5,
      size,
      lean: [(rand() - 0.5) * 0.2, (rand() - 0.5) * 0.2],
      kind: Math.floor(rand() * 3),
    });
  };
  const width = 2.8 + rand() * 1.8;
  block(0, 0, [width, 1.5 + rand() * 1.1, 1.8 + rand() * 1.1]);
  block(width * 0.62, 0.3, [1.7 + rand(), 0.9 + rand() * 0.6, 1.4 + rand() * 0.7]);
  if (rand() < 0.7)
    block(-width * 0.6, -0.4, [1.5 + rand(), 0.7 + rand() * 0.7, 1.3 + rand() * 0.6]);
  block(width * 0.1, 1.7 + rand() * 0.5, [2.2 + rand(), 0.45 + rand() * 0.25, 1.4]);
}
