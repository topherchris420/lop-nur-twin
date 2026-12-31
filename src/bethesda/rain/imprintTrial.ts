import { evolve, scatter, type Tone } from "./palimpsest";

const grains = 256;
const batchSize = 32;
const controlLimit = 1e-8;

function checkSeed(seed: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("Invalid imprint seed");
}

function symmetricStart(seed: number) {
  const points = scatter(seed, grains);
  const start = new Float64Array(8 * grains);
  for (let i = 0; i < grains; i++) {
    const x = points[2 * i]!;
    const y = points[2 * i + 1]!;
    // Exact quarter turns avoid adding a preferred axis at initialization.
    start.set([x, y, -y, x, -x, -y, y, -x], 8 * i);
  }
  return start;
}

function moment(start: Float64Array, first: Tone, second: Tone) {
  const final = evolve(evolve(evolve(start, first, 5), second, 5), 440, 5);
  let x = 0,
    y = 0;
  for (let i = 0; i < final.length; i += 2) {
    const a = final[i]!,
      b = final[i + 1]!;
    x += a * a - b * b;
    y += 2 * a * b;
  }
  const count = final.length / 2;
  return { x: x / count, y: y / count };
}

// One matched forward-minus-reverse contrast in squared plate radii.
export function measureImprint(seed: number) {
  checkSeed(seed);
  const start = symmetricStart(seed);
  const forward = moment(start, 220, 330);
  const reverse = moment(start, 330, 220);
  const controlForward = moment(start, 220, 440);
  const controlReverse = moment(start, 440, 220);
  return {
    seed,
    x: forward.x - reverse.x,
    y: forward.y - reverse.y,
    controlX: controlForward.x - controlReverse.x,
    controlY: controlForward.y - controlReverse.y,
  };
}

function vectorLength(x: number, y: number) {
  // Each moment has norm at most one on the unit disc.
  const length = Math.hypot(x, y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || length > 2)
    throw new Error("Invalid imprint contrast");
  return length;
}

export function assessImprint(rows: ReturnType<typeof measureImprint>[]): {
  valid: boolean;
  passes: boolean;
  metrics: Record<string, number>;
} {
  if (!Array.isArray(rows) || rows.length !== batchSize)
    throw new Error("Expected 32 imprint rows");
  const seen = new Set<number>();
  let x = 0,
    y = 0,
    controlX = 0,
    controlY = 0,
    maxControlLength = 0;
  for (const row of rows) {
    checkSeed(row.seed);
    if (seen.has(row.seed)) throw new Error("Duplicate imprint seed");
    seen.add(row.seed);
    vectorLength(row.x, row.y);
    maxControlLength = Math.max(
      maxControlLength,
      vectorLength(row.controlX, row.controlY),
    );
    x += row.x;
    y += row.y;
    controlX += row.controlX;
    controlY += row.controlY;
  }
  // Preserve the orientation of every contrast until after averaging.
  x /= batchSize;
  y /= batchSize;
  controlX /= batchSize;
  controlY /= batchSize;
  const length = Math.hypot(x, y);
  const controlLength = Math.hypot(controlX, controlY);
  const valid = controlLength < controlLimit && maxControlLength < controlLimit;
  return {
    valid,
    passes: valid && length >= 0.003,
    metrics: { x, y, length, controlX, controlY, controlLength, maxControlLength },
  };
}
