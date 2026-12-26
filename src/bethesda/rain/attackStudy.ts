/**
 * Jasmine's worksheet. Integrate a closed-form expression for one archived
 * system. No time-stepping, backend run, standing, persistence or new evidence.
 */
import { archiveIntact, episode } from "./commons";

type Oscillator = (typeof episode.held_out)[number]["oscillator"];
const gamma = (s: Oscillator) => s.damping / (2 * s.mass);
const omega0 = (s: Oscillator) => Math.sqrt(s.stiffness / s.mass);
const seconds = 10;
const intervals = 2048;
const tieFraction = 0.001;
export const attackMethod = Object.freeze({
  version: "rain-attack-worksheet/v1",
  seconds,
  intervals,
  tieFraction,
  grid: "One archived system. 13 ratios u = ω / √(k/m), 0.80 to 1.04 every 0.02. Lower u wins exact ties.",
  primary:
    "From rest at t = 0. Early force F cos(ωt). Late force F cos(ω(t − delay)) from t = 0. Drive phases agree at window opening but can differ at switch-on.",
  control:
    "Continuous uses the early trajectory at delay = 8/γ, γ = b/(2m), without phase alignment.",
  quadrature:
    "Ten-second RMS (m) by Simpson integration of the underdamped solution. Reported at 4096 intervals. maxDelta compares 2048 vs 4096 across all 39 RMS values. The archived template gives equal weight to 101 samples, including endpoints.",
  limits:
    "Grid winners only. Residual transient and finite-window phase can matter. A gap ≤ 0.1% flags a close runner-up. Mesh agreement measures sensitivity. It provides no error bound or confidence interval.",
});
const windows = ["early", "late", "continuous"] as const;
type Window = (typeof windows)[number];
type Row = { u: number } & Record<Window, number>;

// Particular response A cos(wt + phase) + B sin(wt + phase), plus the
// decaying homogeneous terms required by x(0) = x'(0) = 0. Neither the
// forcing nor the oscillator is switched off at the delayed window boundary.
function rms(s: Oscillator, w: number, start: number, phase: number) {
  const g = gamma(s);
  const natural2 = s.stiffness / s.mass;
  const wd = Math.sqrt(natural2 - g * g);
  const d = natural2 - w * w;
  const drag = 2 * g * w;
  const scale = s.force / s.mass / (d * d + drag * drag);
  const a = d * scale,
    b = drag * scale;
  const c = -(a * Math.cos(phase) + b * Math.sin(phase));
  const v = w * (b * Math.cos(phase) - a * Math.sin(phase));
  const h = (g * c - v) / wd;

  // Composite Simpson integration. Even nodes of the finer mesh give the
  // original mesh on exactly the same endpoints. Report the finer RMS.
  const weight = (i: number, n: number) => (i === 0 || i === n ? 1 : i % 2 ? 4 : 2);
  let fine = 0,
    coarse = 0;
  for (let i = 0; i <= 2 * intervals; i++) {
    const t = start + (seconds * i) / (2 * intervals);
    const angle = w * t + phase;
    const x =
      a * Math.cos(angle) +
      b * Math.sin(angle) +
      Math.exp(-g * t) * (c * Math.cos(wd * t) + h * Math.sin(wd * t));
    fine += weight(i, 2 * intervals) * x * x;
    if (i % 2 === 0) coarse += weight(i / 2, intervals) * x * x;
  }
  return {
    fine: Math.sqrt(fine / (6 * intervals)),
    coarse: Math.sqrt(coarse / (3 * intervals)),
  };
}

function peak(rows: Row[], key: Window) {
  const ranked = [...rows].sort((a, b) => b[key] - a[key] || a.u - b.u);
  const best = ranked[0]!,
    second = ranked[1]!;
  const gap = (best[key] - second[key]) / best[key];
  if (!Number.isFinite(gap)) throw new Error("No finite peak");
  return {
    u: best.u,
    rms: best[key],
    runnerUp: second.u,
    gap,
    nearTie: gap <= tieFraction,
    edge: best === rows[0] || best === rows.at(-1),
  };
}

export type AttackStudy = ReturnType<typeof attackStudy>;

export function attackStudy(index: number) {
  if (!Number.isInteger(index) || index < 0 || index >= episode.held_out.length)
    throw new RangeError("Select one archived oscillator");
  if (!archiveIntact(episode)) throw new Error("Archive check failed");
  const { oscillator: s, system_id } = episode.held_out[index]!;
  const delay = 8 / gamma(s);
  const rows: Row[] = [],
    coarse: Row[] = [];
  let maxDelta = 0;
  // Same 13 ratios as collaboration/episode.ts. No adaptive grid or search.
  for (let i = 0; i < 13; i++) {
    const u = (80 + i * 2) / 100;
    const w = u * omega0(s);
    const readings = {
      early: rms(s, w, 0, 0),
      late: rms(s, w, delay, -w * delay),
      continuous: rms(s, w, delay, 0),
    };
    for (const k of windows)
      maxDelta = Math.max(maxDelta, Math.abs(readings[k].fine - readings[k].coarse));
    const row = (mesh: "fine" | "coarse") => ({
      u,
      early: readings.early[mesh],
      late: readings.late[mesh],
      continuous: readings.continuous[mesh],
    });
    rows.push(row("fine"));
    coarse.push(row("coarse"));
  }
  const early = peak(rows, "early"),
    late = peak(rows, "late"),
    continuous = peak(rows, "continuous");
  const peaks = { early, late, continuous };
  return {
    index,
    system_id,
    oscillator: { ...s },
    seconds,
    delay,
    intervals,
    rows,
    ...peaks,
    shift: Number((late.u - early.u).toFixed(2)),
    phaseSensitive: late.u !== continuous.u,
    stable: windows.every((k) => peak(coarse, k).u === peaks[k].u),
    maxDelta,
    method: attackMethod,
  };
}
