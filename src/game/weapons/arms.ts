import * as THREE from "three";
import { patchShader } from "../../gfx/shaderPatch";
import { HEM, simulateSleeve, type SleeveCloth, type SleeveDown } from "./cloth";
import {
  blend,
  ellipsoid,
  fieldOcclusion,
  frameFrom,
  roundBox,
  roundCone,
  smax,
  smin,
  surfaceNets,
  toParent,
  union,
  v3,
  type Field,
  type Frame,
  type V3,
} from "./sdf";

/**
 * First-person arms: gloved hands that actually close on the weapon.
 *
 * The rifle is the most-looked-at object in the game and the hands are what
 * tell the eye it is held. Two things made the earlier arms read as wrong
 * before anyone could say why: they were assembled from tubes and balls, so
 * every joint was a bead, and their curl was authored by hand, so fingers sat
 * in the polymer or a centimetre off it.
 *
 * Here each hand is one signed distance field — palm, metacarpals, thenar
 * pad, finger segments, knuckle armour and cuff blended with a smooth minimum
 * — meshed once with surface nets. The fingers are *solved*, not posed: every
 * joint closes about its flexion axis until its segment meets the weapon's
 * own contact shape, so the grasp follows whatever grip or handguard the
 * weapon builder describes. The weapon is then carved out of the hand, which
 * is what flattens a palm against a grip instead of letting it pass through,
 * and the same weapon field darkens the glove where the two touch.
 *
 * Hands are rigid children of the weapon. In a first-person view the hands
 * never move relative to the gun, so recoil, sway, aim and reload come free
 * and an elbow pop is impossible. The sleeves run back past the near plane
 * and are never seen to end.
 */

/* ------------------------------------------------------------------ */
/* What a weapon tells the arms                                        */
/* ------------------------------------------------------------------ */

/** A solid the hands collide with, in weapon space. */
export type ContactSolid =
  | { kind: "box"; center: V3; half: V3; radius: number; pitch?: number }
  | { kind: "tube"; center: V3; radius: number; halfLength: number };

export interface HandPlacement {
  /** Where the centre of the palm's contact surface sits, weapon space. */
  palm: V3;
  /** Direction the palm faces (toward the thing it holds). */
  facing: V3;
  /** Direction the index finger lies from the little finger. */
  indexSide: V3;
  /** Direction from the wrist to the elbow. */
  forearm: V3;
  /** Direction the thumb metacarpal points. */
  thumb: V3;
  /** Optional point the index fingertip reaches for (a trigger). */
  trigger?: V3;
  /**
   * Close over the firing hand as well as the weapon — a two-handed pistol
   * grip, where the support fingers wrap the firing fingers.
   */
  cup?: boolean;
}

export interface GraspSpec {
  /** Everything the firing hand touches or shadows. */
  contact: readonly ContactSolid[];
  right: HandPlacement;
  /** Null for one-handed weapons. */
  left: HandPlacement | null;
}

export interface ArmsModel {
  /** Parent these directly under the weapon root; they are in weapon space. */
  right: THREE.Group;
  left: THREE.Group | null;
  triangleCount: number;
  dispose(): void;
}

/* ------------------------------------------------------------------ */
/* Palette                                                              */
/* ------------------------------------------------------------------ */

/** sRGB hex to the linear triple vertex colours are stored in. */
function linear(hex: number): V3 {
  const c = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return [c((hex >> 16) & 255), c((hex >> 8) & 255), c(hex & 255)];
}

// Coyote knit back, suede palm, black rubber armour, webbing at the wrist.
// Desaturated on purpose: a saturated glove under the desert key reads as a toy.
const GLOVE = linear(0x8d7b60);
const LEATHER = linear(0x6b5a47);
const ARMOR = linear(0x35322f);
const STRAP = linear(0x57503f);

/* ------------------------------------------------------------------ */
/* Contact field                                                       */
/* ------------------------------------------------------------------ */

function solidField(s: ContactSolid): Field {
  if (s.kind === "tube") {
    const [cx, cy, cz] = s.center;
    const r = s.radius;
    const h = s.halfLength;
    const f: Field = (x, y, z) => {
      const dr = Math.hypot(x - cx, y - cy) - r;
      const dz = Math.abs(z - cz) - h;
      return Math.min(Math.max(dr, dz), 0) + Math.hypot(Math.max(dr, 0), Math.max(dz, 0));
    };
    f.bound = { c: s.center, r: Math.hypot(r, h) };
    return f;
  }
  const pitch = s.pitch ?? 0;
  const c = Math.cos(pitch);
  const sn = Math.sin(pitch);
  // Same convention as `place(..., rx)`: rotate about +X by `pitch`.
  const frame: Frame = {
    o: s.center,
    x: [1, 0, 0],
    y: [0, c, sn],
    z: [0, -sn, c],
  };
  return roundBox(frame, s.half[0], s.half[1], s.half[2], s.radius);
}

/* ------------------------------------------------------------------ */
/* Hand skeleton                                                       */
/* ------------------------------------------------------------------ */

/**
 * Right hand, local frame: +x toward the little finger, +y distal (wrist to
 * knuckles), +z dorsal. The left hand is this model mirrored in x. Joint
 * centres, segment lengths and radii are a large adult hand plus ~1 mm of
 * glove. The radii leave a couple of millimetres between neighbouring
 * fingers at the knuckles: at 10.5 mm, on 20 mm centres, they overlapped and
 * the four fingers meshed as one paddle, which is the mitten a review saw.
 */
interface FingerDef {
  mcp: V3;
  dir: V3;
  lengths: readonly [number, number, number];
  radii: readonly [number, number, number, number];
  /** Rest flexion per joint, radians. */
  rest: readonly [number, number, number];
}

const FINGERS: readonly FingerDef[] = [
  {
    mcp: [-0.0285, 0.089, 0.0015],
    dir: [-0.07, 1, 0],
    lengths: [0.043, 0.026, 0.022],
    radii: [0.0093, 0.0086, 0.0078, 0.007],
    rest: [0.12, 0.2, 0.12],
  },
  {
    mcp: [-0.0085, 0.0935, 0.0025],
    dir: [0, 1, 0],
    lengths: [0.047, 0.029, 0.023],
    radii: [0.0095, 0.0088, 0.008, 0.0072],
    rest: [0.14, 0.22, 0.14],
  },
  {
    mcp: [0.0115, 0.0895, 0.0015],
    dir: [0.07, 1, 0],
    lengths: [0.044, 0.028, 0.022],
    radii: [0.0091, 0.0085, 0.0077, 0.0069],
    rest: [0.16, 0.25, 0.16],
  },
  {
    mcp: [0.0295, 0.0795, -0.0005],
    dir: [0.16, 1, 0],
    lengths: [0.035, 0.021, 0.019],
    radii: [0.0082, 0.0076, 0.0069, 0.0062],
    rest: [0.2, 0.3, 0.2],
  },
];

const THUMB_CMC: V3 = [-0.023, 0.021, -0.009];
const THUMB_LENGTHS = [0.045, 0.033, 0.027] as const;
const THUMB_RADII = [0.0132, 0.0121, 0.0111, 0.0097] as const;

/** A finger or thumb segment after solving, in weapon space. */
interface Segment {
  a: V3;
  b: V3;
  ra: number;
  rb: number;
  /** Unit dorsal direction for this segment (for pads and the palmar test). */
  dorsal: V3;
  /** 0 proximal, 1 middle, 2 distal. */
  index: number;
  thumb: boolean;
}

interface SolvedHand {
  frame: Frame;
  mirror: number;
  segments: Segment[];
  wrist: V3;
  forearm: V3;
}

function localToWorld(frame: Frame, mirror: number, p: V3): V3 {
  return toParent(frame, p[0] * mirror, p[1], p[2]);
}

function dirToWorld(frame: Frame, mirror: number, d: V3): V3 {
  return v3.normalize([
    frame.x[0] * d[0] * mirror + frame.y[0] * d[1] + frame.z[0] * d[2],
    frame.x[1] * d[0] * mirror + frame.y[1] * d[1] + frame.z[1] * d[2],
    frame.x[2] * d[0] * mirror + frame.y[2] * d[1] + frame.z[2] * d[2],
  ]);
}

/** Minimum clearance of a tapered segment against the contact field. */
function segmentClearance(
  contact: Field,
  a: V3,
  b: V3,
  ra: number,
  rb: number,
  from = 0.25,
): number {
  let worst = Infinity;
  for (let i = 0; i <= 6; i += 1) {
    const t = from + ((1 - from) * i) / 6;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t;
    const z = a[2] + (b[2] - a[2]) * t;
    const d = contact(x, y, z) - (ra + (rb - ra) * t);
    if (d < worst) worst = d;
  }
  return worst;
}

const CLEARANCE = 0.0004;
const STEP = 0.02;

/**
 * Close one chain joint by joint. Each joint turns about `axis` from its
 * rest angle until its own segment would enter the weapon, then locks and
 * hands over to the next. A segment that never meets anything stops at its
 * joint limit, which is what an unsupported fingertip does.
 */
function closeChain(
  contact: Field,
  base: V3,
  dir: V3,
  axis: V3,
  lengths: readonly number[],
  radii: readonly number[],
  rest: readonly number[],
  limits: readonly number[],
): number[] {
  const angles = rest.slice();
  for (let j = 0; j < lengths.length; j += 1) {
    const start = pointAlong(base, dir, axis, lengths, angles, j);
    let best = angles[j]!;
    for (let a = rest[j]!; a <= limits[j]!; a += STEP) {
      angles[j] = a;
      const d = v3.rotate(dir, axis, sumTo(angles, j));
      const end = v3.add(start, v3.scale(d, lengths[j]!));
      const clear = segmentClearance(
        contact,
        start,
        end,
        radii[j]!,
        radii[j + 1]!,
        j === 0 ? 0.35 : 0.1,
      );
      if (clear < CLEARANCE) break;
      best = a;
    }
    angles[j] = best;
  }
  return angles;
}

function sumTo(angles: readonly number[], j: number): number {
  let s = 0;
  for (let i = 0; i <= j; i += 1) s += angles[i]!;
  return s;
}

/** Joint `j`'s position in a planar chain. */
function pointAlong(
  base: V3,
  dir: V3,
  axis: V3,
  lengths: readonly number[],
  angles: readonly number[],
  j: number,
): V3 {
  let p = base;
  for (let i = 0; i < j; i += 1) {
    const d = v3.rotate(dir, axis, sumTo(angles, i));
    p = v3.add(p, v3.scale(d, lengths[i]!));
  }
  return p;
}

function chainSegments(
  base: V3,
  dir: V3,
  axis: V3,
  dorsal0: V3,
  lengths: readonly number[],
  radii: readonly number[],
  angles: readonly number[],
  thumb: boolean,
): Segment[] {
  const out: Segment[] = [];
  let p = base;
  for (let i = 0; i < lengths.length; i += 1) {
    const turn = sumTo(angles, i);
    const d = v3.rotate(dir, axis, turn);
    const q = v3.add(p, v3.scale(d, lengths[i]!));
    out.push({
      a: p,
      b: q,
      ra: radii[i]!,
      rb: radii[i + 1]!,
      dorsal: v3.normalize(v3.rotate(dorsal0, axis, turn)),
      index: i,
      thumb,
    });
    p = q;
  }
  return out;
}

/** Index finger reaching for a trigger: a small search over two joints. */
function reachTrigger(
  contact: Field,
  base: V3,
  dir: V3,
  axis: V3,
  f: FingerDef,
  target: V3,
  palmar: V3,
): number[] {
  let best = f.rest.slice();
  let bestScore = Infinity;
  for (let a1 = 0; a1 <= 1.2; a1 += 0.025) {
    for (let a2 = 0; a2 <= 1.5; a2 += 0.025) {
      const angles = [a1, a2, a2 * 0.45];
      const segs = chainSegments(
        base,
        dir,
        axis,
        palmar,
        f.lengths,
        f.radii,
        angles,
        false,
      );
      const tip = segs[2]!;
      // The pad, not the nail: a point just palmar of the distal segment's middle.
      const pad = v3.add(
        v3.lerp(tip.a, tip.b, 0.55),
        v3.scale(tip.dorsal, (tip.ra + tip.rb) * 0.5),
      );
      let score = v3.length(v3.sub(pad, target));
      for (const s of segs) {
        const clear = segmentClearance(
          contact,
          s.a,
          s.b,
          s.ra,
          s.rb,
          s.index === 0 ? 0.35 : 0,
        );
        if (clear < 0) score += -clear * 6 + 0.004;
      }
      if (score < bestScore) {
        bestScore = score;
        best = angles;
      }
    }
  }
  return best;
}

function solveHand(placement: HandPlacement, contact: Field, mirror: number): SolvedHand {
  // Right-handed frame: z dorsal (away from what the palm faces), x toward
  // the little finger on a right hand and the index on a mirrored left.
  const z = v3.normalize(v3.scale(placement.facing, -1));
  const side = v3.scale(placement.indexSide, mirror > 0 ? -1 : 1);
  const xRaw = v3.sub(side, v3.scale(z, v3.dot(side, z)));
  const x = v3.normalize(xRaw);
  const y = v3.cross(z, x);
  // The palm's contact surface is 1.6 cm palmar of the frame, halfway to the knuckles.
  const origin = v3.sub(v3.sub(placement.palm, v3.scale(y, 0.05)), v3.scale(z, -0.0165));
  const frame: Frame = { o: origin, x, y, z };

  const segments: Segment[] = [];
  const palmarWorld = v3.scale(z, -1);

  FINGERS.forEach((f, i) => {
    const base = localToWorld(frame, mirror, f.mcp);
    const dir = dirToWorld(frame, mirror, v3.normalize(f.dir));
    const axis = v3.normalize(v3.cross(dir, palmarWorld));
    let angles: number[];
    if (i === 0 && placement.trigger) {
      angles = reachTrigger(contact, base, dir, axis, f, placement.trigger, palmarWorld);
    } else {
      angles = closeChain(
        contact,
        base,
        dir,
        axis,
        f.lengths,
        f.radii,
        f.rest,
        [1.75, 1.9, 1.4],
      );
    }
    segments.push(
      ...chainSegments(base, dir, axis, z, f.lengths, f.radii, angles, false),
    );
  });

  // Thumb: metacarpal along the requested direction, then IP/MCP close onto
  // the weapon toward the index finger.
  const cmc = localToWorld(frame, mirror, THUMB_CMC);
  const tdir = v3.normalize(placement.thumb);
  const toward = v3.normalize(v3.add(v3.scale(palmarWorld, 0.7), v3.scale(y, 0.7)));
  const taxisRaw = v3.cross(tdir, toward);
  const taxis = v3.normalize(taxisRaw);
  const tdorsal = v3.normalize(v3.cross(taxis, tdir));
  const tangles = closeChain(
    contact,
    cmc,
    tdir,
    taxis,
    THUMB_LENGTHS,
    THUMB_RADII,
    [0, 0.08, 0.1],
    [0, 0.7, 0.9],
  );
  segments.push(
    ...chainSegments(
      cmc,
      tdir,
      taxis,
      tdorsal,
      THUMB_LENGTHS,
      THUMB_RADII,
      tangles,
      true,
    ),
  );

  const wrist = localToWorld(frame, mirror, [0.002, 0.004, -0.001]);
  return { frame, mirror, segments, wrist, forearm: v3.normalize(placement.forearm) };
}

/* ------------------------------------------------------------------ */
/* The glove as a field                                                */
/* ------------------------------------------------------------------ */

interface GloveFields {
  body: Field;
  armor: Field;
  strap: Field;
  shape: Field;
}

/** A flat strap round a rounded box: squared edges, which a round box has not. */
function webbing(f: Frame, hx: number, hy: number, hz: number, r: number): Field {
  const soft = 0.0006;
  const field: Field = (x, y, z) => {
    const p: V3 = [x - f.o[0], y - f.o[1], z - f.o[2]];
    const qx = Math.abs(v3.dot(p, f.x)) - hx + r;
    const qz = Math.abs(v3.dot(p, f.z)) - hz + r;
    const round = Math.hypot(Math.max(qx, 0), Math.max(qz, 0));
    const a = round + Math.min(Math.max(qx, qz), 0) - r + soft;
    const b = Math.abs(v3.dot(p, f.y)) - hy + soft;
    return (
      Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - soft
    );
  };
  field.bound = { c: f.o, r: Math.hypot(hx, hy, hz) };
  return field;
}

/** Cloth is never quite tight: under half a millimetre of slack, a few mm long. */
function looseness(x: number, y: number, z: number): number {
  return (
    0.00026 * Math.sin(x * 610 + 2.1 * Math.sin(y * 330)) * Math.sin(z * 540 + y * 260) +
    0.0002 * Math.sin(y * 830 + 1.7 * Math.sin(z * 410 + x * 290))
  );
}

function gloveFields(hand: SolvedHand, contact: Field): GloveFields {
  const { frame, mirror } = hand;
  const L = (p: V3) => localToWorld(frame, mirror, p);
  const sub = (lx: number, ly: number, lz: number): Frame => ({
    o: L([lx, ly, lz]),
    x: frame.x,
    y: frame.y,
    z: frame.z,
  });

  // Palm: a thin core with a metacarpal per finger over it, so the back of
  // the hand has tendons and a knuckle ridge instead of a flat lid.
  const palmCore = roundBox(sub(0.001, 0.05, -0.003), 0.031, 0.036, 0.0105, 0.0095);
  const metacarpals: Field[] = [];
  const carpal: V3[] = [
    [-0.013, 0.014, 0.001],
    [-0.004, 0.012, 0.002],
    [0.007, 0.014, 0.001],
    [0.017, 0.018, -0.001],
  ];
  FINGERS.forEach((f, i) => {
    metacarpals.push(roundCone(L(carpal[i]!), L(f.mcp), 0.0098, f.radii[0] * 1.02));
  });
  const thenar = ellipsoid(
    frameFrom(
      L([-0.019, 0.034, -0.011]),
      dirOf(frame, mirror, [-0.45, 1, -0.2]),
      frame.z,
    ),
    0.0145,
    0.026,
    0.0115,
  );
  const hypothenar = ellipsoid(sub(0.023, 0.04, -0.008), 0.0118, 0.029, 0.0105);
  const palmPad = roundCone(
    L([-0.027, 0.084, -0.006]),
    L([0.028, 0.076, -0.007]),
    0.0088,
    0.0082,
  );

  // Wrist and cuff follow the forearm, not the hand, so a bent wrist reads as
  // one: the glove cuff is where the hand's frame hands over to the arm's.
  const wrist = hand.wrist;
  const fa = hand.forearm;
  const cuffFrame = frameFrom(v3.add(wrist, v3.scale(fa, 0.024)), fa, frame.z);
  const heel = roundBox(
    frameFrom(v3.add(wrist, v3.scale(fa, 0.004)), fa, frame.z),
    0.027,
    0.014,
    0.0175,
    0.0155,
  );
  const cuff = roundBox(cuffFrame, 0.0298, 0.021, 0.0208, 0.0185);
  // The closure: webbing round the wrist, and its tab lapped over the back.
  const strapAt = v3.add(wrist, v3.scale(fa, 0.0145));
  const band = webbing(frameFrom(strapAt, fa, frame.z), 0.0312, 0.0092, 0.0222, 0.0195);
  const tabSide = v3.scale(frame.x, -0.007 * mirror);
  const tab = roundBox(
    frameFrom(v3.add(v3.add(strapAt, tabSide), v3.scale(frame.z, 0.0185)), fa, frame.z),
    0.0155,
    0.0074,
    0.0052,
    0.0012,
  );
  const strap = union([band, tab]);

  const fingerFields: Field[] = [];
  const padFields: Field[] = [];
  for (const s of hand.segments) {
    fingerFields.push(roundCone(s.a, s.b, s.ra, s.rb));
    if (!s.thumb && s.index === 0) {
      // Rubber armour on the back of each proximal phalanx.
      const mid = v3.lerp(s.a, s.b, 0.55);
      const along = v3.normalize(v3.sub(s.b, s.a));
      const padFrame = frameFrom(
        v3.add(mid, v3.scale(s.dorsal, s.ra * 0.8)),
        along,
        s.dorsal,
      );
      padFields.push(roundBox(padFrame, s.ra * 0.66, 0.0095, 0.0021, 0.0019));
    }
  }
  // Knuckle guard: one moulded bar over the MCP row with a boss per knuckle.
  const knuckles: Field[] = FINGERS.map((f) => {
    const c = L([f.mcp[0], f.mcp[1] - 0.002, f.mcp[2] + f.radii[0] * 0.9]);
    return ellipsoid(
      { o: c, x: frame.x, y: frame.y, z: frame.z },
      f.radii[0] * 0.78,
      0.0085,
      0.0034,
    );
  });
  const bar = roundBox(sub(0.001, 0.077, 0.0108), 0.029, 0.0058, 0.0019, 0.0017);
  const armor = union([...knuckles, bar, ...padFields]);

  const palm = blend(
    [palmCore, ...metacarpals, thenar, hypothenar, palmPad, heel],
    0.011,
  );
  const fingers = union(fingerFields);
  const body: Field = (x, y, zz) =>
    smin(palm(x, y, zz), fingers(x, y, zz), 0.0065) - looseness(x, y, zz);
  const withArmor: Field = (x, y, zz) => smin(body(x, y, zz), armor(x, y, zz), 0.0032);
  const withCuff: Field = (x, y, zz) =>
    Math.min(smin(withArmor(x, y, zz), cuff(x, y, zz), 0.006), strap(x, y, zz));
  // Carve the weapon out, with a hair of clearance, so a palm pressed against
  // polymer flattens against it instead of passing through.
  const shape: Field = (x, y, zz) =>
    smax(withCuff(x, y, zz), -(contact(x, y, zz) - 0.0003), 0.0015);
  return { body, armor, strap, shape };
}

function dirOf(frame: Frame, mirror: number, d: V3): V3 {
  return dirToWorld(frame, mirror, v3.normalize(d));
}

/* ------------------------------------------------------------------ */
/* Meshing and baking                                                  */
/* ------------------------------------------------------------------ */

interface BakedMesh {
  geometry: THREE.BufferGeometry;
  triangles: number;
  shape: Field;
}

function boundsOf(hand: SolvedHand): { min: V3; max: V3 } {
  const min: V3 = [Infinity, Infinity, Infinity];
  const max: V3 = [-Infinity, -Infinity, -Infinity];
  const grow = (p: V3, r: number) => {
    for (let i = 0; i < 3; i += 1) {
      min[i] = Math.min(min[i]!, p[i]! - r);
      max[i] = Math.max(max[i]!, p[i]! + r);
    }
  };
  for (const s of hand.segments) {
    grow(s.a, s.ra + 0.006);
    grow(s.b, s.rb + 0.006);
  }
  grow(hand.frame.o, 0.05);
  grow(localToWorld(hand.frame, hand.mirror, [0, 0.09, 0]), 0.05);
  grow(v3.add(hand.wrist, v3.scale(hand.forearm, 0.05)), 0.04);
  return { min, max };
}

/** Where a point is on the nearest finger. */
interface OnFinger {
  seg: Segment;
  /** Distance off the segment's surface, and along it from its near joint. */
  d: number;
  t: number;
  /** Unit direction from the segment's axis out to the point. */
  out: V3;
}

function nearestSegment(segments: readonly Segment[], p: V3): OnFinger {
  let best: OnFinger | null = null;
  for (const s of segments) {
    const ab = v3.sub(s.b, s.a);
    const l = v3.length(ab);
    const t = v3.dot(v3.sub(p, s.a), ab) / (l * l);
    const k = Math.max(0, Math.min(1, t));
    const off = v3.sub(p, v3.add(s.a, v3.scale(ab, k)));
    const d = v3.length(off) - (s.ra + (s.rb - s.ra) * k);
    if (!best || d < best.d) best = { seg: s, d, t: t * l, out: v3.normalize(off) };
  }
  return best!;
}

/** Distance from a point to a polyline on the back of the hand, and along it. */
function seamAt(line: readonly (readonly [number, number])[], x: number, y: number) {
  let d = Infinity;
  let along = 0;
  let run = 0;
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [ax, ay] = line[i]!;
    const [bx, by] = line[i + 1]!;
    const l = Math.hypot(bx - ax, by - ay);
    const t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (l * l);
    const k = Math.max(0, Math.min(1, t));
    const e = Math.hypot(x - ax - (bx - ax) * k, y - ay - (by - ay) * k);
    if (e < d) {
      d = e;
      along = run + t * l;
    }
    run += l;
  }
  return { d, along };
}

/** Panel seams over the back, in the hand's own x and y. */
const BACK_SEAMS = [
  [
    [-0.012, -0.004],
    [-0.0135, 0.02],
    [-0.0175, 0.045],
    [-0.0185, 0.07],
  ],
  [
    [0.0145, -0.004],
    [0.0165, 0.02],
    [0.0195, 0.045],
    [0.0205, 0.068],
  ],
] as const;

/**
 * Mesh a hand and say what each point of it is made of.
 *
 * The lattice is 2 mm, and a seam is a quarter of that. So nothing here is
 * painted on the vertices: they carry *distances* to the edges between
 * materials, to the nearest seam and to the nearest joint. Those are smooth,
 * interpolate well, and let the shader draw an edge as sharp as the screen.
 *
 *   panel  how far inside the suede, off a seam, off the armour, off the strap
 *   sew    along that seam; from the nearest joint, and how much it creases
 */
function bakeHand(hand: SolvedHand, contact: Field, cell: number): BakedMesh {
  const fields = gloveFields(hand, contact);
  const mesh = surfaceNets(fields.shape, boundsOf(hand), cell);
  const count = mesh.positions.length / 3;
  const surface = new Float32Array(count);
  const panel = new Float32Array(count * 4);
  const sew = new Float32Array(count * 3);
  const occluder: Field = (x, y, z) => Math.min(fields.shape(x, y, z), contact(x, y, z));
  const { frame, mirror } = hand;

  for (let v = 0; v < count; v += 1) {
    const p: V3 = [
      mesh.positions[v * 3]!,
      mesh.positions[v * 3 + 1]!,
      mesh.positions[v * 3 + 2]!,
    ];
    const n: V3 = [
      mesh.normals[v * 3]!,
      mesh.normals[v * 3 + 1]!,
      mesh.normals[v * 3 + 2]!,
    ];
    const local = v3.sub(p, frame.o);
    const lx = v3.dot(local, frame.x) * mirror;
    const ly = v3.dot(local, frame.y);
    const near = nearestSegment(hand.segments, p);
    const { seg } = near;
    const finger = 1 - smoothstep(0.0008, 0.006, near.d);
    const radius = (seg.ra + seg.rb) / 2;

    // Suede wraps from the palm round the side of the hand and of each
    // finger. The seam is where it stops, as a distance over the surface.
    const palmSide = (-v3.dot(n, frame.z) - 0.28) * 0.012;
    const fingerSide = (-v3.dot(near.out, seg.dorsal) - 0.22) * radius;
    let suede = palmSide + (fingerSide - palmSide) * finger;
    let along = ly + (near.t - ly) * finger;
    if (seg.index === 2 && finger > 0.5) {
      // A cap over the fingertip, sewn on across the nail.
      const cap = near.t - (seg.thumb ? 0.011 : 0.0085);
      if (cap > suede) {
        suede = cap;
        along =
          Math.atan2(v3.dot(near.out, v3.cross(seg.dorsal, axisOf(seg))), 1) * radius;
      }
    }
    let seam = Math.abs(suede);
    // Panel seams over the back, where the back is.
    const back = smoothstep(0.25, 0.6, v3.dot(n, frame.z)) * (1 - finger);
    for (const line of BACK_SEAMS) {
      const s = seamAt(line, lx, ly);
      const d = s.d + (1 - back) * 0.01;
      if (d < seam) {
        seam = d;
        along = s.along;
      }
    }

    // Creases: cloth gathers across every joint, and at the wrist.
    const length = v3.length(v3.sub(seg.b, seg.a));
    const toNear = seg.index === 0 ? Infinity : near.t;
    const toFar = seg.index === 2 ? -Infinity : near.t - length;
    const joint = Math.abs(toNear) < Math.abs(toFar) ? toNear : toFar;
    const wrist = -v3.dot(v3.sub(p, hand.wrist), hand.forearm) - 0.002;
    const atJoint = finger * Math.exp(-((joint / 0.0075) ** 2));
    const atWrist = (1 - finger) * 0.7 * Math.exp(-((wrist / 0.008) ** 2));

    panel[v * 4] = suede;
    panel[v * 4 + 1] = seam;
    panel[v * 4 + 2] = fields.armor(p[0], p[1], p[2]);
    const strap = fields.strap(p[0], p[1], p[2]);
    panel[v * 4 + 3] = strap;
    if (strap < 0.0025) {
      // Round the wrist, for the thread along the strap's edges.
      along = Math.atan2(v3.dot(local, frame.z), lx) * 0.027;
    }
    sew[v * 3] = along;
    sew[v * 3 + 1] = Number.isFinite(joint) && atJoint > atWrist ? joint : wrist;
    sew[v * 3 + 2] = Math.max(atJoint, atWrist);

    const ao = fieldOcclusion(occluder, p[0], p[1], p[2], n[0], n[1], n[2], 0.0028);
    const touch = Math.max(0, Math.min(1, contact(p[0], p[1], p[2]) / 0.006));
    surface[v] = Math.min(ao, 0.45 + 0.55 * touch);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute("armAo", new THREE.BufferAttribute(surface, 1));
  geometry.setAttribute("panel", new THREE.BufferAttribute(panel, 4));
  geometry.setAttribute("sew", new THREE.BufferAttribute(sew, 3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return { geometry, triangles: mesh.indices.length / 3, shape: fields.shape };
}

function axisOf(s: Segment): V3 {
  return v3.normalize(v3.sub(s.b, s.a));
}

/* ------------------------------------------------------------------ */
/* Sleeves                                                             */
/* ------------------------------------------------------------------ */

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Simulated sleeves, by seed and by which way the arm hangs. */
const cloths = new Map<string, SleeveCloth>();

function clothFor(seed: number, down: SleeveDown): SleeveCloth {
  const key = `${seed}:${down.join()}`;
  let cloth = cloths.get(key);
  if (!cloth) {
    cloth = simulateSleeve(seed, down);
    cloths.set(key, cloth);
  }
  return cloth;
}

/**
 * A combat-shirt sleeve: `cloth.ts` finds the folds, this places the tube on
 * the forearm, gives its mouth a thickness and measures how deep each point
 * lies among its neighbours.
 */
function bakeSleeve(hand: SolvedHand, seed: number): BakedMesh {
  const fa = hand.forearm;
  const side = v3.normalize(v3.sub(hand.frame.x, v3.scale(fa, v3.dot(hand.frame.x, fa))));
  const up = v3.cross(fa, side);
  const start = v3.add(hand.wrist, v3.scale(fa, 0.026));
  // Weapon space hangs along -y. To the nearest quarter turn is close enough,
  // and keeps the simulations to a few for the whole arsenal.
  const down: SleeveDown =
    Math.abs(side[1]) > Math.abs(up[1])
      ? [side[1] > 0 ? -1 : 1, 0]
      : [0, up[1] > 0 ? -1 : 1];
  const { around, rows, points, length } = clothFor(seed, down);

  // Three rows turned in at the mouth: a hem has an inside, and without one
  // the sleeve ends like paper.
  const LIP = [
    { z: 0.007, r: 0.932 },
    { z: 0.0014, r: 0.94 },
    { z: -0.0006, r: 0.968 },
  ] as const;
  const total = rows + LIP.length;
  const grid = new Float32Array(total * around * 3);
  for (let i = 0; i < total; i += 1) {
    const lip = LIP[i];
    const row = Math.max(0, i - LIP.length) * around;
    for (let j = 0; j < around; j += 1) {
      const from = (row + j) * 3;
      const x = points[from]! * (lip ? lip.r : 1);
      const y = points[from + 1]! * (lip ? lip.r : 1);
      const z = lip ? lip.z : points[from + 2]!;
      const at = (i * around + j) * 3;
      for (let k = 0; k < 3; k += 1) {
        grid[at + k] = start[k]! + side[k]! * x + up[k]! * y + fa[k]! * z;
      }
    }
  }
  const point = (i: number, j: number): V3 => {
    const at =
      (Math.max(0, Math.min(total - 1, i)) * around + ((j + around) % around)) * 3;
    return [grid[at]!, grid[at + 1]!, grid[at + 2]!];
  };

  const wide = around + 1;
  const position = new Float32Array(total * wide * 3);
  const normal = new Float32Array(total * wide * 3);
  const uv = new Float32Array(total * wide * 2);
  const surface = new Float32Array(total * wide);
  const crest = new Float32Array(total * wide);
  for (let i = 0; i < total; i += 1) {
    for (let j = 0; j <= around; j += 1) {
      const v = i * wide + j;
      const p = point(i, j);
      const n = v3.normalize(
        v3.cross(
          v3.sub(point(i, j + 1), point(i, j - 1)),
          v3.sub(point(i + 1, j), point(i - 1, j)),
        ),
      );
      // How far the cloth nearby stands above this point, at two sizes.
      let depth = 0;
      for (const reach of [2, 5]) {
        let sum = 0;
        for (const [di, dj] of RING) {
          sum += v3.dot(v3.sub(point(i + di * reach, j + dj * reach), p), n);
        }
        depth += sum / RING.length / reach;
      }
      position.set(p, v * 3);
      normal.set(n, v * 3);
      uv[v * 2] = j / around;
      uv[v * 2 + 1] = i < LIP.length ? -0.001 : length[i - LIP.length]!;
      const inside = i < 2 ? 0.35 : 1;
      surface[v] = inside * (1 - 0.72 * smoothstep(-0.00005, 0.0011, depth));
      crest[v] = smoothstep(0.0001, 0.0011, -depth);
    }
  }
  const indices: number[] = [];
  for (let i = 0; i + 1 < total; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * wide + j;
      const b = a + wide;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("armAo", new THREE.BufferAttribute(surface, 1));
  geometry.setAttribute("crest", new THREE.BufferAttribute(crest, 1));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return { geometry, triangles: indices.length / 3, shape: () => Infinity };
}

const RING = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

const NOISE_GLSL = /* glsl */ `
  float vmHash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float vmNoise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(vmHash(i + vec3(0, 0, 0)), vmHash(i + vec3(1, 0, 0)), f.x),
                   mix(vmHash(i + vec3(0, 1, 0)), vmHash(i + vec3(1, 1, 0)), f.x), f.y),
               mix(mix(vmHash(i + vec3(0, 0, 1)), vmHash(i + vec3(1, 0, 1)), f.x),
                   mix(vmHash(i + vec3(0, 1, 1)), vmHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  float vmFbm(vec3 p) {
    float a = 0.5;
    float s = 0.0;
    for (int i = 0; i < 4; i++) {
      s += a * vmNoise(p);
      p = p * 2.03 + vec3(1.7, 9.2, 3.1);
      a *= 0.5;
    }
    return s;
  }
  // dh is the height one pixel right and one pixel up, less the height here.
  // Asked of the height function itself: dFdx() of a height is one value for
  // each block of four pixels, and a fine weave came out as a mosaic.
  vec3 vmPerturb(vec3 surfPos, vec3 surfNorm, vec2 dh, float faceDir) {
    vec3 sx = dFdx(surfPos);
    vec3 sy = dFdy(surfPos);
    vec3 r1 = cross(sy, surfNorm);
    vec3 r2 = cross(surfNorm, sx);
    float det = dot(sx, r1) * faceDir;
    vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
    return normalize(abs(det) * surfNorm - grad);
  }
`;

type Finish = "glove" | "sleeve";

const glslColor = (c: V3): string => `vec3(${c.map((v) => v.toFixed(4)).join(", ")})`;

/**
 * What each finish is, as three functions the patch calls:
 * `vmHeight` its relief in metres, `vmColor` its linear albedo, `vmRough` its
 * roughness. `fade` takes each detail out by the size of a pixel on it, so
 * nothing finer than the screen can alias.
 */
const SLEEVE_GLSL = /* glsl */ `
  varying float vCrest;

  // The cloth laid flat again, wrapped on a cylinder so that no pattern has an
  // edge: the print and the weave follow every fold because this does.
  vec3 vmCloth(vec2 uv) {
    float a = uv.x * 6.2831853;
    return vec3(cos(a) * 0.041, sin(a) * 0.041, uv.y);
  }

  // Off the lengthwise seam, and along it.
  vec2 vmSeam(vec2 uv) {
    float u = fract(uv.x - 0.13 + 0.5) - 0.5;
    return vec2(u * 0.26, uv.y);
  }

  float vmStitch(float off, float along, float pitch) {
    float t = abs(fract(along / pitch) - 0.5) * pitch;
    vec2 q = vec2(off / 0.00042, t / (pitch * 0.36));
    return exp(-dot(q, q) * dot(q, q));
  }

  float vmHeight(vec3 p, vec2 uv, float foot) {
    vec3 c = vmCloth(uv);
    vec4 fade = 1.0 - smoothstep(vec4(0.22), vec4(0.6), foot * vec4(1900.0, 750.0, 420.0, 330.0));
    // Ripstop: a doubled yarn every 5 mm each way, standing off the weave.
    vec2 cell = abs(fract(vec2(uv.x * 52.0, uv.y * 200.0)) - 0.5);
    float grid = max(smoothstep(0.42, 0.49, cell.x), smoothstep(0.42, 0.49, cell.y));
    float weave = vmNoise(vec3(uv.x * 480.0, uv.y * 1900.0, 1.0)) - 0.5;
    float h = grid * 0.00005 * fade.z + weave * 0.00007 * fade.x;
    // Crumpling too small for the simulation, sharp-crested like the rest.
    float a = vmNoise(c * vec3(150.0, 150.0, 105.0));
    float b = vmNoise(c.yzx * vec3(230.0, 330.0, 230.0) + 7.0);
    h -= abs(a - 0.5) * 0.0010 + abs(b - 0.5) * 0.00042 * fade.w;
    // The felled seam: a step, a puckered edge and two rows of thread.
    vec2 s = vmSeam(uv);
    float pucker = vmNoise(vec3(uv.y * 190.0, 3.0, uv.x * 9.0)) - 0.5;
    float welt = smoothstep(0.0058, 0.0050, abs(s.x));
    h += welt * (0.00045 + pucker * 0.0004);
    float thread = max(vmStitch(abs(s.x) - 0.0034, s.y, 0.0031),
      vmStitch(uv.y - ${(HEM - 0.002).toFixed(4)}, uv.x * 0.216, 0.216 / 70.0));
    h += thread * 0.00022 * fade.y;
    h -= smoothstep(0.0011, 0.0, abs(uv.y - ${(HEM - 0.002).toFixed(4)})) * 0.00025;
    return h;
  }

  vec3 vmColor(vec3 p, vec2 uv, float foot) {
    vec3 c = vmCloth(uv);
    // Printed shapes lie across the arm, the way the garment is cut, and are
    // torn at the edge by a finer noise.
    vec3 q = c * vec3(17.0, 17.0, 31.0);
    float torn = vmNoise(q * 5.3) * 0.075 + vmNoise(q * 12.0) * 0.035;
    float ground = vmNoise(q * 0.55 + 3.0);
    float n1 = vmFbm(q * 0.95) + torn;
    float n2 = vmFbm(q * 1.25 + vec3(4.1, 2.3, 7.7)) + torn;
    float n3 = vmFbm(q * vec3(2.1, 2.1, 2.7) + vec3(9.4, 1.1, 5.3)) + torn;
    float n4 = vmFbm(q * vec3(2.9, 2.9, 3.6) + vec3(1.4, 6.1, 2.3)) + torn;
    float w1 = max(fwidth(n1), 0.004);
    float w2 = max(fwidth(n2), 0.004);
    float w3 = max(fwidth(n3), 0.004);
    float w4 = max(fwidth(n4), 0.004);
    // The ground fades from tan to a green brown, and so does the green.
    vec3 col = mix(vec3(0.60, 0.53, 0.42), vec3(0.50, 0.46, 0.35), smoothstep(0.3, 0.7, ground));
    vec3 green = mix(vec3(0.40, 0.405, 0.305), vec3(0.49, 0.475, 0.365), smoothstep(0.55, 0.72, n1));
    col = mix(col, vec3(0.65, 0.59, 0.48), smoothstep(-w2, w2, n2 - 0.600));
    col = mix(col, green, smoothstep(-w1, w1, n1 - 0.560));
    col = mix(col, vec3(0.42, 0.345, 0.265), smoothstep(-w3, w3, n3 - 0.645));
    col = mix(col, vec3(0.30, 0.25, 0.20), smoothstep(-w4, w4, n4 - 0.690));
    col = mix(col, vec3(0.69, 0.635, 0.53), smoothstep(-w4, w4, 0.30 + torn - n4 + torn));
    // Yarns take the dye unevenly; washing takes it off the crests first.
    float yarn = vmNoise(vec3(uv.x * 420.0, uv.y * 1700.0, 5.0)) - 0.5;
    col *= 1.0 + yarn * 0.24 * (1.0 - smoothstep(0.25, 0.8, foot * 1700.0));
    col = mix(col, vec3(0.66, 0.60, 0.50), vCrest * 0.20);
    // Sun-bleached: the low key is warm enough to turn clean tan yellow.
    col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, 0.76);
    // Dust in the weave, and grime where a cuff meets the world.
    col *= 0.93 + 0.17 * vmFbm(c * 46.0);
    col = mix(col, col * vec3(0.72, 0.68, 0.62), smoothstep(0.012, 0.0, uv.y) * 0.6);
    vec2 s = vmSeam(uv);
    float edge = smoothstep(0.0011, 0.0, abs(abs(s.x) - 0.0054));
    col *= 1.0 - 0.30 * edge;
    float near = 1.0 - smoothstep(0.22, 0.6, foot * 750.0);
    float thread = max(vmStitch(abs(s.x) - 0.0034, s.y, 0.0031),
      vmStitch(uv.y - ${(HEM - 0.002).toFixed(4)}, uv.x * 0.216, 0.216 / 70.0));
    col = mix(col, vec3(0.60, 0.54, 0.43), thread * 0.75 * near);
    return pow(max(col, 0.0), vec3(2.2));
  }

  float vmRough(vec3 p, vec2 uv) { return 0.93; }
  float vmFuzz() { return 0.55; }
`;

const GLOVE_GLSL = /* glsl */ `
  varying vec4 vPanel;
  varying vec3 vSew;

  float vmIn(float d, float foot) {
    return smoothstep(-foot * 0.7 - 0.00008, foot * 0.7 + 0.00008, d);
  }

  // x suede, y armour, z strap.
  vec3 vmParts(float foot) {
    return vec3(vmIn(vPanel.x, foot), vmIn(0.0009 - vPanel.z, foot), vmIn(0.0004 - vPanel.w, foot));
  }

  // One row of thread each side of the seam.
  float vmThread(float seam, float along) {
    float pitch = 0.0027;
    float t = abs(fract(along / pitch) - 0.5) * pitch;
    vec2 q = vec2((seam - 0.0017) / 0.00036, t / 0.00098);
    return exp(-dot(q, q) * dot(q, q));
  }

  // The same thread along both edges of the wrist strap, 18 mm wide.
  float vmBinding(vec3 sew) {
    return vmThread(0.0017 + abs(abs(sew.y + 0.0165) - 0.0069), sew.x);
  }

  float vmCrease(vec3 p, vec3 sew) {
    float bend = (vmNoise(p * 210.0) - 0.5) * 2.6;
    float wave = abs(sin(sew.y * 980.0 + bend));
    return sew.z * (1.0 - wave) * (0.45 + 0.85 * vmNoise(p * 150.0 + 4.0));
  }

  // The varyings come in as arguments: relief is asked for at the pixels
  // next door, where they have other values.
  float vmGlove(vec3 p, vec4 panel, vec3 sew, float foot) {
    vec3 parts = vmParts(foot);
    float soft = (1.0 - parts.y) * (1.0 - parts.z);
    vec3 fade = 1.0 - smoothstep(vec3(0.22), vec3(0.6), foot * vec3(1500.0, 620.0, 800.0));
    float knit = (vmNoise(p * 1500.0) - 0.5) * 0.00012 * fade.x;
    float hide = (vmNoise(p * 620.0) - 0.5) * 0.00016 * fade.y;
    float h = mix(knit, hide, parts.x) * soft;
    float slack = vmNoise(p * vec3(170.0)) - 0.5;
    h -= abs(slack) * 0.0009 * soft;
    h -= vmCrease(p, sew) * 0.00075 * soft;
    // A seam pulls in and the cloth either side of it rolls up.
    float seam = panel.y;
    float pull = 0.75 + 0.5 * vmNoise(vec3(sew.x * 370.0, seam * 200.0, 2.0));
    h -= exp(-seam * seam / 0.00000036) * 0.0007 * soft;
    h += exp(-(seam - 0.0012) * (seam - 0.0012) / 0.0000009) * 0.00026 * pull * soft;
    h += vmThread(seam, sew.x) * 0.0002 * soft * fade.z;
    // Moulded rubber stands proud, with a flat top and a cut edge.
    h += parts.y * 0.0004 + smoothstep(0.0, 0.0016, 0.0009 - panel.z) * 0.0005;
    // Webbing is ribbed across its width.
    h += parts.z * sin(sew.x * 4200.0) * 0.00005 * fade.x;
    h += parts.z * vmBinding(sew) * 0.0002 * fade.z;
    h -= parts.z * abs(slack) * 0.0008;
    return h;
  }

  vec3 vmColor(vec3 p, vec2 uv, float foot) {
    vec3 parts = vmParts(foot);
    float mottle = vmFbm(p * 70.0);
    float fine = vmNoise(p * 1300.0) - 0.5;
    float seen = 1.0 - smoothstep(0.25, 0.8, foot * 1300.0);
    vec3 knit = ${glslColor(GLOVE)} * (0.82 + 0.36 * mottle) * (1.0 + fine * 0.34 * seen);
    // Suede darkens where it is handled and shines where it is rubbed.
    vec3 hide = ${glslColor(LEATHER)} * (0.66 + 0.68 * mottle) * (1.0 + fine * 0.16 * seen);
    vec3 col = mix(knit, hide, parts.x);
    float soft = (1.0 - parts.y) * (1.0 - parts.z);
    float seam = vPanel.y;
    col *= 1.0 - 0.62 * exp(-seam * seam / 0.0000005) * soft;
    col *= 1.0 - 0.5 * min(1.0, vmCrease(p, vSew)) * soft;
    float near = 1.0 - smoothstep(0.22, 0.6, foot * 800.0);
    col = mix(col, vec3(0.30, 0.245, 0.165), vmThread(seam, vSew.x) * 0.7 * near * soft);
    // Desert dust: everywhere a little, more on what faces out of a crease.
    float dust = smoothstep(0.42, 0.75, vmFbm(p * 38.0 + 5.0));
    col = mix(col, vec3(0.34, 0.27, 0.19), dust * 0.22 * soft);
    vec3 rubber = ${glslColor(ARMOR)} * (0.8 + 0.4 * mottle);
    float rubbed = smoothstep(0.0011, 0.0003, abs(0.0008 - vPanel.z));
    rubber = mix(rubber, vec3(0.16, 0.135, 0.105), 0.06 + 0.2 * dust + rubbed * 0.2);
    col = mix(col, rubber, parts.y);
    vec3 web = ${glslColor(STRAP)} * (0.78 + 0.4 * mottle) * (1.0 + fine * 0.4 * seen);
    web = mix(web, vec3(0.27, 0.22, 0.15), vmBinding(vSew) * 0.7 * near + dust * 0.2);
    col = mix(col, web, parts.z);
    // Dirt gathers along the edge of anything that stands proud.
    col *= 1.0 - 0.45 * smoothstep(0.0013, 0.0003, abs(vPanel.w - 0.0007)) * (1.0 - parts.z);
    col *= 1.0 - 0.4 * smoothstep(0.0013, 0.0003, abs(vPanel.z - 0.0013)) * (1.0 - parts.y);
    return max(col, 0.0);
  }

  float vmRough(vec3 p, vec2 uv) {
    vec3 parts = vmParts(0.0002);
    float rubbed = vmFbm(p * 70.0);
    float r = mix(0.94, 0.70 + 0.22 * rubbed, parts.x);
    r = mix(r, 0.46 + 0.22 * rubbed, parts.y);
    return mix(r, 0.86, parts.z);
  }
  float vmFuzz() {
    vec3 parts = vmParts(0.0002);
    return mix(0.6, 0.35, parts.x) * (1.0 - parts.y);
  }
`;

/**
 * Standard material, patched. The bake says where everything is; the finish's
 * GLSL above says what it looks like up close.
 *
 * Exported for `src/gfx/shaderPatches.test.ts`, which runs the patch against
 * the installed three.
 */
export function armMaterial(finish: Finish): THREE.MeshStandardMaterial {
  const glove = finish === "glove";
  const material = new THREE.MeshStandardMaterial({
    name: glove ? "arm-glove" : "arm-sleeve",
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    envMapIntensity: glove ? 0.55 : 0.45,
  });
  const extra = glove
    ? {
        declare:
          "attribute vec4 panel; attribute vec3 sew; varying vec4 vPanel; varying vec3 vSew;",
        copy: "vPanel = panel; vSew = sew;",
      }
    : {
        declare: "attribute float crest; varying float vCrest;",
        copy: "vCrest = crest;",
      };
  // Relief at this pixel and at the ones to the right and above.
  const relief = glove
    ? `float vmH = vmGlove(vObj, vPanel, vSew, vmFoot);
       vec2 vmDh = vec2(
         vmGlove(vObj + vmPx, vPanel + dFdx(vPanel), vSew + dFdx(vSew), vmFoot),
         vmGlove(vObj + vmPy, vPanel + dFdy(vPanel), vSew + dFdy(vSew), vmFoot)) - vmH;`
    : `float vmH = vmHeight(vObj, vUv, vmFoot);
       vec2 vmDh = vec2(
         vmHeight(vObj + vmPx, vUv + dFdx(vUv), vmFoot),
         vmHeight(vObj + vmPy, vUv + dFdy(vUv), vmFoot)) - vmH;`;
  const uv = glove ? "vec2(0.0)" : "vUv";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = patchShader("first-person arms (vertex)", shader.vertexShader, [
      [
        "#include <common>",
        `#include <common>
         attribute float armAo;
         varying float vArmAo;
         varying vec3 vObj;
         ${extra.declare}`,
      ],
      [
        "#include <begin_vertex>",
        `#include <begin_vertex>
         vArmAo = armAo;
         vObj = position;
         ${extra.copy}`,
      ],
    ]);
    shader.fragmentShader = patchShader(
      "first-person arms (fragment)",
      shader.fragmentShader,
      [
        [
          "#include <common>",
          `#include <common>
         varying float vArmAo;
         varying vec3 vObj;
         ${NOISE_GLSL}
         ${glove ? GLOVE_GLSL : SLEEVE_GLSL}`,
        ],
        [
          "#include <color_fragment>",
          `#include <color_fragment>
         vec3 vmPx = dFdx(vObj);
         vec3 vmPy = dFdy(vObj);
         float vmFoot = max(length(vmPx), length(vmPy));
         diffuseColor.rgb *= vmColor(vObj, ${uv}, vmFoot);`,
        ],
        [
          "#include <roughnessmap_fragment>",
          `float roughnessFactor = roughness * vmRough(vObj, ${uv});`,
        ],
        [
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
         {
           ${relief}
           normal = vmPerturb(-vViewPosition, normal, vmDh, faceDirection);
         }`,
        ],
        [
          "#include <aomap_fragment>",
          `#include <aomap_fragment>
         reflectedLight.indirectDiffuse *= vArmAo;
         reflectedLight.indirectSpecular *= vArmAo;
         reflectedLight.directDiffuse *= mix(1.0, vArmAo, 0.45);
         reflectedLight.directSpecular *= vArmAo;
         // Loose fibre ends catch the light at the edge of the shape, which a
         // bare diffuse surface lets go dark.
         float vmRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
         reflectedLight.directDiffuse *= 1.0 + vmFuzz() * vmRim;
         reflectedLight.indirectDiffuse *= 1.0 + vmFuzz() * vmRim;`,
        ],
      ],
    );
  };
  // The sleeve samples `vUv`; make sure the UV chunk is compiled in.
  if (!glove) material.defines = { ...(material.defines ?? {}), USE_UV: "" };
  material.customProgramCacheKey = () => `vm-arm-${finish}-v8`;
  return material;
}

/* ------------------------------------------------------------------ */
/* Assembly and cache                                                  */
/* ------------------------------------------------------------------ */

interface BakedArm {
  glove: THREE.BufferGeometry;
  sleeve: THREE.BufferGeometry;
  triangles: number;
  /** The glove as a field, for a support hand that closes over this one. */
  shape: Field;
  key: string;
}

/**
 * Baked arms keyed by what each hand actually touches. Every rifle shares one
 * pistol grip, so the firing hand is meshed once for the whole arsenal; only
 * the support hand changes with handguard length and diameter.
 */
const cache = new Map<string, BakedArm>();

// Fine enough to resolve the crease between two fingers.
const CELL = 0.002;

/** Contact solids near enough to a hand to touch or shadow it. */
function nearby(solids: readonly ContactSolid[], at: V3): ContactSolid[] {
  return solids.filter((s) => {
    const extent =
      s.kind === "tube" ? Math.hypot(s.radius, s.halfLength) : v3.length(s.half);
    return v3.length(v3.sub(s.center, at)) - extent < 0.16;
  });
}

function bakeArm(
  placement: HandPlacement,
  solids: readonly ContactSolid[],
  mirror: number,
  seed: number,
  under: BakedArm | null,
): BakedArm {
  const local = nearby(solids, placement.palm);
  const key = JSON.stringify([placement, local, mirror, seed, under?.key ?? null]);
  const hit = cache.get(key);
  if (hit) return hit;
  const weapon = union(local.map(solidField));
  const contact: Field = under
    ? (x, y, z) => Math.min(weapon(x, y, z), under.shape(x, y, z))
    : weapon;
  const hand = solveHand(placement, contact, mirror);
  const glove = bakeHand(hand, contact, CELL);
  const sleeve = bakeSleeve(hand, seed);
  const baked: BakedArm = {
    glove: glove.geometry,
    sleeve: sleeve.geometry,
    triangles: glove.triangles + sleeve.triangles,
    shape: glove.shape,
    key,
  };
  cache.set(key, baked);
  return baked;
}

function bakeSpec(spec: GraspSpec): { right: BakedArm; left: BakedArm | null } {
  const right = bakeArm(spec.right, spec.contact, 1, 11, null);
  const left = spec.left
    ? bakeArm(spec.left, spec.contact, -1, 29, spec.left.cup ? right : null)
    : null;
  return { right, left };
}

let gloveMaterial: THREE.MeshStandardMaterial | null = null;
let sleeveMaterial: THREE.MeshStandardMaterial | null = null;
let materialUsers = 0;

function retainMaterials(): {
  glove: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshStandardMaterial;
} {
  if (!gloveMaterial) gloveMaterial = armMaterial("glove");
  if (!sleeveMaterial) sleeveMaterial = armMaterial("sleeve");
  materialUsers += 1;
  return { glove: gloveMaterial, sleeve: sleeveMaterial };
}

function releaseMaterials(): void {
  materialUsers = Math.max(0, materialUsers - 1);
  if (materialUsers > 0) return;
  gloveMaterial?.dispose();
  sleeveMaterial?.dispose();
  gloveMaterial = null;
  sleeveMaterial = null;
}

function armGroup(
  baked: BakedArm,
  materials: { glove: THREE.MeshStandardMaterial; sleeve: THREE.MeshStandardMaterial },
): THREE.Group {
  const group = new THREE.Group();
  for (const [geometry, material] of [
    [baked.glove, materials.glove],
    [baked.sleeve, materials.sleeve],
  ] as const) {
    const mesh = new THREE.Mesh(geometry, material);
    // The name is what the viewmodel traversal keys on.
    mesh.name = "viewmodel-arm";
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // The sleeve crosses the near plane; a bounds test would cull the arm
    // once its centre sits behind the camera.
    mesh.frustumCulled = false;
    // Geometry is shared through the bake cache and must outlive any one
    // weapon; the weapon's dispose traversal skips meshes marked like this.
    mesh.userData["sharedGeometry"] = true;
    group.add(mesh);
  }
  group.userData["triangles"] = baked.triangles;
  return group;
}

/** Build a pair of gloved arms that hold the weapon described by `spec`. */
export function buildArms(spec: GraspSpec): ArmsModel {
  const baked = bakeSpec(spec);
  const materials = retainMaterials();
  const right = armGroup(baked.right, materials);
  const left = baked.left ? armGroup(baked.left, materials) : null;
  let released = false;
  return {
    right,
    left,
    triangleCount: baked.right.triangles + (baked.left?.triangles ?? 0),
    dispose(): void {
      if (released) return;
      released = true;
      releaseMaterials();
    },
  };
}
