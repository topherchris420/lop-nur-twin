/** Jasmine's competing pulse schedules. Seconds and radii in the Palimpsest toy. */
import { requireValue } from "../../rain/curiosity/protocol";
import { evolve, scatter, type Tone } from "./palimpsest";

export const spacingSchedules = [
  [1, 7, 7, 1],
  [7, 1, 1, 7],
] as const;
export const gridStep = 2 / 192;

function trace(start: Float64Array, pulses: readonly number[], segmented: boolean) {
  let xy = start;
  function drive(tone: Tone, seconds: number) {
    if (segmented) for (let t = 0; t < seconds * 2; t++) xy = evolve(xy, tone, 0.5);
    else xy = evolve(xy, tone, seconds);
  }
  for (const duration of pulses) {
    drive(220, duration);
    drive(330, 4);
  }
  drive(440, 5);
  return xy;
}
export function measureSpacing(seed: number) {
  const initial = scatter(seed, 512);
  const branches = spacingSchedules.map((lengths) => {
    const endpoint = trace(initial, lengths, false);
    const repeat = trace(initial, lengths, true);
    requireValue(
      endpoint.length === 1024 &&
        repeat.length === 1024 &&
        endpoint.every(Number.isFinite) &&
        repeat.every(Number.isFinite),
    );
    return {
      endpoint,
      mismatch: endpoint.reduce((sum, v, i) => sum + Number(!Object.is(v, repeat[i])), 0),
    };
  });
  const a = branches[0]!,
    b = branches[1]!;
  let moved = 0;
  for (let i = 0; i < 1024; i += 2) {
    const d = Math.hypot(
      a.endpoint[i]! - b.endpoint[i]!,
      a.endpoint[i + 1]! - b.endpoint[i + 1]!,
    );
    if (d >= gridStep) moved++;
  }
  return { seed, moved, middleErrors: a.mismatch, edgeErrors: b.mismatch };
}

export function assessSpacing(rows: ReturnType<typeof measureSpacing>[]) {
  requireValue(rows.length === 8 && new Set(rows.map((r) => r.seed)).size === 8);
  let hits = 0,
    errors = 0;
  for (const r of rows) {
    requireValue(
      Number.isSafeInteger(r.seed) &&
        r.seed > 0 &&
        Number.isInteger(r.moved) &&
        r.moved >= 0 &&
        r.moved <= 512 &&
        [r.middleErrors, r.edgeErrors].every(
          (n) => Number.isInteger(n) && n >= 0 && n <= 1024,
        ),
    );
    hits += Number(r.moved >= 52);
    errors += r.middleErrors + r.edgeErrors;
  }
  return {
    valid: errors === 0,
    passes: errors === 0 && hits >= 7,
    metrics: { hits, errors },
  };
}
