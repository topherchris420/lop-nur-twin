import type { EpisodeRecords } from "./episodeRecords.js";
import {
  MAX_EPISODE_RECORDS,
  type DecisionRecord,
  type ValidationStatus,
} from "./records.js";
import { disjointWindows, type WindowSpan } from "./windows.js";

/**
 * Read-only navigation over an already validated episode. This is an original
 * implementation of ordinary quartile filtering, informed by inspecting the
 * behaviour of SRI's IxDRL. It imports no IxDRL code or runtime dependency.
 *
 * The thresholds below are browsing choices, not experiment criteria,
 * significance tests, success scores, or confidence in a decision. A latency
 * highlight means only that the recorded latency passed these explicit rules.
 * Recorded validation statuses and raw outcome windows are a separate kind of
 * evidence; neither is an explanation of why a decision was made.
 */

export interface HighlightPolicy {
  iqrMultiplier: number;
  minimumSamples: number;
  /** Absolute latency floor, in wall milliseconds. */
  minimumLatencyMs: number;
  /** A latency must exceed the episode median by more than this many ms. */
  minimumDeltaMs: number;
  /** Keep the strongest latency per field in each fixed simulation-time bucket. */
  bucketSeconds: number;
}

export const DEFAULT_HIGHLIGHT_POLICY: Readonly<HighlightPolicy> = Object.freeze({
  iqrMultiplier: 1.5,
  minimumSamples: 8,
  minimumLatencyMs: 500,
  minimumDeltaMs: 100,
  bucketSeconds: 10,
});

export type LatencyField = "accounting.wallLatencyMs" | "accounting.providerLatencyMs";

export interface MetricBaseline {
  sampleCount: number;
  median: number;
  q1: number;
  q3: number;
  upperFence: number;
}

export interface MetricSummary {
  /** Record-local episode identity; older files can omit the outer header. */
  episodeId: string;
  field: LatencyField;
  sampleCount: number;
  missingCount: number;
  invalidCount: number;
  /** Null when too few finite, non-negative values were recorded. */
  baseline: MetricBaseline | null;
  /** Passed the numeric rules, before time-bucket thinning. */
  eligibleCount: number;
  /** Eligible values without a usable simulation-time anchor, not selected. */
  unlocatedCount: number;
  selectedCount: number;
}

export interface HighlightWindow {
  /** Actual observed interval, not the requested outcome-window length. */
  startS: number;
  endS: number;
  complete: boolean;
}

interface HighlightReference {
  id: string;
  episodeId: string;
  sequence: number;
  /** The record's existing hash, not a new integrity or authorship claim. */
  observationHash: string;
  /** Navigation anchor only; an outcome fact has no inferred event timestamp. */
  atSim: number | null;
  timeSource: "execution.actionStart" | "acceptedAtSim" | null;
  /** Present only for a recorded outcome with an observed interval. */
  window: HighlightWindow | null;
  label: string;
}

export interface MetricHighlight extends HighlightReference {
  kind: "metric-extreme";
  field: LatencyField;
  value: number;
  unit: "ms";
  baseline: MetricBaseline;
  /** A selection bucket, not an observed outcome interval. */
  bucket: { startS: number; endS: number };
}

export interface StatusHighlight extends HighlightReference {
  kind: "recorded-status";
  field: "validation.status";
  value: Exclude<ValidationStatus, "executed">;
}

export interface OutcomeHighlight extends HighlightReference {
  kind: "recorded-outcome";
  field: "outcome.damageTaken" | "outcome.kills" | "outcome.died";
  value: number | boolean;
}

export type DecisionHighlight = MetricHighlight | StatusHighlight | OutcomeHighlight;

export interface DecisionHighlights {
  policy: HighlightPolicy;
  items: DecisionHighlight[];
  metrics: MetricSummary[];
  outcomes: {
    observedWindowCount: number;
    /** Windows chosen by time alone, before inspecting any outcome values. */
    disjointWindowCount: number;
    /** Chosen windows containing at least one of the displayed raw facts. */
    selectedWindowCount: number;
  };
}

const LATENCY_FIELDS: readonly LatencyField[] = [
  "accounting.wallLatencyMs",
  "accounting.providerLatencyMs",
];
const STATUS_LABELS: Record<Exclude<ValidationStatus, "executed">, string> = {
  executed_illegal: "Recorded status: executed with an illegal choice",
  rejected_stale: "Recorded status: rejected as stale",
  superseded: "Recorded status: superseded",
  not_executed: "Recorded status: not executed",
};

/** Same scale as the episode reader's generous limits; these are bounds only. */
const MAX_POLICY_MS = 3_600_000;
const MAX_SIM_SECONDS = 1_000_000;

function checkedPolicy(options: Partial<HighlightPolicy>): HighlightPolicy {
  const policy = { ...DEFAULT_HIGHLIGHT_POLICY, ...options };
  const bounded = (name: keyof HighlightPolicy, low: number, high: number): void => {
    const value = policy[name];
    if (!Number.isFinite(value) || value < low || value > high) {
      throw new RangeError(`${name} must be finite and between ${low} and ${high}`);
    }
  };
  bounded("iqrMultiplier", 0, 10);
  bounded("minimumSamples", 4, MAX_EPISODE_RECORDS);
  bounded("minimumLatencyMs", 0, MAX_POLICY_MS);
  bounded("minimumDeltaMs", Number.EPSILON, MAX_POLICY_MS);
  bounded("bucketSeconds", 0.001, MAX_SIM_SECONDS);
  if (!Number.isInteger(policy.minimumSamples)) {
    throw new RangeError("minimumSamples must be an integer");
  }
  return policy;
}

function nonnegativeFinite(value: number | null): value is number {
  return value !== null && Number.isFinite(value) && value >= 0;
}

function usableTime(value: number | null): value is number {
  return nonnegativeFinite(value) && value <= MAX_SIM_SECONDS;
}

/** Linear interpolation at (n - 1) p, with a fresh sorted array from the caller. */
function quantile(sorted: readonly number[], p: number): number {
  const rank = (sorted.length - 1) * p;
  const lower = Math.floor(rank);
  const a = sorted[lower]!;
  const b = sorted[Math.ceil(rank)]!;
  return a + (b - a) * (rank - lower);
}

function baselineOf(values: number[], policy: HighlightPolicy): MetricBaseline | null {
  if (values.length < policy.minimumSamples) return null;
  values.sort((a, b) => a - b);
  const q1 = quantile(values, 0.25);
  const q3 = quantile(values, 0.75);
  return {
    sampleCount: values.length,
    median: quantile(values, 0.5),
    q1,
    q3,
    // A finite maximum still excludes every possible finite observation if
    // an unvalidated caller supplies values large enough to overflow a fence.
    upperFence: Math.min(Number.MAX_VALUE, q3 + policy.iqrMultiplier * (q3 - q1)),
  };
}

function anchorOf(r: DecisionRecord): Pick<HighlightReference, "atSim" | "timeSource"> {
  if (usableTime(r.execution.actionStart)) {
    return { atSim: r.execution.actionStart, timeSource: "execution.actionStart" };
  }
  if (usableTime(r.acceptedAtSim)) {
    return { atSim: r.acceptedAtSim, timeSource: "acceptedAtSim" };
  }
  return { atSim: null, timeSource: null };
}

function referenceOf(
  r: DecisionRecord,
  kind: DecisionHighlight["kind"],
  field: DecisionHighlight["field"],
  label: string,
  window: HighlightWindow | null = null,
): HighlightReference {
  return {
    id: `${r.episodeId}:${r.sequence}:${kind}:${field}`,
    episodeId: r.episodeId,
    sequence: r.sequence,
    observationHash: r.observationHash,
    ...anchorOf(r),
    window,
    label,
  };
}

function latencyOf(r: DecisionRecord, field: LatencyField): number | null {
  return field === "accounting.wallLatencyMs"
    ? r.accounting.wallLatencyMs
    : r.accounting.providerLatencyMs;
}

function metricHighlights(
  records: readonly DecisionRecord[],
  episodeId: string,
  field: LatencyField,
  policy: HighlightPolicy,
): { items: MetricHighlight[]; summary: MetricSummary } {
  const values: number[] = [];
  let missingCount = 0;
  let invalidCount = 0;
  for (const r of records) {
    const value = latencyOf(r, field);
    if (value === null) missingCount += 1;
    else if (nonnegativeFinite(value)) values.push(value);
    else invalidCount += 1;
  }
  const baseline = baselineOf(values, policy);
  const summary: MetricSummary = {
    episodeId,
    field,
    sampleCount: values.length,
    missingCount,
    invalidCount,
    baseline,
    eligibleCount: 0,
    unlocatedCount: 0,
    selectedCount: 0,
  };
  const buckets = new Map<number, MetricHighlight>();
  if (baseline) {
    for (const r of records) {
      const value = latencyOf(r, field);
      if (
        !nonnegativeFinite(value) ||
        value <= baseline.upperFence ||
        value < policy.minimumLatencyMs ||
        value - baseline.median <= policy.minimumDeltaMs
      )
        continue;
      summary.eligibleCount += 1;
      const anchor = anchorOf(r);
      if (anchor.atSim === null) {
        summary.unlocatedCount += 1;
        continue;
      }
      const index = Math.floor(anchor.atSim / policy.bucketSeconds);
      const existing = buckets.get(index);
      // Records are sequence-sorted, so equal values retain the earliest one.
      if (existing && existing.value >= value) continue;
      buckets.set(index, {
        ...referenceOf(
          r,
          "metric-extreme",
          field,
          field === "accounting.wallLatencyMs"
            ? "Unusually high recorded browser latency"
            : "Unusually high recorded provider latency",
        ),
        kind: "metric-extreme",
        field,
        value,
        unit: "ms",
        baseline,
        bucket: {
          startS: index * policy.bucketSeconds,
          endS: (index + 1) * policy.bucketSeconds,
        },
      });
    }
  }
  const items = [...buckets.values()];
  summary.selectedCount = items.length;
  return { items, summary };
}

function observedWindow(r: DecisionRecord): HighlightWindow | null {
  const outcome = r.outcome;
  if (!outcome || !usableTime(r.execution.actionStart) || !usableTime(outcome.elapsedS))
    return null;
  return {
    startS: r.execution.actionStart,
    endS: r.execution.actionStart + outcome.elapsedS,
    complete: outcome.complete,
  };
}

/**
 * All baselines use a whole record-local episode and one latency field at a
 * time; table filters do not redefine what is unusual. Older accepted files
 * can omit or disagree with the outer episode header. The records' own episode
 * identities keep their baselines and clocks separate. Missing stays missing.
 *
 * Outcome facts are inspected only after selecting disjoint observed windows
 * by time alone (the same rule as the existing trace table). This subset does
 * not promise complete event coverage. Its counts are returned for display;
 * no event time, unique-event count or causal attribution is inferred. Request
 * failures have no recorded simulation timestamp or observation hash, so they
 * remain in the existing failure view rather than acquiring invented anchors.
 */
export function selectDecisionHighlights(
  episode: EpisodeRecords,
  options: Partial<HighlightPolicy> = {},
): DecisionHighlights {
  const policy = checkedPolicy(options);
  if (episode.decisions.length > MAX_EPISODE_RECORDS) {
    throw new RangeError("highlight input exceeds the episode record limit");
  }
  const sequences = new Set<number>();
  for (const r of episode.decisions) {
    if (
      !Number.isSafeInteger(r.sequence) ||
      r.sequence < 0 ||
      sequences.has(r.sequence)
    ) {
      throw new TypeError("highlight input requires unique non-negative safe sequences");
    }
    sequences.add(r.sequence);
  }
  const records = [...episode.decisions].sort((a, b) => a.sequence - b.sequence);
  const cohorts = new Map<string, DecisionRecord[]>();
  for (const r of records) {
    const cohort = cohorts.get(r.episodeId);
    if (cohort) cohort.push(r);
    else cohorts.set(r.episodeId, [r]);
  }
  if (cohorts.size === 0) cohorts.set(episode.episodeId, []);
  const items: DecisionHighlight[] = [];
  const metrics: MetricSummary[] = [];
  for (const [episodeId, cohort] of cohorts) {
    for (const field of LATENCY_FIELDS) {
      const selected = metricHighlights(cohort, episodeId, field, policy);
      items.push(...selected.items);
      metrics.push(selected.summary);
    }
  }

  const windows = new Map<number, HighlightWindow>();
  const spansByEpisode = new Map<string, WindowSpan[]>();
  for (const r of records) {
    const status = r.validation.status;
    if (status !== "executed") {
      items.push({
        ...referenceOf(r, "recorded-status", "validation.status", STATUS_LABELS[status]),
        kind: "recorded-status",
        field: "validation.status",
        value: status,
      });
    }
    const window = observedWindow(r);
    if (window) {
      windows.set(r.sequence, window);
      const spans = spansByEpisode.get(r.episodeId) ?? [];
      spans.push({ sequence: r.sequence, start: window.startS, end: window.endS });
      spansByEpisode.set(r.episodeId, spans);
    }
  }
  const disjoint = new Set<number>();
  for (const spans of spansByEpisode.values()) {
    spans.sort((a, b) => a.start - b.start || a.sequence - b.sequence);
    for (const sequence of disjointWindows(spans)) disjoint.add(sequence);
  }
  let selectedWindowCount = 0;
  for (const r of records) {
    const window = windows.get(r.sequence);
    if (!disjoint.has(r.sequence) || !window || !r.outcome) continue;
    const startCount = items.length;
    const add = (
      field: OutcomeHighlight["field"],
      value: number | boolean,
      label: string,
    ) => {
      items.push({
        ...referenceOf(r, "recorded-outcome", field, label, window),
        kind: "recorded-outcome",
        field,
        value,
      });
    };
    if (nonnegativeFinite(r.outcome.damageTaken) && r.outcome.damageTaken > 0) {
      add(
        "outcome.damageTaken",
        r.outcome.damageTaken,
        "Recorded damage in the observed window",
      );
    }
    if (nonnegativeFinite(r.outcome.kills) && r.outcome.kills > 0) {
      add("outcome.kills", r.outcome.kills, "Recorded kills in the observed window");
    }
    if (r.outcome.died === true) {
      add("outcome.died", true, "Recorded death in the observed window");
    }
    if (items.length > startCount) selectedWindowCount += 1;
  }
  items.sort(
    (a, b) =>
      a.sequence - b.sequence ||
      (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0) ||
      (a.field < b.field ? -1 : a.field > b.field ? 1 : 0),
  );
  return {
    policy,
    items,
    metrics,
    outcomes: {
      observedWindowCount: windows.size,
      disjointWindowCount: disjoint.size,
      selectedWindowCount,
    },
  };
}
