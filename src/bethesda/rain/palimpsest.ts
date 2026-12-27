/** An invented circular instrument. No calibrated frequencies or experimental data. */
import { mulberry32 } from "../../lib/noise";

export const tones = [220, 330, 440] as const;
export type Tone = (typeof tones)[number];
export type Drive = Tone | 0;
export const histories = ["A", "B", "C", "D", "E"] as const;
export type History = (typeof histories)[number];
export const times = [1, 5, 10, 30, 60, 120] as const;
export const hold = 5;
export const sequences = (seed: number): Record<History, readonly [Drive, Drive]> => {
  const draw = mulberry32(seed ^ 0x43bb);
  const pick = () => tones[Math.floor(draw() * tones.length)]!;
  return { A: [220, 330], B: [330, 220], C: [440, 440], D: [0, 0], E: [pick(), pick()] };
};
export function scatter(seed: number, count: number) {
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 32768 ||
    !Number.isSafeInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    throw new Error("Invalid scatter");
  const random = mulberry32(seed);
  const xy = new Float64Array(count * 2);
  for (let i = 0; i < xy.length; i += 2) {
    const r = Math.sqrt(random()),
      a = random() * Math.PI * 2;
    xy[i] = r * Math.cos(a);
    xy[i + 1] = r * Math.sin(a);
  }
  return xy;
}

// Invented nodal curves, sampled once. One half-second update moves grains
// partway toward a nearby zero of the field, along its local normal.
const width = 192;
const fields = new Map<Tone, Float64Array>();
function field(hz: Tone) {
  const cached = fields.get(hz);
  if (cached) return cached;
  const spokes = hz === 220 ? 4 : hz === 330 ? 6 : 8;
  function wave(x: number, y: number) {
    const r = Math.hypot(x, y);
    const a = Math.atan2(y, x);
    const m = spokes * a;
    return (
      Math.cos((10 + spokes * 1.3) * r + 0.24 * Math.sin(m) * r) +
      (1 - Math.exp(-32 * r * r)) *
        (1.27 * Math.cos(m + 0.43 * Math.sin(7 * r)) + 0.06 * Math.cos(2 * m - 3 * r))
    );
  }
  const v = new Float64Array(2 * (width + 1) ** 2);
  for (let j = 0; j <= width; j++)
    for (let i = 0; i <= width; i++) {
      const x = (i * 2) / width - 1,
        y = (j * 2) / width - 1;
      const dx = (wave(x + 0.001, y) - wave(x - 0.001, y)) * 500;
      const dy = (wave(x, y + 0.001) - wave(x, y - 0.001)) * 500;
      const scale = (-0.135 * wave(x, y)) / (dx * dx + dy * dy + 28);
      const k = 2 * (j * (width + 1) + i);
      v[k] = dx * scale;
      v[k + 1] = dy * scale;
    }
  fields.set(hz, v);
  return v;
}
export function evolve(start: Float64Array, hz: Drive, seconds: number) {
  if (
    !Number.isInteger(seconds * 2) ||
    seconds < 0 ||
    seconds > 120 ||
    !(hz === 0 || tones.includes(hz))
  )
    throw new Error("Invalid interval");
  const out = start.slice();
  if (!hz) return out;
  const v = field(hz);
  for (let i = 0; i < out.length; i += 2) {
    let x = out[i]!,
      y = out[i + 1]!;
    for (let t = 0; t < 2 * seconds; t++) {
      const u = ((x + 1) * width) / 2,
        w = ((y + 1) * width) / 2;
      const a = Math.min(width - 1, Math.floor(u)),
        b = Math.min(width - 1, Math.floor(w));
      const k = 2 * (b * (width + 1) + a),
        l = k + 2 * (width + 1);
      const fx = u - a,
        fy = w - b;
      x +=
        ((1 - fx) * v[k]! + fx * v[k + 2]!) * (1 - fy) +
        ((1 - fx) * v[l]! + fx * v[l + 2]!) * fy;
      y +=
        ((1 - fx) * v[k + 1]! + fx * v[k + 3]!) * (1 - fy) +
        ((1 - fx) * v[l + 1]! + fx * v[l + 3]!) * fy;
      const r2 = x * x + y * y;
      if (r2 > 1) {
        const r = Math.sqrt(r2);
        x /= r;
        y /= r;
      }
    }
    out[i] = x;
    out[i + 1] = y;
  }
  return out;
}
export function condition(start: Float64Array, history: readonly Drive[]) {
  return history.reduce((xy, hz) => evolve(xy, hz, hold), start);
}

const axes = 8;
export function project(xy: Float64Array) {
  const sorted = new Float64Array((xy.length / 2) * axes);
  for (let axis = 0; axis < axes; axis++) {
    const angle = (Math.PI * axis) / axes,
      c = Math.cos(angle),
      s = Math.sin(angle);
    const row = sorted.subarray((axis * xy.length) / 2, ((axis + 1) * xy.length) / 2);
    for (let i = 0; i < row.length; i++) row[i] = xy[2 * i]! * c + xy[2 * i + 1]! * s;
    row.sort();
  }
  return sorted;
}
// Mean one-dimensional empirical W1 over eight directions, in plate radii.
export function distance(left: Float64Array, right: Float64Array) {
  if (left.length === 0 || left.length !== right.length)
    throw new Error("Unmatched samples");
  let total = 0;
  for (let i = 0; i < left.length; i++) total += Math.abs(left[i]! - right[i]!);
  return total / left.length;
}
export function compareClouds(a: Float64Array[], b: Float64Array[]) {
  if (a.length !== b.length || a.length < 2) throw new Error("Missing replicates");
  const pairs = [];
  let within = 0,
    between = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = i + 1; j < a.length; j++) {
      // Exclude same-scatter pairs on BOTH sides of the contrast.
      const aa = distance(a[i]!, a[j]!),
        bb = distance(b[i]!, b[j]!);
      const ab = distance(a[i]!, b[j]!),
        ba = distance(b[i]!, a[j]!);
      pairs.push({ i, j, aa, bb, ab, ba });
      within += (aa + bb) / 2;
      between += (ab + ba) / 2;
    }
  within /= pairs.length;
  between /= pairs.length;
  return { between, within, excess: between - within, pairs };
}
export type Design = { seed: number; other: History; reset: boolean; probe: Tone };
export const initialDesign: Design = { seed: 1701, other: "B", reset: false, probe: 220 };
const count = 512,
  replicates = 6;
export function compareHistories(design: Design) {
  const { seed, other, reset, probe } = design;
  if (
    !Number.isInteger(seed) ||
    seed < 1 ||
    seed > 999999 ||
    !histories.includes(other) ||
    typeof reset !== "boolean" ||
    !tones.includes(probe)
  )
    throw new Error("Invalid design");
  const scores = sequences(seed);
  const seeds = Array.from({ length: replicates }, (_, i) => seed + i);
  const starts = seeds.map((s) => scatter(s, count));
  const prepare = (h: History) =>
    starts.map((s) => (reset ? s : condition(s, scores[h])));
  const a = prepare("A"),
    b = prepare(other);
  // Each probe branches from a snapshot. It cannot alter a later observation.
  const points = times.map((seconds) => {
    const at = (xy: Float64Array) => evolve(xy, 440, seconds);
    const left = a.map(at),
      right = b.map(at);
    const response = (xy: Float64Array) => {
      const next = evolve(xy, probe, hold);
      return project(next.map((value, i) => value - xy[i]!));
    };
    return {
      seconds,
      pattern: compareClouds(left.map(project), right.map(project)),
      motion: compareClouds(left.map(response), right.map(response)),
    };
  });
  return {
    schema: "palimpsest-toy/v1",
    source: "Simulated only. No physical observations or independent review.",
    design: { ...design },
    seeds,
    count,
    axes,
    interval: 0.5,
    conditioningSecondsPerDrive: hold,
    probeSeconds: hold,
    sequences: { A: [...scores.A, 440], comparison: [...scores[other], 440] },
    points,
  };
}
