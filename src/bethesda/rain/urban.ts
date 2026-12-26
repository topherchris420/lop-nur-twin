/** An offline drawing desk. File data never supplies prompts, arbitrary URLs or scripts. */
import type { Perspective } from "../../rain/meeting/perspectives";
import { checked, closed } from "./studioProtocol";

type Point = [number, number];
type Option = { percent: number; retainedFt3: number };
export type Screen = {
  format: "mannahatta-urban-v1";
  source: string;
  corners: Point[];
  areaM2: number;
  rainIn: number;
  baselineFt3: number;
  garden: Option;
  paving: Option;
  trees: boolean;
};
export const maxBytes = 8192;
const volume = { type: "number", minimum: 0, maximum: 1e6 };
const option = (minimum: number, maximum: number) =>
  closed({ percent: { type: "integer", minimum, maximum }, retainedFt3: volume });
const wayPrefix =
  "© OpenStreetMap contributors · ODbL 1.0 · https://www.openstreetmap.org/way/";
const schema = closed({
  format: { const: "mannahatta-urban-v1" },
  source: { type: "string" },
  corners: {
    type: "array",
    minItems: 3,
    maxItems: 40,
    items: {
      type: "array",
      minItems: 2,
      maxItems: 2,
      items: { type: "number", minimum: -180, maximum: 180 },
    },
  },
  areaM2: { type: "number", minimum: 93, maximum: 40469 },
  rainIn: { type: "number", minimum: 0, maximum: 20 },
  baselineFt3: volume,
  garden: option(1, 15),
  paving: option(5, 50),
  trees: { type: "boolean" },
});

/** Only the numeric ID ever becomes part of an outbound OSM link. */
export function wayId(source: string) {
  const id = source.slice(wayPrefix.length);
  return source.startsWith(wayPrefix) && /^[1-9]\d{0,15}$/.test(id) ? id : null;
}

// Local WGS84 tangent approximation as in Mannahatta. SVG y increases southward.
function project(ring: Point[]): Point[] {
  const [lon, lat] = ring[0]!;
  const rad = Math.PI / 180;
  const e2 = 0.00669437999014;
  const w = 1 - e2 * Math.sin(lat * rad) ** 2;
  const mx = (6378137 * rad * Math.cos(lat * rad)) / Math.sqrt(w);
  const my = (6378137 * rad * (1 - e2)) / w ** 1.5;
  return ring.map(([x, y]) => [(x - lon) * mx, (lat - y) * my]);
}

export function area(ring: Point[]) {
  return (
    Math.abs(
      ring.reduce((sum, [x, y], i) => {
        const [u, v] = ring[(i + 1) % ring.length]!;
        return sum + x * v - y * u;
      }, 0),
    ) / 2
  );
}

function simple(ring: Point[]) {
  const turn = ([x, y]: Point, [u, v]: Point, [s, t]: Point) =>
    (u - x) * (t - y) - (s - x) * (v - y);
  const n = ring.length;
  if (new Set(ring.map(String)).size !== n) return false;
  let perimeter = 0;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % n]!;
    perimeter += Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = ring[j]!,
        d = ring[(j + 1) % n]!;
      const apart = ([0, 1] as const).some(
        (axis) =>
          Math.max(a[axis], b[axis]) < Math.min(c[axis], d[axis]) ||
          Math.max(c[axis], d[axis]) < Math.min(a[axis], b[axis]),
      );
      if (
        !apart &&
        turn(a, b, c) * turn(a, b, d) <= 0 &&
        turn(c, d, a) * turn(c, d, b) <= 0
      )
        return false;
    }
  }
  return area(ring) >= 0.005 * perimeter ** 2;
}

/** Structural and plausibility checks only. No claim to authenticate an export. */
export function readScreen(raw: string): Screen {
  if (new TextEncoder().encode(raw).length > maxBytes) throw new Error("Oversized file");
  const s = checked<Screen>(JSON.parse(raw), schema);
  const ring = project(s.corners);
  // The reference lot may use a rounded area in a different projection.
  if (
    (!wayId(s.source) && s.source !== "User outline") ||
    s.corners.some(([, y]) => Math.abs(y) > 85) ||
    !simple(ring) ||
    Math.abs(area(ring) - s.areaM2) > 0.01 * s.areaM2 ||
    s.rainIn <= 0 ||
    s.baselineFt3 > (s.areaM2 * s.rainIn * 0.0254) / 0.3048 ** 3 + 1 ||
    s.garden.retainedFt3 > s.baselineFt3 ||
    s.paving.retainedFt3 > s.baselineFt3
  )
    throw new Error("Inconsistent site or screening inputs");
  return s;
}

// Match the precision of Mannahatta's field brief for both alternatives.
export function squareMetres(n: number) {
  return Number(n.toPrecision(3)).toLocaleString("en-US", { maximumFractionDigits: 0 });
}
export function cubicFeet(s: Screen, n: number) {
  const step = s.baselineFt3 < 353.147 ? 1 : 10;
  if (n > 0 && n < step / 2) return "under " + step;
  return (Math.round(n / step) * step).toLocaleString("en-US");
}

export const edges = ["North", "East", "South", "West"] as const;
export type Edge = (typeof edges)[number];
export type Plate = {
  name: Perspective;
  title: string;
  proposal: string;
  reviewer: Perspective;
  objection: string;
  garden: Point[][];
  paving: Point[][];
};

function bounds(ring: Point[], axis: 0 | 1) {
  const values = ring.map((p) => p[axis]);
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** Clip to a compass half-plane. Disconnected pieces share a doubled boundary
 * with zero area. Use fill only, never stroke that artificial connecting edge. */
function strip(ring: Point[], edge: Edge, percent: number) {
  const axis = edge === "East" || edge === "West" ? 0 : 1;
  const side = edge === "East" || edge === "South" ? 1 : -1;
  const at = (cut: number) => {
    const result: Point[] = [];
    for (const [i, a] of ring.entries()) {
      const b = ring[(i + 1) % ring.length]!;
      const inA = (a[axis] - cut) * side >= 0;
      if (inA) result.push(a);
      const inB = (b[axis] - cut) * side >= 0;
      if (inA !== inB) {
        const t = (cut - a[axis]) / (b[axis] - a[axis]);
        result.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      }
    }
    return result;
  };
  const goal = (area(ring) * percent) / 100;
  let { min, max } = bounds(ring, axis);
  for (let step = 0; step < 32; step++) {
    const cut = (min + max) / 2;
    if ((area(at(cut)) - goal) * side > 0) min = cut;
    else max = cut;
  }
  return at((min + max) / 2);
}

/** The pre-session preview projects only the outline. */
export function siteFrame(s: Screen) {
  const metres = project(s.corners);
  const x = bounds(metres, 0),
    y = bounds(metres, 1);
  const scale = Math.min(310 / (x.max - x.min), 206 / (y.max - y.min));
  const ring: Point[] = metres.map(([u, v]) => [
    200 + (u - (x.min + x.max) / 2) * scale,
    124 + (v - (y.min + y.max) / 2) * scale,
  ]);
  return { ring, scale };
}

/** Same north-up reference frame and independent screening inputs for all seats.
 * The operator places a hypothetical entrance. No slope or access is inferred. */
export function drawStudio(s: Screen, entry: Edge) {
  const { ring, scale } = siteFrame(s);
  const from = (n: number) => edges[(edges.indexOf(entry) + n) % 4]!;
  const g = s.garden.percent,
    p = s.paving.percent;
  const rear = strip(ring, from(2), g);
  const apron = strip(ring, entry, p);
  const footprint = (pct: number) => squareMetres((s.areaM2 * pct) / 100);
  const plates: Plate[] = [
    {
      name: "James",
      title: "A garden at the far edge",
      proposal:
        "Reserve " +
        footprint(g) +
        " m² for a rain garden on the " +
        from(2).toLowerCase() +
        " side, away from the assumed entrance.",
      reviewer: "Elena",
      objection:
        "Where does the water actually flow? Mark the low points after rain. An uphill bed would miss the runoff.",
      garden: [rear],
      paving: [],
    },
    {
      name: "Jasmine",
      title: "A porous threshold",
      proposal:
        "Replace " +
        footprint(p) +
        " m² near the " +
        entry.toLowerCase() +
        " entrance with permeable paving. Keep the back of the lot intact.",
      reviewer: "James",
      objection:
        "Can the busiest strip keep taking water? Check wheel loads, sediment and access for cleaning before choosing a surface.",
      garden: [],
      paving: [apron],
    },
    {
      name: "Luca",
      title: "Two planted margins",
      proposal:
        "Divide the same garden area between " +
        from(1).toLowerCase() +
        " and " +
        from(3).toLowerCase() +
        " edges, " +
        footprint(g / 2) +
        " m² per side.",
      reviewer: "Jasmine",
      objection:
        "Walk each margin with a tape. Does either bed block a step-free route or leave too little width for roots?",
      garden: [strip(ring, from(1), g / 2), strip(ring, from(3), g / 2)],
      paving: [],
    },
    {
      name: "Elena",
      title: "Two trials, one lot",
      proposal:
        "Stage the " +
        p +
        "% paving strip and the opposite " +
        g +
        "% garden separately. Compare outlet readings before connecting them.",
      reviewer: "Luca",
      objection:
        "Do both trials intercept the same water? Trace the drains before combining anything. The two estimates cannot be added.",
      garden: [rear],
      paving: [apron],
    },
  ];
  return { ring, scale, plates };
}
