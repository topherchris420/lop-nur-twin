import { mulberry32 } from "../../lib/noise";

/**
 * A shirt sleeve, simulated.
 *
 * Wrinkles written as sines look like sines: evenly deep, evenly spaced and
 * soft at the crest. The real ones have one cause, which is that a sleeve is
 * longer and wider than the arm in it and does not compress. So this takes the
 * cloth at its own size, pushes it onto a forearm that is shorter than it is,
 * and lets it find somewhere to go. The diamond buckles at the cuff, the long
 * drags off them and the slack hanging underneath all fall out of that.
 *
 * Position-based dynamics on a tube of points: threads that hardly stretch, a
 * weave that shears a little, a stiffness that keeps folds from being sharper
 * than cloth folds, and a forearm it may not enter. It is solved on a coarse
 * tube first, which decides where the folds are, then on one twice as fine,
 * which sharpens them. Runs once per sleeve when an arm is built, never in a
 * frame, and gives the same sleeve every time.
 */

export interface SleeveCloth {
  /** Points round the tube; the seam column is not repeated. */
  around: number;
  /** Rows along it, cuff first. */
  rows: number;
  /** x, y across the forearm and z along it, metres, per row then column. */
  points: Float32Array;
  /** Distance along the cloth itself from the cuff, metres, per row. */
  length: Float32Array;
}

/** Which way is down across the forearm, in the sleeve's own x and y. */
export type SleeveDown = readonly [number, number];

/** Rows of the turned hem, which elastic holds to the wrist. */
const LENGTH = 0.42;
export const HEM = 0.017;
/** The forearm is wider than it is deep. */
const FLAT = 0.84;

/** The forearm and what is on it, with the glove's gauntlet under the cuff. */
export function forearmRadius(s: number): number {
  return 0.0318 + 0.052 * s - 0.03 * s * s;
}

/** How far the cloth stands off the arm where it is held. */
const HEM_EASE = 0.0022;

/** Cloth per length of arm. Most of the excess gathers behind the cuff. */
function slack(s: number): number {
  const near = (s - 0.07) / 0.075;
  return 1.06 + 0.095 * Math.exp(-near * near);
}

/** Cloth per girth of arm. */
function ease(s: number): number {
  return 1.05 + 0.085 * Math.min(1, Math.max(0, (s - HEM) / 0.05));
}

interface Sheet {
  nu: number;
  nv: number;
  p: Float32Array;
  /** Rest length round the arm between neighbours, per row. */
  weft: Float32Array;
  /** Rest length along the arm from each row to the next. */
  warp: Float32Array;
  /** Rows at the cuff that are held. */
  held: number;
}

function makeSheet(nu: number, nv: number): Sheet {
  const weft = new Float32Array(nv);
  const warp = new Float32Array(nv);
  const ds = LENGTH / (nv - 1);
  // Ramanujan's perimeter for the forearm's ellipse.
  const h = ((1 - FLAT) / (1 + FLAT)) ** 2;
  const girth = Math.PI * (1 + FLAT) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
  let held = 0;
  for (let i = 0; i < nv; i += 1) {
    const s = i * ds;
    weft[i] = (girth * (forearmRadius(s) + HEM_EASE) * ease(s)) / nu;
    warp[i] = ds * (s < HEM ? 1 : slack(s));
    if (s <= HEM) held = i + 1;
  }
  return { nu, nv, p: new Float32Array(nu * nv * 3), weft, warp, held };
}

/** Pull two points toward `rest` apart. `ka` and `kb` say how far each moves. */
function link(
  p: Float32Array,
  a: number,
  b: number,
  rest: number,
  stretch: number,
  squash: number,
  ka: number,
  kb: number,
): void {
  const dx = p[b]! - p[a]!;
  const dy = p[b + 1]! - p[a + 1]!;
  const dz = p[b + 2]! - p[a + 2]!;
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (d < 1e-7) return;
  const k = ((d - rest) / d) * (d > rest ? stretch : squash);
  p[a] = p[a]! + dx * k * ka;
  p[a + 1] = p[a + 1]! + dy * k * ka;
  p[a + 2] = p[a + 2]! + dz * k * ka;
  p[b] = p[b]! - dx * k * kb;
  p[b + 1] = p[b + 1]! - dy * k * kb;
  p[b + 2] = p[b + 2]! - dz * k * kb;
}

function relax(
  sheet: Sheet,
  steps: number,
  down: SleeveDown,
  bend: number,
  loft: number,
): void {
  const { nu, nv, p, weft, warp, held } = sheet;
  const last = p.slice();
  const free = (i: number): number => (i < held || i === nv - 1 ? 0 : 1);
  const sag = 0.0000022;
  for (let step = 0; step < steps; step += 1) {
    const keep = 0.93 * (1 - (0.4 * step) / steps);
    for (let at = held * nu * 3; at < (nv - 1) * nu * 3; at += 1) {
      const now = p[at]!;
      const axis = at % 3;
      p[at] =
        now +
        (now - last[at]!) * keep +
        (axis === 0 ? down[0] : axis === 1 ? down[1] : 0) * sag;
      last[at] = now;
    }
    for (let i = held - 1; i < nv; i += 1) {
      const fi = free(i);
      const w = weft[i]!;
      const row = i * nu;
      for (let j = 0; j < nu; j += 1) {
        const a = (row + j) * 3;
        const right = (row + ((j + 1) % nu)) * 3;
        if (fi > 0) {
          link(p, a, right, w, 0.95, 0.6, 0.5, 0.5);
          link(p, a, (row + ((j + 2) % nu)) * 3, w * 2, 0, bend, 0.5, 0.5);
        }
        if (i + 1 >= nv) continue;
        const fj = free(i + 1);
        const sum = fi + fj;
        if (sum === 0) continue;
        const ka = fi / sum;
        const kb = fj / sum;
        const l = warp[i]!;
        const up = a + nu * 3;
        const diagonal = Math.sqrt(w * w + l * l);
        link(p, a, up, l, 0.95, 0.6, ka, kb);
        link(p, a, right + nu * 3, diagonal, 0.3, 0.12, ka, kb);
        link(p, right, up, diagonal, 0.3, 0.12, ka, kb);
        if (i + 2 < nv) {
          const fk = free(i + 2);
          const s2 = fi + fk;
          if (s2 > 0) {
            link(p, a, a + nu * 6, l + warp[i + 1]!, 0, bend, fi / s2, fk / s2);
          }
        }
      }
    }
    // The arm it may not enter, and the slack beyond which a fold falls over.
    for (let at = held * nu * 3; at < (nv - 1) * nu * 3; at += 3) {
      const x = p[at]!;
      const y = p[at + 1]!;
      const r = Math.sqrt(x * x + (y * y) / (FLAT * FLAT));
      const skin = forearmRadius(p[at + 2]!);
      let to = r;
      if (r < skin) to = skin;
      else if (r > skin + loft) to = r + (skin + loft - r) * 0.35;
      if (to === r || r < 1e-6) continue;
      const k = to / r;
      p[at] = x * k;
      p[at + 1] = y * k;
      if (r < skin) {
        // Cloth lying on the arm drags on it.
        last[at + 2] = last[at + 2]! + (p[at + 2]! - last[at + 2]!) * 0.5;
      }
    }
  }
}

/** The same cloth with twice the points each way. */
function refine(from: Sheet): Sheet {
  const to = makeSheet(from.nu * 2, from.nv * 2 - 1);
  const { nu, p } = from;
  for (let i = 0; i < to.nv; i += 1) {
    const i0 = i >> 1;
    const i1 = Math.min(from.nv - 1, i0 + (i & 1));
    for (let j = 0; j < to.nu; j += 1) {
      const j0 = j >> 1;
      const j1 = (j0 + (j & 1)) % nu;
      for (let k = 0; k < 3; k += 1) {
        to.p[(i * to.nu + j) * 3 + k] =
          0.25 *
          (p[(i0 * nu + j0) * 3 + k]! +
            p[(i0 * nu + j1) * 3 + k]! +
            p[(i1 * nu + j0) * 3 + k]! +
            p[(i1 * nu + j1) * 3 + k]!);
      }
    }
  }
  return to;
}

export function simulateSleeve(seed: number, down: SleeveDown): SleeveCloth {
  const random = mulberry32(seed * 7919 + 17);
  const coarse = makeSheet(48, 65);
  // A few wide, shallow dents say where the first folds go. Without them a
  // perfect tube has no reason to prefer one buckle over another.
  const dents = Array.from({ length: 44 }, () => ({
    a: random() * Math.PI * 2,
    s: HEM + random() * (LENGTH - HEM),
    depth: (random() - 0.45) * 0.008,
    wide: 0.22 + random() * 0.4,
    long: 0.007 + random() * 0.012,
    lean: (random() - 0.5) * 80,
  }));
  for (let i = 0; i < coarse.nv; i += 1) {
    const s = (i / (coarse.nv - 1)) * LENGTH;
    for (let j = 0; j < coarse.nu; j += 1) {
      const a = (j / coarse.nu) * Math.PI * 2;
      let r = forearmRadius(s) + HEM_EASE;
      if (i >= coarse.held && i < coarse.nv - 1) {
        r += 0.003;
        for (const dent of dents) {
          const along = (s - dent.s) / dent.long;
          let turn = a - dent.a - (s - dent.s) * dent.lean;
          turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
          const round = turn / dent.wide;
          r += dent.depth * Math.exp(-along * along - round * round);
        }
      }
      const at = (i * coarse.nu + j) * 3;
      coarse.p[at] = Math.cos(a) * r;
      coarse.p[at + 1] = Math.sin(a) * r * FLAT;
      coarse.p[at + 2] = s;
    }
  }
  relax(coarse, 220, down, 0.02, 0.0085);
  const fine = refine(coarse);
  relax(fine, 70, down, 0.035, 0.0095);

  const length = new Float32Array(fine.nv);
  for (let i = 1; i < fine.nv; i += 1) length[i] = length[i - 1]! + fine.warp[i - 1]!;
  return { around: fine.nu, rows: fine.nv, points: fine.p, length };
}
