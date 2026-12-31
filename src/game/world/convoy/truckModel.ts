import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mulberry32, seededNoise2D } from "@/lib/noise";
import { patchShader } from "@/gfx/shaderPatch";
import { normalizeForMerge } from "../../weapons/geometry";

/**
 * A light pickup, built from outlines: the single-cab truck every desert has.
 *
 * Origin on the ground under its middle, forward is -Z, metres. A body, its
 * glass and one wheel; `Convoy.tsx` puts four wheels on it. Everything on the
 * body is one mesh with one material, told apart by vertex colour and by
 * `aPaint`: 1 is painted panel, which takes the truck's colour, rusts at the
 * edges and chips; 0 is rubber, chassis steel, cargo.
 */

/** Wheel centres relative to the origin: x, y, z. Front pair first. */
export const WHEELS: readonly (readonly [number, number, number])[] = [
  [-0.8, 0.39, -1.66],
  [0.8, 0.39, -1.66],
  [-0.8, 0.39, 1.5],
  [0.8, 0.39, 1.5],
];
export const WHEEL_RADIUS = 0.39;

/** What a truck carries. */
export type Cargo = "drums" | "tarp" | "gun";

export const TRUCK_LOOKS: readonly { paint: number; cargo: Cargo; seed: number }[] = [
  { paint: 0x6d8794, cargo: "gun", seed: 11 },
  { paint: 0x9a5a35, cargo: "drums", seed: 23 },
  { paint: 0x66704f, cargo: "tarp", seed: 37 },
];

const RUBBER = 0x1b1a19;
const CHASSIS = 0x2a2724;
const STEEL = 0x55524c;
const DARK = 0x100f0e;
const CANVAS = 0x857a58;
const DRUM = 0x3f5a6b;
const RUSTED = 0x6b4028;

/* ------------------------------------------------------------------ */
/* Parts                                                               */
/* ------------------------------------------------------------------ */

function part(
  geometry: THREE.BufferGeometry,
  color: number,
  painted = 0,
): THREE.BufferGeometry {
  const g = normalizeForMerge(geometry);
  const count = g.getAttribute("position").count;
  const c = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) c.toArray(colors, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.setAttribute(
    "aPaint",
    new THREE.BufferAttribute(new Float32Array(count).fill(painted), 1),
  );
  return g;
}

function box(
  size: readonly [number, number, number],
  at: readonly [number, number, number],
  color: number,
  painted = 0,
  turn: readonly [number, number, number] = [0, 0, 0],
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(...size);
  g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]);
  g.translate(...at);
  return part(g, color, painted);
}

function rod(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  radius: number,
  color: number,
  painted = 0,
  sides = 8,
): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(from);
  const g = new THREE.CylinderGeometry(radius, radius, along.length(), sides);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      along.clone().normalize(),
    ),
  );
  g.translate(from.x + along.x / 2, from.y + along.y / 2, from.z + along.z / 2);
  return part(g, color, painted);
}

/** An outline in the truck's side view (z along, y up), given a width. */
function slab(
  shape: THREE.Shape,
  width: number,
  x: number,
  bevel: number,
  color: number,
  painted = 1,
): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, width - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 2,
    curveSegments: 9,
  });
  // The shape is drawn in (z, y); extrusion runs along what becomes x.
  g.translate(0, 0, -(width - bevel * 2) / 2);
  g.rotateY(-Math.PI / 2);
  g.translate(x, 0, 0);
  return part(g, color, painted);
}

/** A sill that steps up over a wheel, continuing a shape toward -z. */
function overWheel(shape: THREE.Shape, z: number, sill: number): void {
  const r = WHEEL_RADIUS + 0.1;
  const cy = WHEEL_RADIUS;
  const half = Math.sqrt(r * r - (sill - cy) ** 2);
  const start = Math.atan2(sill - cy, half);
  shape.lineTo(z + half, sill);
  shape.absarc(z, cy, r, start, Math.PI - start, false);
}

type P3 = readonly [number, number, number];

/** A window: a frame round four corners with a pane set back inside it. */
function framed(
  corners: readonly [P3, P3, P3, P3],
  border: number,
  frame: THREE.BufferGeometry[],
  glass: THREE.BufferGeometry[],
): void {
  const c = corners.map((p) => new THREE.Vector3(...p));
  const middle = c
    .reduce((sum, p) => sum.add(p), new THREE.Vector3())
    .multiplyScalar(0.25);
  const out = new THREE.Vector3()
    .crossVectors(c[1]!.clone().sub(c[0]!), c[3]!.clone().sub(c[0]!))
    .normalize();
  const inner = c.map((p) => {
    const toMiddle = middle.clone().sub(p);
    return p.clone().addScaledVector(toMiddle, border / toMiddle.length());
  });
  const back = inner.map((p) => p.clone().addScaledVector(out, -0.035));
  const quads: THREE.Vector3[][] = [];
  for (let i = 0; i < 4; i += 1) {
    const j = (i + 1) % 4;
    quads.push([c[i]!, c[j]!, inner[j]!, inner[i]!]);
    quads.push([inner[i]!, inner[j]!, back[j]!, back[i]!]);
  }
  frame.push(part(quadsToGeometry(quads), 0xffffff, 1));
  glass.push(part(quadsToGeometry([back]), 0xffffff));
}

function quadsToGeometry(quads: THREE.Vector3[][]): THREE.BufferGeometry {
  const position: number[] = [];
  for (const [a, b, c, d] of quads) {
    for (const p of [a, b, c, a, c, d]) position.push(p!.x, p!.y, p!.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/* The truck                                                           */
/* ------------------------------------------------------------------ */

const BELT = 1.13;
const ROOF = 1.79;

function cab(body: THREE.BufferGeometry[], glass: THREE.BufferGeometry[]): void {
  // Bonnet, wings and doors in one outline.
  const lower = new THREE.Shape();
  lower.moveTo(-2.4, 0.5);
  lower.lineTo(-2.52, 0.6);
  lower.lineTo(-2.5, 1.0);
  lower.quadraticCurveTo(-2.4, 1.07, -1.9, 1.09);
  lower.lineTo(-0.98, BELT + 0.02);
  lower.lineTo(0.8, BELT + 0.02);
  lower.lineTo(0.8, 0.46);
  lower.lineTo(-1, 0.46);
  overWheel(lower, -1.66, 0.46);
  lower.lineTo(-2.4, 0.5);
  body.push(slab(lower, 1.78, 0, 0.055, 0xffffff));

  // Greenhouse: narrower at the roof, glass all round.
  const lo = 0.83;
  const hi = 0.7;
  const front = [-1.0, -0.42] as const;
  const back = [0.79, 0.66] as const;
  const y0 = BELT;
  const y1 = ROOF - 0.05;
  framed(
    [
      [lo, y0, front[0]],
      [-lo, y0, front[0]],
      [-hi, y1, front[1]],
      [hi, y1, front[1]],
    ],
    0.075,
    body,
    glass,
  );
  framed(
    [
      [-lo, y0, back[0]],
      [lo, y0, back[0]],
      [hi, y1, back[1]],
      [-hi, y1, back[1]],
    ],
    0.13,
    body,
    glass,
  );
  for (const side of [-1, 1]) {
    // Door glass, then the pillar, then the solid quarter behind the seats.
    const split = 0.38;
    const corner = (z: number, top: boolean): P3 => [
      side * (top ? hi : lo),
      top ? y1 : y0,
      z,
    ];
    const door: [P3, P3, P3, P3] = [
      corner(front[0], false),
      corner(split, false),
      corner(split - 0.02, true),
      corner(front[1], true),
    ];
    const quarter: [P3, P3, P3, P3] = [
      corner(split, false),
      corner(back[0], false),
      corner(back[1], true),
      corner(split - 0.02, true),
    ];
    if (side > 0) {
      door.reverse();
      quarter.reverse();
    }
    framed(door, 0.07, body, glass);
    framed(quarter, 0.055, body, glass);
  }
  const roof = new THREE.Shape();
  roof.moveTo(front[1] - 0.05, y1 - 0.02);
  roof.quadraticCurveTo(front[1] + 0.05, ROOF + 0.02, 0.1, ROOF + 0.025);
  roof.quadraticCurveTo(back[1] - 0.06, ROOF + 0.02, back[1] + 0.03, y1 - 0.02);
  roof.lineTo(front[1] - 0.05, y1 - 0.02);
  body.push(slab(roof, hi * 2 + 0.07, 0, 0.03, 0xffffff));

  // What closes the inside off: dashboard, bench, floor.
  body.push(box([1.55, 0.3, 0.5], [0, 1.02, -0.72], DARK));
  body.push(box([1.5, 0.62, 0.2], [0, 1.2, 0.6], 0x2c2822, 0, [-0.12, 0, 0]));

  // Face: grille, lamps, bumper.
  body.push(box([1.5, 0.27, 0.05], [0, 0.86, -2.515], DARK));
  for (let i = 0; i < 4; i += 1) {
    body.push(box([0.92, 0.022, 0.03], [0, 0.775 + i * 0.058, -2.545], STEEL));
  }
  for (const side of [-1, 1]) {
    body.push(box([0.27, 0.19, 0.04], [side * 0.6, 0.86, -2.545], 0xcfcabb));
    body.push(box([0.09, 0.15, 0.05], [side * 0.8, 0.86, -2.53], 0xa8551c));
    // Mirror, handle, and the shut lines of the door.
    body.push(rod([side * 0.86, 1.2, -0.8], [side * 1.0, 1.27, -0.84], 0.012, CHASSIS));
    body.push(box([0.05, 0.2, 0.14], [side * 1.0, 1.32, -0.84], CHASSIS));
    body.push(box([0.02, 0.03, 0.13], [side * 0.892, 0.98, 0.22], STEEL));
    body.push(box([0.006, 0.62, 0.014], [side * 0.889, 0.8, 0.4], DARK));
    body.push(box([0.006, 0.6, 0.014], [side * 0.889, 0.81, -0.98], DARK));
    body.push(box([0.006, 0.014, 1.38], [side * 0.889, 0.5, -0.29], DARK));
    // A rubbing strip the length of the cab.
    body.push(box([0.02, 0.05, 1.7], [side * 0.893, 0.78, -0.12], CHASSIS));
  }
  body.push(box([1.82, 0.17, 0.13], [0, 0.56, -2.6], STEEL));
  body.push(rod([-0.5, 0.6, -2.68], [-0.5, 1.02, -2.64], 0.028, CHASSIS));
  body.push(rod([0.5, 0.6, -2.68], [0.5, 1.02, -2.64], 0.028, CHASSIS));
  body.push(rod([-0.55, 1.02, -2.64], [0.55, 1.02, -2.64], 0.028, CHASSIS));
  // Bonnet shut line and wipers.
  body.push(box([1.62, 0.012, 0.016], [0, 1.135, -1.05], DARK));
  body.push(rod([-0.55, 1.17, -0.98], [0.05, 1.27, -0.92], 0.009, DARK));
  body.push(rod([0.05, 1.17, -0.98], [0.6, 1.27, -0.92], 0.009, DARK));
}

function bed(body: THREE.BufferGeometry[]): void {
  const side = new THREE.Shape();
  side.moveTo(0.86, 1.16);
  side.lineTo(2.56, 1.16);
  side.lineTo(2.56, 0.54);
  overWheel(side, 1.5, 0.5);
  side.lineTo(0.86, 0.5);
  side.lineTo(0.86, 1.16);
  for (const s of [-1, 1]) {
    body.push(slab(side, 0.07, s * 0.86, 0.018, 0xffffff));
    body.push(box([0.1, 0.045, 1.72], [s * 0.86, 1.175, 1.71], 0xffffff, 1));
    // Pressed ribs and tie-down hooks.
    for (const z of [1.02, 2.2, 2.44]) {
      body.push(box([0.022, 0.5, 0.05], [s * 0.898, 0.87, z], 0xffffff, 1));
    }
    body.push(box([0.24, 0.34, 0.98], [s * 0.71, 0.86, 1.5], 0xffffff, 1));
    body.push(box([0.1, 0.2, 0.04], [s * 0.82, 0.84, 2.585], 0x6d1c12));
    body.push(box([0.24, 0.3, 0.015], [s * 0.8, 0.38, 1.98], RUBBER));
  }
  body.push(box([1.66, 0.05, 1.72], [0, 0.7, 1.71], 0xffffff, 1));
  for (let i = 0; i < 7; i += 1) {
    body.push(box([0.06, 0.02, 1.66], [-0.66 + i * 0.22, 0.732, 1.71], 0xffffff, 1));
  }
  body.push(box([1.7, 0.5, 0.05], [0, 0.94, 0.87], 0xffffff, 1));
  body.push(box([1.64, 0.46, 0.055], [0, 0.93, 2.555], 0xffffff, 1));
  body.push(box([1.3, 0.25, 0.02], [0, 0.93, 2.59], 0xffffff, 1));
  body.push(box([0.2, 0.05, 0.03], [0, 1.1, 2.6], CHASSIS));
  // Headboard hoop behind the cab.
  for (const s of [-1, 1])
    body.push(rod([s * 0.78, 1.15, 0.93], [s * 0.7, 1.86, 0.93], 0.03, CHASSIS));
  body.push(rod([-0.71, 1.86, 0.93], [0.71, 1.86, 0.93], 0.03, CHASSIS));
}

function underneath(body: THREE.BufferGeometry[]): void {
  for (const s of [-1, 1]) body.push(box([0.1, 0.16, 4.9], [s * 0.42, 0.55, 0], CHASSIS));
  body.push(box([1.02, 0.34, 1.5], [0, 0.66, -1.6], CHASSIS));
  body.push(box([0.9, 0.24, 1.5], [0, 0.5, -0.1], CHASSIS));
  body.push(rod([-0.72, 0.39, -1.66], [0.72, 0.39, -1.66], 0.055, CHASSIS));
  body.push(rod([-0.72, 0.39, 1.5], [0.72, 0.39, 1.5], 0.06, CHASSIS));
  body.push(rod([0, 0.42, -1.2], [0, 0.4, 1.4], 0.045, CHASSIS));
  body.push(rod([0.52, 0.36, 0.2], [0.6, 0.34, 2.5], 0.035, RUSTED));
  body.push(box([0.3, 0.26, 0.62], [-0.62, 0.55, 0.55], STEEL));
}

function drum(x: number, y: number, z: number, color: number): THREE.BufferGeometry[] {
  const parts = [0, 0.29, 0.58].map((h) => {
    const hoop = new THREE.CylinderGeometry(0.297, 0.297, 0.025, 16);
    hoop.translate(x, y + 0.14 + h, z);
    return part(hoop, color, 0);
  });
  const can = new THREE.CylinderGeometry(0.285, 0.285, 0.87, 16);
  can.translate(x, y + 0.435, z);
  return [...parts, part(can, color)];
}

function jerrycan(x: number, y: number, z: number, turn: number) {
  return [
    box([0.17, 0.44, 0.34], [x, y + 0.22, z], 0x4c5236, 0, [0, turn, 0]),
    box([0.05, 0.05, 0.24], [x, y + 0.47, z], 0x4c5236, 0, [0, turn, 0]),
  ];
}

/** Canvas thrown over a load and tied down: a height field with folds in it. */
function tarp(seed: number): THREE.BufferGeometry {
  const noise = seededNoise2D(seed);
  const g = new THREE.PlaneGeometry(1.74, 1.78, 18, 20);
  g.rotateX(-Math.PI / 2);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const load =
      0.62 *
        Math.max(0, 1 - ((x - 0.2) / 0.75) ** 4) *
        Math.max(0, 1 - ((z + 0.25) / 0.8) ** 4) +
      0.4 *
        Math.max(0, 1 - ((x + 0.4) / 0.5) ** 4) *
        Math.max(0, 1 - ((z - 0.45) / 0.5) ** 4);
    const folds = noise(x * 2.1, z * 2.4) * 0.05 + Math.abs(noise(x * 5, z * 4)) * 0.05;
    const edge = Math.max(Math.abs(x) / 0.87, Math.abs(z) / 0.89);
    p.setY(i, 1.16 + Math.min(0.6, load) + folds * (1 - edge ** 6) - edge ** 14 * 0.14);
    p.setZ(i, z + 1.71);
  }
  g.computeVertexNormals();
  return part(g, CANVAS);
}

/** A heavy gun on a post, with a plate to stand behind. */
function mountedGun(): THREE.BufferGeometry[] {
  const parts = [
    rod([0, 0.72, 1.5], [0, 1.72, 1.5], 0.055, STEEL),
    rod([-0.4, 0.73, 1.2], [0, 1.2, 1.5], 0.025, STEEL),
    rod([0.4, 0.73, 1.2], [0, 1.2, 1.5], 0.025, STEEL),
    rod([0, 0.73, 1.98], [0, 1.2, 1.5], 0.025, STEEL),
    box([0.13, 0.19, 0.8], [0, 1.86, 1.48], CHASSIS),
    rod([0, 1.87, 1.1], [0, 1.89, 0.02], 0.028, CHASSIS),
    rod([0, 1.89, 0.06], [0, 1.893, -0.1], 0.045, CHASSIS),
    box([0.2, 0.26, 0.24], [-0.2, 1.82, 1.4], 0x4c5236),
    rod([-0.16, 1.9, 1.95], [0.16, 1.9, 1.95], 0.018, CHASSIS),
    rod([-0.14, 1.9, 1.86], [-0.14, 1.9, 1.97], 0.016, CHASSIS),
    rod([0.14, 1.9, 1.86], [0.14, 1.9, 1.97], 0.016, CHASSIS),
  ];
  for (const s of [-1, 1]) {
    parts.push(
      box([0.4, 0.62, 0.012], [s * 0.3, 1.95, 1.14], STEEL, 0, [-0.12, s * 0.22, 0]),
    );
    parts.push(box([0.34, 0.24, 0.2], [s * 0.5, 0.85, 2.25], 0x4c5236));
  }
  return parts;
}

/** A tube rack over the cab with the crew's bags lashed on. */
function roofRack(seed: number): THREE.BufferGeometry[] {
  const rand = mulberry32(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (const x of [-0.6, -0.2, 0.2, 0.6])
    parts.push(rod([x, 1.9, -0.42], [x, 1.9, 0.62], 0.016, CHASSIS, 0, 6));
  for (const z of [-0.42, 0.1, 0.62])
    parts.push(rod([-0.64, 1.9, z], [0.64, 1.9, z], 0.016, CHASSIS, 0, 6));
  for (const x of [-0.64, 0.64])
    for (const z of [-0.36, 0.56])
      parts.push(rod([x, 1.78, z], [x, 1.98, z], 0.016, CHASSIS, 0, 6));
  for (let i = 0; i < 3; i += 1) {
    const roll = new THREE.CapsuleGeometry(
      0.13 + rand() * 0.04,
      0.5 + rand() * 0.25,
      3,
      10,
    );
    roll.scale(1, 1, 0.8);
    roll.rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.3);
    roll.translate((rand() - 0.5) * 0.3, 2.02, -0.24 + i * 0.32);
    parts.push(part(roll, [0x6c6244, 0x8a7c58, 0x59563f][i]!));
  }
  return parts;
}

function cargo(kind: Cargo, seed: number): THREE.BufferGeometry[] {
  if (kind === "gun") return mountedGun();
  if (kind === "tarp") {
    return [tarp(seed), ...roofRack(seed), ...jerrycan(-0.98, 0.72, 1.02, 0)];
  }
  return [
    ...drum(-0.42, 0.74, 1.24, DRUM),
    ...drum(0.22, 0.74, 1.3, RUSTED),
    ...drum(-0.2, 0.74, 1.88, 0x4c5236),
    ...jerrycan(0.52, 0.74, 1.95, 0.2),
    ...jerrycan(0.3, 0.74, 2.02, 0.1),
    box([0.5, 0.34, 0.38], [-0.45, 0.91, 2.3], 0x7d6643, 0, [0, 0.2, 0]),
  ];
}

export interface TruckGeometry {
  body: THREE.BufferGeometry;
  glass: THREE.BufferGeometry;
}

export function buildTruck(kind: Cargo, seed: number): TruckGeometry {
  const body: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  cab(body, glass);
  bed(body);
  underneath(body);
  body.push(...cargo(kind, seed));
  return { body: merge(body), glass: merge(glass) };
}

/**
 * The same truck after its tank went: roof caved, panels buckled and pushed
 * out from the bed, everything loose gone.
 */
export function buildWreck(seed: number): THREE.BufferGeometry {
  const body: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  cab(body, glass);
  for (const g of glass) g.dispose();
  bed(body);
  underneath(body);
  const g = merge(body);
  const buckle = seededNoise2D(seed);
  const crush = seededNoise2D(seed ^ 0x77);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const high = THREE.MathUtils.smoothstep(y, 0.6, 1.8);
    const burst = Math.exp(-((z - 1.2) ** 2) / 1.6) * high;
    p.setXYZ(
      i,
      x + buckle(y * 1.7 + 4, z * 1.3) * 0.13 * high + Math.sign(x) * burst * 0.16,
      y -
        high * high * (0.24 + crush(x * 1.4, z * 1.2) * 0.2) +
        buckle(x * 3, z * 2) * 0.03,
      z + buckle(x * 1.6, y * 1.8 + 9) * 0.12 * high,
    );
  }
  g.computeVertexNormals();
  return g;
}

export function buildWheel(): THREE.BufferGeometry {
  const r = WHEEL_RADIUS;
  // Tyre section, lathed about the axle: bead, wall, shoulder, tread.
  const half = [
    [0.21, 0.085],
    [0.25, 0.115],
    [0.33, 0.125],
    [r - 0.02, 0.1],
    [r, 0.075],
  ] as const;
  const profile = [
    ...half.map(([y, x]) => new THREE.Vector2(y, -x)),
    ...[...half].reverse().map(([y, x]) => new THREE.Vector2(y, x)),
  ];
  const parts = [part(new THREE.LatheGeometry(profile, 32), RUBBER)];
  for (let i = 0; i < 40; i += 1) {
    const lug = new THREE.BoxGeometry(0.03, 0.17, 0.034);
    lug.rotateX(i % 2 ? 0.35 : -0.35);
    lug.translate(r - 0.008, 0, 0);
    lug.rotateY((i / 40) * Math.PI * 2);
    parts.push(part(lug, RUBBER));
  }
  const rim = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.001, 0.03),
      new THREE.Vector2(0.07, 0.035),
      new THREE.Vector2(0.09, 0.01),
      new THREE.Vector2(0.17, 0.0),
      new THREE.Vector2(0.195, 0.05),
      new THREE.Vector2(0.215, 0.088),
    ],
    18,
  );
  parts.push(part(rim, 0x8f897b));
  const inner = rim.clone();
  inner.rotateX(Math.PI);
  parts.push(part(inner, CHASSIS));
  for (let i = 0; i < 5; i += 1) {
    const nut = new THREE.CylinderGeometry(0.013, 0.013, 0.03, 6);
    const a = (i / 5) * Math.PI * 2;
    nut.translate(Math.cos(a) * 0.058, 0.04, Math.sin(a) * 0.058);
    parts.push(part(nut, STEEL));
  }
  const g = merge(parts);
  // The lathe spins about y; an axle lies along x, hub outward on +x.
  g.rotateZ(-Math.PI / 2);
  return g;
}

/** Something torn off: a panel, bent. */
export function buildPanel(seed: number): THREE.BufferGeometry {
  const noise = seededNoise2D(seed);
  const g = new THREE.BoxGeometry(1.3, 0.03, 0.9, 6, 1, 4);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i += 1) {
    p.setY(
      i,
      p.getY(i) + p.getX(i) ** 2 * 0.22 + noise(p.getX(i) * 2, p.getZ(i) * 2) * 0.08,
    );
  }
  g.computeVertexNormals();
  return merge([part(g, 0xffffff, 1)]);
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error("truck parts do not share attributes");
  for (const p of parts) p.dispose();
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/* ------------------------------------------------------------------ */
/* Paint                                                               */
/* ------------------------------------------------------------------ */

export interface TruckPaint {
  material: THREE.MeshStandardMaterial;
  /** 0 is as it drove in, 1 is burnt out. */
  char: { value: number };
  /** 0..1, still glowing. */
  ember: { value: number };
}

const PAINT_VERTEX = /* glsl */ `
attribute float aPaint;
varying float vPaint;
varying vec3 vTruck;
varying vec3 vTruckNormal;
#include <common>`;

const PAINT_FRAGMENT = /* glsl */ `
uniform vec3 uPaint;
uniform float uChar;
uniform float uEmber;
uniform float uPaintSeed;
varying float vPaint;
varying vec3 vTruck;
varying vec3 vTruckNormal;
float truckHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float truckNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(truckHash(i), truckHash(i + vec3(1, 0, 0)), f.x),
        mix(truckHash(i + vec3(0, 1, 0)), truckHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(truckHash(i + vec3(0, 0, 1)), truckHash(i + vec3(1, 0, 1)), f.x),
        mix(truckHash(i + vec3(0, 1, 1)), truckHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float truckRust = 0.0;
float truckDust = 0.0;
float truckEmber = 0.0;
#include <common>`;

/** Everything is read in the truck's own space, so nothing swims as it drives. */
const PAINT_COLOR = /* glsl */ `
#include <color_fragment>
{
  vec3 q = vTruck + uPaintSeed;
  float broad = truckNoise(q * 1.7);
  float mid = truckNoise(q * 6.0);
  float fine = truckNoise(q * 31.0);
  vec3 up = normalize(vTruckNormal);
  // Sun-bleached on top, faded unevenly down the sides.
  vec3 paint = uPaint * (0.8 + 0.34 * broad + 0.1 * (fine - 0.5));
  paint = mix(paint, vec3(dot(paint, vec3(0.33))) * 1.25, 0.16 + 0.34 * max(up.y, 0.0) * broad);
  // Rust starts low and at the wheels, and wherever the paint has been scratched.
  float low = 1.0 - smoothstep(0.42, 1.0, vTruck.y);
  float wear = broad * 0.55 + mid * 0.45 + low * 0.24 + (fine - 0.5) * 0.16;
  truckRust = smoothstep(0.6, 0.68, wear) * vPaint;
  float edge = smoothstep(0.53, 0.61, wear) * (1.0 - truckRust) * vPaint;
  vec3 rust = mix(vec3(0.105, 0.035, 0.013), vec3(0.27, 0.1, 0.03), mid * 0.7 + fine * 0.3);
  vec3 dressed = mix(vec3(1.0), paint, vPaint);
  dressed = mix(dressed, dressed * 0.72, edge);
  diffuseColor.rgb = mix(diffuseColor.rgb * dressed, rust, truckRust);
  diffuseColor.rgb *= 0.9 + 0.2 * mid * (1.0 - vPaint);
  // The road: thick along the sills, thin on flat tops, streaked up the back.
  truckDust = clamp(
    (1.0 - smoothstep(0.35, 0.95, vTruck.y)) * (0.55 + 0.5 * mid) +
    max(up.y, 0.0) * (0.3 + 0.35 * broad) +
    smoothstep(1.6, 2.6, vTruck.z) * 0.3 * broad, 0.0, 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.33, 0.22), truckDust);
  // Burnt: soot everywhere, ash where it was hottest, bare scale showing.
  if (uChar > 0.0) {
    float burn = clamp(uChar * 1.5 - (1.0 - mid) * 0.5, 0.0, 1.0);
    vec3 soot = mix(vec3(0.012, 0.011, 0.01), vec3(0.1, 0.06, 0.042), smoothstep(0.55, 0.8, broad + fine * 0.15));
    soot = mix(soot, vec3(0.2, 0.19, 0.18), smoothstep(0.72, 0.9, mid) * max(up.y, 0.0) * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, soot, burn);
    truckDust *= 1.0 - burn;
    truckRust = mix(truckRust, 1.0, burn);
    truckEmber = uEmber * burn * smoothstep(0.62, 0.86, truckNoise(q * 4.3 + 7.0) * 0.8 + fine * 0.25);
  }
}`;

const PAINT_ROUGHNESS = /* glsl */ `
#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.95, max(truckRust, truckDust * 0.9));
roughnessFactor = mix(0.92, roughnessFactor, max(vPaint, truckRust));`;

const PAINT_EMISSIVE = /* glsl */ `
#include <emissivemap_fragment>
totalEmissiveRadiance += vec3(3.2, 0.5, 0.06) * truckEmber * truckEmber;`;

export function createTruckPaint(color: number, seed: number): TruckPaint {
  const char = { value: 0 };
  const ember = { value: 0 };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  material.name = "convoy-truck";
  const paint = { value: new THREE.Color(color) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uPaint"] = paint;
    shader.uniforms["uChar"] = char;
    shader.uniforms["uEmber"] = ember;
    shader.uniforms["uPaintSeed"] = { value: seed * 1.37 };
    shader.vertexShader = patchShader("truckModel vertex", shader.vertexShader, [
      ["#include <common>", PAINT_VERTEX],
      [
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvPaint = aPaint;\nvTruck = position;\nvTruckNormal = normal;",
      ],
    ]);
    shader.fragmentShader = patchShader("truckModel fragment", shader.fragmentShader, [
      ["#include <common>", PAINT_FRAGMENT],
      ["#include <color_fragment>", PAINT_COLOR],
      ["#include <roughnessmap_fragment>", PAINT_ROUGHNESS],
      ["#include <emissivemap_fragment>", PAINT_EMISSIVE],
    ]);
  };
  material.customProgramCacheKey = () => "convoy-truck";
  return { material, char, ember };
}

/** Dust-filmed glass nobody can be seen through. */
export function createTruckGlass(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: 0x2b2a26,
    roughness: 0.24,
    metalness: 0,
    envMapIntensity: 1.2,
  });
  material.name = "convoy-glass";
  return material;
}
