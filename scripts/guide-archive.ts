/** Only a projection of the committed record reaches the browser. No city
 * engine, observer, filesystem or network is needed to inspect the samples. */
import {
  buildings,
  roadWays,
  pathWays,
  SOURCE,
  type Point,
} from "../src/bethesda/model.js";
import {
  BREAK_TICKS,
  BUILDING_ID,
  EXIT,
  exitRecords,
  type Sample,
} from "./echo-exit-figure.js";

type Reading = Sample & { source: "journal" | "witness" };
type Checkpoint = typeof EXIT & {
  source: "checkpoint";
  utc: null;
  mode: null;
  meals: null;
};
export type RecordPoint = Reading | Checkpoint;

export function uniqueSamples({ minutes, fives }: ReturnType<typeof exitRecords>) {
  const byTick = new Map<number, Reading>();
  for (const [source, rows] of [
    ["journal", minutes],
    ["witness", fives],
  ] as const) {
    for (const row of rows) {
      const old = byTick.get(row.tick);
      if (old) {
        // A witness can poll the same state more than once during a pause.
        if (
          old.x !== row.x ||
          old.z !== row.z ||
          old.meals !== row.meals ||
          old.mode !== row.mode
        )
          throw new Error(`Conflicting readings at tick ${row.tick}`);
        continue;
      }
      byTick.set(row.tick, { ...row, source });
    }
  }
  return [...byTick.values()].sort((a, b) => a.tick - b.tick);
}

function cartography(points: readonly Point[], margin: number, bar: number) {
  const xs = points.map((p) => p.x),
    zs = points.map((p) => p.z);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minZ = Math.min(...zs),
    maxZ = Math.max(...zs);
  const scale = Math.min(
    600 / (maxX - minX + margin * 2),
    480 / (maxZ - minZ + margin * 2),
  );
  const x0 = (minX + maxX) / 2 - 300 / scale,
    z0 = (minZ + maxZ) / 2 - 240 / scale;
  const intersects = (line: Point[]) =>
    line.some((p) => p.x >= x0) &&
    line.some((p) => p.x <= x0 + 600 / scale) &&
    line.some((p) => p.z >= z0) &&
    line.some((p) => p.z <= z0 + 480 / scale);
  const path = (line: Point[]) =>
    "M" +
    line
      .map((p) => ((p.x - x0) * scale).toFixed(1) + "," + ((p.z - z0) * scale).toFixed(1))
      .join("L");
  const area = buildings.filter((b) => intersects(b.ring));
  const outlines = (highlight: boolean) =>
    area
      .filter((b) => (b.id === BUILDING_ID) === highlight)
      .map((b) => [b.ring, ...b.holes].map((r) => path(r) + "Z").join(""))
      .join("");
  const streets = (ways: typeof roadWays) =>
    ways
      .filter((w) => intersects(w.points))
      .map((w) => path(w.points))
      .join("");
  return {
    x0,
    z0,
    scale,
    bar,
    blocks: outlines(false),
    solid: outlines(true),
    roads: streets(roadWays),
    paths: streets(pathWays),
  };
}

export function guideArchive() {
  const readings = uniqueSamples(exitRecords());
  const meal = readings.find((s) => s.tick > EXIT.tick && s.meals > readings[0]!.meals);
  const building = buildings.find((b) => b.id === BUILDING_ID);
  if (!meal || !building || readings.some((s) => s.tick === EXIT.tick))
    throw new Error(
      "Check the exit checkpoint, building and meal in the collision archive",
    );
  const samples: RecordPoint[] = readings.filter((s) => s.tick <= meal.tick);
  // The checkpoint quotes a tick and position. Do not synthesize the clock
  // or fill the missing columns from an adjacent witness reading.
  const exit = samples.findIndex((s) => s.tick > EXIT.tick);
  samples.splice(exit, 0, {
    ...EXIT,
    source: "checkpoint",
    utc: null,
    mode: null,
    meals: null,
  });
  const gaps = samples.flatMap((s, i) =>
    i && s.tick - samples[i - 1]!.tick > BREAK_TICKS ? [i] : [],
  );
  if (gaps.length !== 1 || gaps[0]! <= exit)
    throw new Error("Revisit the gap chapter for this archive");
  const detail = cartography([...building.ring, ...samples.slice(0, exit + 1)], 4, 5);
  const overview = cartography(samples, 35, 50);
  return {
    samples,
    exit,
    gap: gaps[0]!,
    detail,
    overview,
    attribution: SOURCE.attribution,
  };
}
