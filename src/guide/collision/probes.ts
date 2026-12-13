import type { collisionArchive } from "../../../scripts/collision-archive.js";
import type { V3 } from "../../bethesda/fly/units.js";
import { PrimitiveWorld, sweep, SWEEP_SKIN_M } from "../../bethesda/fly/world.js";

export type CollisionArchive = ReturnType<typeof collisionArchive>;
export type Site = CollisionArchive["sites"][number];
export type Point = Site["ring"][number];
export const CASES = ["boundary", "approach", "exit"] as const;
export type Scenario = (typeof CASES)[number];
// Dividing each edge into 8, 32 or 64 parts keeps every coarser station in the
// finer run. Vertices are deliberately excluded (two different normals).
export const DENSITIES = [7, 31, 63] as const;
export type Density = (typeof DENSITIES)[number];
export const STEP = 0.003;

function slice({ id, ring }: Site) {
  const xs = ring.map((p) => p.x),
    zs = ring.map((p) => p.z);
  const min = { x: Math.min(...xs), z: Math.min(...zs) };
  const max = { x: Math.max(...xs), z: Math.max(...zs) };
  // Isolate a horizontal section. Ground and roof cannot intersect these probes.
  return new PrimitiveWorld(
    {
      id: "wall-section",
      inputs: {
        supported: ["exterior walls"],
        proxies: [],
        unsupported: ["terrain", "neighbours"],
      },
      ground: () => 0,
      groundMax: 0,
      home: {
        center: [min.x, 1, min.z],
        radius: Math.hypot(max.x - min.x, max.z - min.z),
        ceiling: 2,
      },
      prisms: [{ kind: "wall", id: "building " + id, ring, min, max, y0: 0, y1: 2 }],
    },
    { grid: false },
  );
}

const offset = (p: V3, d: V3, m: number): V3 => [p[0] + d[0] * m, p[1], p[2] + d[2] * m];
const reverse = (d: V3): V3 => [-d[0], 0, -d[2]];

function probe(world: PrimitiveWorld, a: Point, b: Point, u: number, scenario: Scenario) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    length = Math.sqrt(dx * dx + dz * dz);
  if (!length) return null;
  const center: V3 = [a.x + dx * u, 1, a.z + dz * u];
  let inward: V3 = [-dz / length, 0, dx / length];
  const half = STEP / 2;
  if (world.solid(offset(center, inward, -half))) inward = reverse(inward);
  if (
    world.solid(offset(center, inward, -half)) ||
    !world.solid(offset(center, inward, half))
  )
    return null;

  // Bisect on occupancy alone, independently of both raycast and sweep.
  // Keep the outside bracket. Rounding it for display before querying would
  // destroy exactly the disagreement this experiment is looking for.
  let lo = -half,
    hi = half;
  if (scenario === "boundary") {
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      if (mid === lo || mid === hi) break;
      if (world.solid(offset(center, inward, mid))) hi = mid;
      else lo = mid;
    }
  }
  const exiting = scenario === "exit";
  const origin = offset(center, inward, exiting ? half : lo);
  const direction = exiting ? reverse(inward) : inward;
  const end = offset(origin, direction, STEP);
  const startInside = world.solid(origin),
    endInside = world.solid(end);
  if (startInside !== exiting || endInside === exiting) return null;
  const ray = world.raycast(origin, direction, STEP, false);
  const movement = sweep(world, origin, direction, STEP);
  // The reference contract only scores block/allow for a single crossing.
  // A ray reports visibility in either direction. Using it alone as a
  // movement rule is the deliberate fault, not an emulation of the old fly.
  return {
    origin,
    direction,
    startInside,
    endInside,
    rayM: ray?.t ?? null,
    sweepM: movement?.t ?? null,
    fromLine: movement?.fromLine === true,
    rayError: Boolean(ray) !== endInside,
    sweepError: Boolean(movement) !== endInside,
  };
}

export function scan(site: Site, scenario: Scenario, density: Density) {
  const world = slice(site);
  const stations = site.ring.slice(1).flatMap((b, edge) => {
    const a = site.ring[edge]!;
    return Array.from({ length: density }, (_, i) => {
      const u = (i + 1) / (density + 1);
      return { edge, u, result: probe(world, a, b, u, scenario) };
    });
  });
  const tested = stations.filter((s) => s.result !== null).length;
  return {
    building: site.id,
    scenario,
    density,
    stations,
    tested,
    skipped: stations.length - tested,
    rayErrors: stations.filter((s) => s.result?.rayError).length,
    sweepErrors: stations.filter((s) => s.result?.sweepError).length,
  };
}
export type Scan = ReturnType<typeof scan>;

/** Prioritize a regression over a ray-only discrepancy. Avoid biasing counts. */
export function firstFinding({ stations }: Scan) {
  const i = stations.findIndex((s) => s.result?.sweepError);
  if (i >= 0) return i;
  return Math.max(
    0,
    stations.findIndex((s) => s.result?.rayError),
  );
}

export function report(archive: CollisionArchive, run: Scan) {
  return JSON.stringify({
    protocol: "echo-wall-section/v1",
    stepM: STEP,
    sweepSkinM: SWEEP_SKIN_M,
    sources: archive.sources,
    run,
  });
}

export const MAX_REPORT_BYTES = 512 * 1024;

/** Identity check on a file created by this build. No imported geometry, counts
 * or array bounds enter the experiment. Re-run a known, finite design only. */
export function replay(archive: CollisionArchive, text: string): Scan | null {
  if (text.length > MAX_REPORT_BYTES) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== "object" || !("run" in parsed)) return null;
    const design = parsed.run;
    if (
      !design ||
      typeof design !== "object" ||
      !("building" in design) ||
      !("scenario" in design) ||
      !("density" in design)
    )
      return null;
    const site = archive.sites.find((s) => s.id === design.building);
    const scenario = CASES.find((s) => s === design.scenario);
    const density = DENSITIES.find((d) => d === design.density);
    if (!site || !scenario || !density) return null;
    const result = scan(site, scenario, density);
    return report(archive, result) === text ? result : null;
  } catch {
    return null;
  }
}
