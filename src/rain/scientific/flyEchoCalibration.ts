/**
 * ECHO's versioned, descriptive confidence audit. The legacy scoring and
 * evaluation report remain unchanged. This is confidence in the recorded
 * answer under scoreChanges' correctness rule, not a multiclass Brier score.
 */
import type { ScoredChange } from "./flyEcho.js";

export const ECHO_CALIBRATION_SCHEMA = "echo-confidence-audit/v2" as const;
export const ECHO_CALIBRATION_BINS = [0, 0.7, 0.9, 0.97, 1] as const;

export type ConfidenceObservation = Pick<
  ScoredChange,
  "condition" | "answered" | "probability" | "correct" | "latencyS"
>;

const ANSWERS = [
  "self",
  "external",
  "sensor",
  "self+external",
  "none",
  "missed",
] as const;

/** Validate even excluded observations, so malformed data cannot disappear. */
export function validateConfidenceObservation(value: unknown): ConfidenceObservation {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error("A confidence observation must be an object");
  const row = value as Record<string, unknown>;
  if (typeof row.condition !== "string" || !row.condition.trim())
    throw new Error("A confidence observation requires its condition");
  if (!ANSWERS.includes(row.answered as (typeof ANSWERS)[number]))
    throw new Error("A confidence observation has an invalid answer");
  if (typeof row.correct !== "boolean")
    throw new Error("A confidence observation requires boolean correctness");
  if (
    row.probability !== null &&
    (typeof row.probability !== "number" ||
      !Number.isFinite(row.probability) ||
      row.probability < 0 ||
      row.probability > 1)
  )
    throw new Error("Confidence must be null or a finite probability in [0, 1]");
  if (
    row.latencyS !== null &&
    (typeof row.latencyS !== "number" ||
      !Number.isFinite(row.latencyS) ||
      row.latencyS < 0)
  )
    throw new Error("A conclusion latency must be null or a finite nonnegative number");
  if (row.answered === "missed" && (row.probability !== null || row.latencyS !== null))
    throw new Error("A missed change cannot carry an invented conclusion or confidence");
  if (
    row.latencyS === null &&
    (row.probability !== null || !["none", "missed"].includes(String(row.answered)))
  )
    throw new Error("A missing conclusion cannot carry an answer or confidence");
  // scoreChanges can return answered=none for a completed explanation=none.
  // Its conclusion latency, not the label alone, distinguishes that from an open inquiry.
  return {
    condition: row.condition,
    answered: row.answered as ConfidenceObservation["answered"],
    probability: row.probability,
    correct: row.correct,
    latencyS: row.latencyS,
  };
}

const mean = (values: readonly number[]): number | null =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

/**
 * All arithmetic uses unrounded observations. [lo, hi) bins include 1 in the
 * final bin. Null metrics mean that no eligible observations exist, not zero
 * error. The signed gap is positive for overconfidence; bins reveal cancellation.
 */
export function summarizeEchoConfidence(observations: readonly ConfidenceObservation[]) {
  const all = observations.map(validateConfidenceObservation);
  const considered = all.filter((row) => row.condition !== "misleading_sense");
  const eligible = considered.filter(
    (row): row is ConfidenceObservation & { probability: number } =>
      row.probability !== null,
  );
  const accuracy = mean(eligible.map((row) => Number(row.correct)));
  const confidence = mean(eligible.map((row) => row.probability));
  const bins = ECHO_CALIBRATION_BINS.slice(0, -1).map((lo, i) => {
    const hi = ECHO_CALIBRATION_BINS[i + 1]!;
    const last = i === ECHO_CALIBRATION_BINS.length - 2;
    const rows = eligible.filter(
      (row) =>
        row.probability >= lo && (last ? row.probability <= hi : row.probability < hi),
    );
    const stated = mean(rows.map((row) => row.probability));
    const correct = mean(rows.map((row) => Number(row.correct)));
    return {
      lower: lo,
      upper: hi,
      upper_inclusive: last,
      n: rows.length,
      mean_confidence: stated,
      accuracy: correct,
      signed_gap: stated === null || correct === null ? null : stated - correct,
    };
  });
  return {
    schema: ECHO_CALIBRATION_SCHEMA,
    target: "correctness_under_scoreChanges_rule" as const,
    aggregation: "pooled_scored_changes" as const,
    counts: {
      total: all.length,
      excluded_misleading_sense: all.length - considered.length,
      considered: considered.length,
      eligible: eligible.length,
      missing_confidence: considered.length - eligible.length,
      missed: considered.filter((row) => row.answered === "missed").length,
      unconcluded: considered.filter(
        (row) => row.answered === "none" && row.latencyS === null,
      ).length,
      concluded_no_change: considered.filter(
        (row) => row.answered === "none" && row.latencyS !== null,
      ).length,
    },
    all_considered_accuracy: mean(considered.map((row) => Number(row.correct))),
    eligible_accuracy: accuracy,
    mean_confidence: confidence,
    signed_confidence_gap:
      confidence === null || accuracy === null ? null : confidence - accuracy,
    brier_score: mean(
      eligible.map((row) => (row.probability - Number(row.correct)) ** 2),
    ),
    expected_calibration_error: eligible.length
      ? bins.reduce(
          (sum, row) => sum + (row.n / eligible.length) * Math.abs(row.signed_gap ?? 0),
          0,
        )
      : null,
    bins,
  };
}

export type EchoConfidenceSummary = ReturnType<typeof summarizeEchoConfidence>;
