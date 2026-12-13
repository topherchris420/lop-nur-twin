/** A read-only design over the existing observation grid. No simulator or registry authority. */
import type { Perspective } from "../../rain/meeting/perspectives.js";
import {
  EXPERIMENT_BOUNDS,
  METRIC_IDS,
  METRIC_LABELS,
  type MetricId,
} from "./contracts.js";
import type { observationAudit } from "./observationAudit.js";

export type Audit = NonNullable<ReturnType<typeof observationAudit>>;
type Grid = Pick<Audit, "seeds" | "primary" | "candidates">;
export type Channel = "primary" | "secondary";
export interface Probe {
  metric: MetricId;
  time: number;
  threshold: number;
  channel: Channel;
}
type Response = boolean | null;
export interface Pattern {
  primary: Response;
  secondary: Response;
}
export const FLOORS: Record<MetricId, number> = {
  cohort_mean_distance_m: 10,
  cohort_indoors: 3,
  pedestrians_near: 3,
  leaving: 3,
  sheltering: 3,
  watching: 3,
  vehicles_held: 1,
};

// Four testable response profiles, not four votes or claims of causation.
const rivals: {
  perspective: Perspective;
  claim: string;
  primary: boolean;
  secondary: boolean;
}[] = [
  {
    perspective: "James",
    claim: "The response is confined to the primary metric.",
    primary: true,
    secondary: false,
  },
  {
    perspective: "Jasmine",
    claim: "Neither channel crosses its measurement floor.",
    primary: false,
    secondary: false,
  },
  {
    perspective: "Luca",
    claim: "Only another metric shows a response.",
    primary: false,
    secondary: true,
  },
  {
    perspective: "Elena",
    claim: "The primary and another metric both respond.",
    primary: true,
    secondary: true,
  },
];
export const channels = ["primary", "secondary"] as const;
const crossed = (delta: number | null, threshold: number): Response =>
  delta === null || !Number.isFinite(delta) ? null : Math.abs(delta) >= threshold;

export function competition(
  seeds: readonly number[],
  observations: Pattern[],
  probes: Probe[],
) {
  return rivals.map((r) => {
    const supporting: number[] = [],
      contradicting: number[] = [],
      unknown: number[] = [];
    seeds.forEach((seed, i) => {
      const x = observations[i]!;
      const against = channels.some((c) => x[c] !== null && x[c] !== r[c]);
      (against
        ? contradicting
        : channels.some((c) => x[c] === null)
          ? unknown
          : supporting
      ).push(seed);
    });
    return {
      ...r,
      supporting,
      contradicting,
      unknown,
      definition:
        "Response means absolute treatment minus control reaches the specified floor at the sampled tick.",
      predictions: probes.map((p) => ({ ...p, expected: r[p.channel] })),
      assumption: "Paired initial states match. A sampled response may be transient.",
      uncertainty:
        "Unobserved times, other metrics and new seeds can change the pattern.",
      falsifier:
        "A matched pair on fresh seeds with any measured channel opposite its prediction.",
      status: contradicting.length
        ? supporting.length
          ? "contested"
          : "contradicted"
        : unknown.length
          ? "unresolved"
          : "consistent",
    };
  });
}

// One independent label per seed. A full-grid reference for evaluating a
// sparse screen: two adjacent above-floor samples in the SAME metric.
// Unknown cells never count as zeros, even in the negative class.
export function sustained(a: Grid): Pattern[] {
  return a.seeds.map((_, i) => {
    const result: Pattern = { primary: false, secondary: false };
    for (const m of METRIC_IDS) {
      const channel = m === a.primary ? "primary" : "secondary";
      let last = false;
      for (const row of a.candidates) {
        if (row.metric !== METRIC_LABELS[m]) continue;
        const hit = crossed(row.deltas[i]!, FLOORS[m]);
        if (hit && last) result[channel] = true;
        if (hit === null && result[channel] !== true) result[channel] = null;
        last = hit === true;
      }
    }
    return result;
  });
}

export function observe(a: Grid, probes: Probe[]) {
  const rows = probes.map((p) => {
    const row = a.candidates.find(
      (c) => c.metric === METRIC_LABELS[p.metric] && c.time === p.time,
    );
    if (
      !row ||
      row.deltas.length !== a.seeds.length ||
      p.threshold !== FLOORS[p.metric] ||
      p.channel !== (p.metric === a.primary ? "primary" : "secondary")
    )
      throw new Error("Probe outside observation grid");
    return { ...p, deltas: row.deltas };
  });
  const patterns = a.seeds.map((_, i) => {
    const pair: Pattern = { primary: null, secondary: null };
    for (const p of rows) pair[p.channel] = crossed(p.deltas[i]!, p.threshold);
    return pair;
  });
  return { rows, patterns };
}

/** Exact over single probes and primary × secondary pairs. First maximize
 * separated rival pairs, then maximize training agreement, then minimize delay.
 * All accepted designs must have complete observations on every training seed. */
export function optimize(a: Grid, budget: number) {
  if (
    ![1, 2].includes(budget) ||
    a.seeds.length < 2 ||
    a.seeds.length > 5 ||
    new Set(a.seeds).size !== a.seeds.length ||
    !a.seeds.every(Number.isSafeInteger) ||
    a.candidates.length > 210
  )
    throw new Error("Invalid schedule budget or training panel");
  if (
    !a.candidates.length ||
    a.candidates.length % METRIC_IDS.length ||
    a.candidates.some(
      (row, i) =>
        row.metric !== METRIC_LABELS[METRIC_IDS[i % METRIC_IDS.length]!] ||
        row.time !==
          (1 + Math.floor(i / METRIC_IDS.length)) * EXPERIMENT_BOUNDS.sampleInterval ||
        row.deltas.length !== a.seeds.length,
    )
  )
    throw new Error("Incomplete or out-of-order grid");
  const target = sustained(a);
  const probes: Probe[] = [];
  for (const row of a.candidates) {
    const metric = METRIC_IDS.find((m) => METRIC_LABELS[m] === row.metric);
    if (
      !metric ||
      !Number.isSafeInteger(row.time) ||
      row.time <= 0 ||
      probes.some((p) => p.metric === metric && p.time === row.time)
    )
      throw new Error("Invalid grid");
    if (
      row.deltas.length !== a.seeds.length ||
      row.deltas.some((v) => v === null || !Number.isFinite(v))
    )
      continue;
    probes.push({
      metric,
      time: row.time,
      channel: metric === a.primary ? "primary" : "secondary",
      threshold: FLOORS[metric],
    });
  }
  if (!probes.some((p) => p.channel === "primary")) return null;
  const scores = [];
  for (const p of probes) {
    const alternatives: Probe[][] = [[p]];
    if (budget === 2 && p.channel === "primary")
      for (const other of probes)
        if (other.channel === "secondary") alternatives.push([p, other]);
    for (const schedule of alternatives) {
      const { patterns } = observe(a, schedule);
      let errors = 0,
        correct = 0;
      for (const [i, x] of patterns.entries())
        for (const c of channels) {
          const truth = target[i]![c];
          if (truth === null || x[c] === null) continue;
          if (x[c] === truth) correct++;
          else errors++;
        }
      const separated = rivals.reduce(
        (total, r, j) =>
          total +
          rivals
            .slice(j + 1)
            .filter((s) => schedule.some((k) => r[k.channel] !== s[k.channel])).length,
        0,
      );
      scores.push({
        probes: schedule,
        correct,
        errors,
        separated,
        latency: Math.max(...schedule.map((k) => k.time)),
      });
    }
  }
  scores.sort(
    (a, b) =>
      b.separated - a.separated ||
      b.correct - b.errors - (a.correct - a.errors) ||
      a.latency - b.latency,
  );
  const winner = scores[0]!;
  const training = observe(a, winner.probes);
  return {
    ...winner,
    training,
    considered: scores.length,
    alternatives: scores
      .filter((s) => s.probes.some((p, i) => p.metric !== winner.probes[i]?.metric))
      .slice(0, 3),
    rivals: competition(a.seeds, training.patterns, winner.probes),
    objective:
      "Separate the most response profiles, maximize correct minus incorrect known training channels, then finish earliest. Exact ties use grid order.",
  };
}
