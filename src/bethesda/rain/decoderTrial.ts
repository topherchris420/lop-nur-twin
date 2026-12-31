import { condition, distance, evolve, hold, project, scatter } from "./palimpsest";

const A = 220,
  B = 330;
const left = [A, A, A, B, A, A, B] as const;
const right = [A, A, B, A, A, A, B] as const;
const trainingCount = 16,
  testCount = 32;
type Pair = readonly [Float64Array, Float64Array];

// Sorting the overlapping windows retains duplicates, including repeated AA.
function windows(history: readonly number[], size: number) {
  return Array.from({ length: history.length - size + 1 }, (_, i) =>
    history.slice(i, i + size).join(","),
  )
    .sort()
    .join("|");
}

function observe(start: Float64Array, reset: boolean): Pair {
  const read = (history: typeof left | typeof right) =>
    project(evolve(reset ? start.slice() : condition(start, history), 440, 30));
  return [read(left), read(right)];
}

function train(firstSeed: number): Pair {
  // One mean per sorted grain rank per axis. No test cloud enters either mean.
  const templates: Pair = [new Float64Array(512 * 8), new Float64Array(512 * 8)];
  for (let i = 0; i < trainingCount; i++) {
    const pair = observe(scatter(firstSeed + i, 512), false);
    for (const side of [0, 1] as const) {
      const mean = templates[side],
        cloud = pair[side];
      if (cloud.length !== mean.length) throw new Error("Unexpected projection size");
      for (let j = 0; j < mean.length; j++)
        mean[j] = mean[j]! + cloud[j]! / trainingCount;
    }
  }
  return templates;
}

function blind([a, b]: Pair, swap: boolean): Pair {
  return swap ? [b, a] : [a, b];
}

// The scorer sees only two ordered clouds and the fixed training templates.
function score([x, y]: Pair, [a, b]: Pair) {
  return [distance(x, a) + distance(y, b), distance(x, b) + distance(y, a)] as const;
}

export function measureDecoding(firstSeed: number, swap: readonly boolean[]) {
  if (firstSeed !== 1 && firstSeed !== 101) throw new Error("Unknown decoder seed block");
  if (
    !Array.isArray(swap) ||
    swap.length !== testCount ||
    Array.from(swap).some((v) => typeof v !== "boolean")
  )
    throw new Error("Expected 32 blind assignments");
  if (
    hold !== 5 ||
    [1, 2, 3].some((size) => windows(left, size) !== windows(right, size))
  )
    throw new Error("Decoder histories do not match the design");

  const templates = train(firstSeed);
  return Array.from({ length: testCount }, (_, i) => {
    const seed = firstSeed + trainingCount + i;
    const start = scatter(seed, 512);
    const flipped = swap[i]!;
    const costs = score(blind(observe(start, false), flipped), templates);
    const control = score(blind(observe(start, true), flipped), templates);
    // Reveal the mapping only after both assignment costs have been computed.
    return {
      seed,
      correctCost: costs[flipped ? 1 : 0],
      swappedCost: costs[flipped ? 0 : 1],
      controlGap: Math.abs(control[0] - control[1]),
    };
  });
}

export function assessDecoding(rows: ReturnType<typeof measureDecoding>): {
  valid: boolean;
  passes: boolean;
  metrics: Record<string, number>;
} {
  const metrics = { hits: 0, ties: 0, controlTies: 0, controlFailures: 0 };
  const invalid = { valid: false, passes: false, metrics };
  if (!Array.isArray(rows) || rows.length !== testCount) return invalid;
  const first = rows[0]?.seed;
  if (first !== 17 && first !== 117) return invalid;
  for (const [i, row] of rows.entries()) {
    if (
      row?.seed !== first + i ||
      ![row.correctCost, row.swappedCost, row.controlGap].every(
        (v) => Number.isFinite(v) && v >= 0,
      )
    )
      return invalid;
  }
  for (const row of rows) {
    if (row.correctCost < row.swappedCost) metrics.hits++;
    if (row.correctCost === row.swappedCost) metrics.ties++;
    if (row.controlGap === 0) metrics.controlTies++;
    else metrics.controlFailures++;
  }
  const valid = metrics.controlFailures === 0;
  return { valid, passes: valid && metrics.hits >= 24, metrics };
}
