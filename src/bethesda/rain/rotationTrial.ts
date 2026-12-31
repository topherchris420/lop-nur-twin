import { evolve, scatter } from "./palimpsest";

const grains = 512;

function checkSeed(seed: number) {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("Invalid rotation seed");
}

function rotate(xy: Float64Array, angle: number) {
  const out = new Float64Array(xy.length);
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  for (let i = 0; i < xy.length; i += 2) {
    const x = xy[i]!;
    const y = xy[i + 1]!;
    out[i] = c * x - s * y;
    out[i + 1] = s * x + c * y;
  }
  return out;
}

function checkDistance(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 2)
    throw new Error("Invalid rotation distance");
}

// Each grain keeps its identity across histories. Divide by grains, not coordinates.
function separation(a: Float64Array, b: Float64Array) {
  if (a.length !== 2 * grains || b.length !== a.length)
    throw new Error("Expected 512 matched grains");
  let squared = 0;
  for (let i = 0; i < a.length; i++) squared += (a[i]! - b[i]!) ** 2;
  const rms = Math.sqrt(squared / grains);
  checkDistance(rms);
  return rms;
}

export function measureRotation(seed: number) {
  checkSeed(seed);
  const start = scatter(seed, grains);
  const a = evolve(evolve(start, 220, 5), 330, 5);
  const b = evolve(evolve(start, 330, 5), 220, 5);
  const branch = (angle: number, drive: 440 | 0) =>
    separation(evolve(rotate(a, angle), drive, 30), evolve(rotate(b, angle), drive, 30));
  return {
    seed,
    aligned: branch(0, 440),
    half: branch(Math.PI / 8, 440),
    full: branch(Math.PI / 4, 440),
    quietAligned: branch(0, 0),
    quietHalf: branch(Math.PI / 8, 0),
    quietFull: branch(Math.PI / 4, 0),
  };
}

export function assessRotation(rows: ReturnType<typeof measureRotation>[]) {
  if (!Array.isArray(rows) || rows.length !== 12)
    throw new Error("Expected 12 rotation measurements");
  const seeds = new Set<number>();
  let hits = 0;
  let worstFullError = 0;
  let worstQuietError = 0;
  for (const { seed, aligned, half, full, quietAligned, quietHalf, quietFull } of rows) {
    checkSeed(seed);
    if (seeds.has(seed)) throw new Error("Repeated rotation seed");
    seeds.add(seed);
    for (const value of [aligned, half, full, quietAligned, quietHalf, quietFull])
      checkDistance(value);
    if (half - aligned >= 0.005) hits++;
    worstFullError = Math.max(worstFullError, Math.abs(full - aligned));
    worstQuietError = Math.max(
      worstQuietError,
      Math.abs(quietHalf - quietAligned),
      Math.abs(quietFull - quietAligned),
    );
  }
  const valid = worstFullError <= 0.001 && worstQuietError <= 1e-12;
  return {
    valid,
    passes: valid && hits >= 10,
    metrics: { hits, worstFullError, worstQuietError },
  };
}
