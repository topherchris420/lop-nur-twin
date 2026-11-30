/**
 * The site plan: the modeled compound as a scale drawing.
 *
 * Until this module the model had no legible map outside the WebGL canvas.
 * The HUD's site map spans the whole 6.8 km site in 240 px, so a building is a
 * four-pixel dot; `/analysis` was tables only; and the no-WebGL fallback drew
 * the runway and two strips under the words "the airfield is shown in plan
 * view". The plan is the missing view: every footprint the scene builds, at a
 * scale where a 4 m guardhouse is still a shape, in the grid the coordinates
 * are published in.
 *
 * This file is the pure half — geometry, extents, grid, scale and keyboard
 * neighbours — so it can be tested without a DOM. It decides nothing about
 * evidence: footprints come from `spatialCatalog.ts`, which takes them from
 * `layout.ts` exactly as the scene places them (and once caught every rotated
 * building being exported as its mirror image), and how each subject is drawn
 * is `drawState.ts`'s answer, asked by the component.
 *
 * Coordinates stay in site metres: +x east, +z south. An SVG's y axis also
 * points down, so a plan drawn in (x, z) has north at the top with no flip,
 * and grid north is exactly up because EPSG:32645 easting and northing are
 * axis-aligned with the local frame (`localToProjected` in `geospatial.ts`).
 */

import {
  ALL_SEGMENTS,
  APRONS,
  STRUCTURES,
  STRUCTURE_TYPE_LABELS,
  isAircraft,
  segmentLength,
  type SegmentKind,
  type StructureType,
} from "./layout";
import { getSpatialSubject } from "./spatialCatalog";
import { localToProjected, projectedToLocal } from "./geospatial";

export type PlanPoint = readonly [number, number];

/** Paint order, back to front: wide pavements under narrow ones, buildings on top. */
export type PlanLayer = SegmentKind | "apron" | "structure" | "aircraft";

export type PlanShape =
  | { kind: "polygon"; ring: readonly PlanPoint[] }
  | { kind: "circle"; center: PlanPoint; radius: number };

export interface PlanSubject {
  id: string;
  name: string;
  layer: PlanLayer;
  /** What the table calls it: a structure category, or the pavement's kind. */
  category: string;
  shape: PlanShape;
  /** Footprint centroid: where its status glyph sits and keyboard moves measure from. */
  center: PlanPoint;
  /** Scene yaw in radians; an aircraft's silhouette points along it. */
  heading: number;
  /**
   * Modeled plan dimensions in metres: width × depth for a structure,
   * width × length for a pavement strip, the two sides for an apron.
   */
  dimensions: readonly [number, number];
}

/**
 * Structure types the scene builds round — cylinders, a sphere on a plinth —
 * whose `size[0]` is a diameter. Drawn as the box around them, a fuel tank
 * would claim corners of ground it does not occupy.
 */
const ROUND_TYPES: ReadonlySet<StructureType> = new Set([
  "fuel-tank",
  "radome",
  "water-tower",
]);

const LAYER_ORDER: readonly PlanLayer[] = [
  "runway",
  "strip",
  "taxiway",
  "road",
  "street",
  "apron",
  "structure",
  "aircraft",
];

export const PAVEMENT_CATEGORY: Record<SegmentKind | "apron", string> = {
  runway: "Runway",
  strip: "Graded strip",
  taxiway: "Taxiway",
  road: "Road",
  street: "Compound street",
  apron: "Apron",
};

function ringOf(id: string): readonly PlanPoint[] {
  const subject = getSpatialSubject(id);
  if (subject === undefined) throw new Error(`site plan: ${id} has no footprint`);
  // The catalog closes each ring by repeating the first corner; a polygon
  // does not need it.
  return subject.footprint.slice(0, -1);
}

function centroid(ring: readonly PlanPoint[]): PlanPoint {
  let x = 0;
  let z = 0;
  for (const [px, pz] of ring) {
    x += px;
    z += pz;
  }
  return [x / ring.length, z / ring.length];
}

function compareReadingOrder(a: PlanSubject, b: PlanSubject): number {
  // North to south in 40 m bands, then west to east: the order a reader scans
  // a plan, and so the order a screen reader meets the footprints in.
  const band = Math.floor(a.center[1] / 40) - Math.floor(b.center[1] / 40);
  if (band !== 0) return band;
  if (a.center[0] !== b.center[0]) return a.center[0] - b.center[0];
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function buildPavements(): PlanSubject[] {
  const segments = ALL_SEGMENTS.map((segment): PlanSubject => {
    const ring = ringOf(segment.id);
    return {
      id: segment.id,
      name: segment.name,
      layer: segment.kind,
      category: PAVEMENT_CATEGORY[segment.kind],
      shape: { kind: "polygon", ring },
      center: centroid(ring),
      heading: 0,
      dimensions: [segment.width, segmentLength(segment)],
    };
  });
  const aprons = APRONS.map((apron): PlanSubject => {
    const ring = ringOf(apron.id);
    return {
      id: apron.id,
      name: apron.name,
      layer: "apron",
      category: PAVEMENT_CATEGORY.apron,
      shape: { kind: "polygon", ring },
      center: centroid(ring),
      heading: apron.rotation,
      dimensions: [apron.size[0], apron.size[1]],
    };
  });
  return [...segments, ...aprons].sort(
    (a, b) =>
      LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer) ||
      compareReadingOrder(a, b),
  );
}

function buildStructures(): PlanSubject[] {
  return STRUCTURES.map((structure): PlanSubject => {
    const ring = ringOf(structure.id);
    const round = ROUND_TYPES.has(structure.type);
    return {
      id: structure.id,
      name: structure.name,
      layer: isAircraft(structure.type) ? "aircraft" : "structure",
      category: STRUCTURE_TYPE_LABELS[structure.type],
      shape: round
        ? { kind: "circle", center: structure.position, radius: structure.size[0] / 2 }
        : { kind: "polygon", ring },
      center: round ? structure.position : centroid(ring),
      heading: structure.rotation,
      dimensions: [structure.size[0], structure.size[2]],
    };
  }).sort(compareReadingOrder);
}

/** Every pavement, back to front. */
export const PLAN_PAVEMENTS: readonly PlanSubject[] = Object.freeze(buildPavements());
/** Every structure and parked aircraft, in reading order. */
export const PLAN_STRUCTURES: readonly PlanSubject[] = Object.freeze(buildStructures());

const PLAN_INDEX = new Map(
  [...PLAN_PAVEMENTS, ...PLAN_STRUCTURES].map(
    (subject) => [subject.id, subject] as const,
  ),
);

export function getPlanSubject(id: string): PlanSubject | undefined {
  return PLAN_INDEX.get(id);
}

/* ------------------------------------------------------------------ */
/* Extent, grid and scale                                              */
/* ------------------------------------------------------------------ */

export interface PlanExtent {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

export function extentWidth(extent: PlanExtent): number {
  return extent.maxX - extent.minX;
}

export function extentHeight(extent: PlanExtent): number {
  return extent.maxZ - extent.minZ;
}

function shapePoints(shape: PlanShape): readonly PlanPoint[] {
  if (shape.kind === "polygon") return shape.ring;
  const [x, z] = shape.center;
  const r = shape.radius;
  return [
    [x - r, z - r],
    [x + r, z + r],
  ];
}

/**
 * The compound: every structure and apron, padded so the outermost footprint
 * is not drawn against the frame. The runway and the strips run on for
 * kilometres and are clipped by it, as a plan's sheet edge clips a road.
 */
export function compoundExtent(paddingM = 28): PlanExtent {
  let minX = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxZ = -Infinity;
  for (const subject of [...PLAN_STRUCTURES, ...PLAN_PAVEMENTS]) {
    if (
      subject.layer !== "apron" &&
      subject.layer !== "structure" &&
      subject.layer !== "aircraft"
    )
      continue;
    for (const [x, z] of shapePoints(subject.shape)) {
      minX = Math.min(minX, x);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxZ = Math.max(maxZ, z);
    }
  }
  return {
    minX: minX - paddingM,
    minZ: minZ - paddingM,
    maxX: maxX + paddingM,
    maxZ: maxZ + paddingM,
  };
}

export interface PlanGridLine {
  /** Local position of the line: x for an easting, z for a northing. */
  at: number;
  /** The grid value it marks, in EPSG:32645 metres. */
  value: number;
}

/**
 * Grid lines at round EPSG:32645 values inside the extent. They are placed by
 * the grid, not by the local frame: the local origin is not on a round
 * easting, so a line every 100 local metres would be labelled 693 117.
 */
export function planGrid(
  extent: PlanExtent,
  stepM: number,
): { eastings: PlanGridLine[]; northings: PlanGridLine[] } {
  if (!(stepM > 0)) throw new RangeError("grid step must be positive");
  const nw = localToProjected({ x: extent.minX, z: extent.minZ });
  const se = localToProjected({ x: extent.maxX, z: extent.maxZ });
  const eastings: PlanGridLine[] = [];
  for (let e = Math.ceil(nw.easting / stepM) * stepM; e <= se.easting; e += stepM) {
    eastings.push({
      at: projectedToLocal({ easting: e, northing: nw.northing }).x,
      value: e,
    });
  }
  const northings: PlanGridLine[] = [];
  for (let n = Math.ceil(se.northing / stepM) * stepM; n <= nw.northing; n += stepM) {
    northings.push({
      at: projectedToLocal({ easting: nw.easting, northing: n }).z,
      value: n,
    });
  }
  return { eastings, northings };
}

/**
 * The longest 1, 2 or 5 × 10ⁿ metres that fits in `maxM`: the length a scale
 * bar can be drawn at and still be read without arithmetic.
 */
export function niceScaleLength(maxM: number): number {
  if (!(maxM > 0) || !Number.isFinite(maxM))
    throw new RangeError("scale span must be positive");
  const magnitude = 10 ** Math.floor(Math.log10(maxM));
  for (const step of [5, 2, 1]) {
    if (step * magnitude <= maxM) return step * magnitude;
  }
  return magnitude;
}

/** "693 400" — a grid value grouped in threes, as survey sheets print them. */
export function formatGridValue(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

/* ------------------------------------------------------------------ */
/* Keyboard neighbours                                                 */
/* ------------------------------------------------------------------ */

export type PlanDirection = "up" | "down" | "left" | "right";

const DIRECTION_VECTOR: Record<PlanDirection, PlanPoint> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/**
 * The footprint an arrow key moves to: the nearest centre ahead in that
 * direction, with sideways distance weighted so the key follows the row or
 * column it points along before it jumps to another. Undefined at the edge
 * of the plan, so the focus stays put rather than wrapping across the site.
 */
export function nearestInDirection(
  from: PlanPoint,
  direction: PlanDirection,
  candidates: readonly { id: string; center: PlanPoint }[],
): string | undefined {
  const [dx, dz] = DIRECTION_VECTOR[direction];
  let best: string | undefined;
  let bestScore = Infinity;
  for (const candidate of candidates) {
    const ox = candidate.center[0] - from[0];
    const oz = candidate.center[1] - from[1];
    const along = ox * dx + oz * dz;
    // A centre less than a metre ahead is level with this one, not past it.
    if (along < 1) continue;
    const across = Math.abs(ox * dz - oz * dx);
    // Outside a 60° cone either side the target is more "beside" than "ahead".
    if (across > along * 1.75) continue;
    const score = along + across * 2.5;
    if (score < bestScore) {
      bestScore = score;
      best = candidate.id;
    }
  }
  return best;
}
