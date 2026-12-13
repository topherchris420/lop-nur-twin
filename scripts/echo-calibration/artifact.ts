/** Offline arithmetic and validation for the versioned ECHO confidence export. */
import {
  summarizeEchoConfidence,
  validateConfidenceObservation,
  type EchoConfidenceSummary,
} from "../../src/rain/scientific/flyEchoCalibration.js";
import {
  deriveEcho,
  drawEchoSchedule,
  scoreChanges,
  type ScoredChange,
} from "../../src/rain/scientific/flyEcho.js";
import { cellBlock } from "../../src/rain/scientific/flyEchoReport.js";
import { mulberry32 } from "../../src/lib/noise.js";
import { canonicalJson } from "../../src/rain/sha256.js";

export const EVENTS_SCHEMA = "echo-confidence-events/v2" as const;
export const MANIFEST_SCHEMA = "echo-confidence-manifest/v2" as const;
export const REFERENCE_PATH = "docs/benchmarks/fly-echo/report.json";
export const AUDIT_CELLS = ["development", "held-out"] as const;
export const AUDIT_ARMS = ["full", "motion_gated", "no_metacognition"] as const;
export type AuditCell = (typeof AUDIT_CELLS)[number];
export type AuditArm = (typeof AUDIT_ARMS)[number];

export interface AuditTrial {
  cell: AuditCell;
  arm: AuditArm;
  seed: number;
  state_hash: string;
  legacy_metrics: Record<string, number | null>;
  changes: ScoredChange[];
}

export interface AuditEvents {
  schema: typeof EVENTS_SCHEMA;
  evidence_class: "simulated";
  analysis: "retrospective_diagnostic_replay";
  reference: { path: typeof REFERENCE_PATH; sha256: string };
  source: {
    commit: string;
    runtime: string;
    platform: string;
    fly: string;
    echo: string;
    files: Record<string, string>;
  };
  selection: { cells: AuditCell[]; arms: AuditArm[]; seeds_per_cell: number };
  trials: AuditTrial[];
}

const object = (value: unknown, name: string): Record<string, unknown> => {
  if (value === null || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${name} must be an object`);
  return value as Record<string, unknown>;
};
const hash = (value: unknown, name: string, length = 64): string => {
  if (typeof value !== "string" || !new RegExp(`^[a-f0-9]{${length}}$`).test(value))
    throw new Error(`${name} must be a ${length}-character lowercase hex digest`);
  return value;
};
const text = (value: unknown, name: string): string => {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${name} is missing`);
  return value;
};
const choices = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  name: string,
): T[] => {
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some((item) => !allowed.includes(item as T)) ||
    new Set(value).size !== value.length
  )
    throw new Error(`${name} must contain distinct supported values`);
  return value as T[];
};

/** Closed run selection and explicit event validation, with no coercion. */
export function parseAuditEvents(value: unknown): AuditEvents {
  const input = object(value, "events");
  if (
    input.schema !== EVENTS_SCHEMA ||
    input.evidence_class !== "simulated" ||
    input.analysis !== "retrospective_diagnostic_replay"
  )
    throw new Error("Unsupported confidence event schema or evidence class");
  const reference = object(input.reference, "reference");
  if (reference.path !== REFERENCE_PATH) throw new Error("Unexpected reference report");
  hash(reference.sha256, "reference.sha256");
  const source = object(input.source, "source");
  hash(source.commit, "source.commit", 40);
  for (const field of ["runtime", "platform", "fly", "echo"])
    text(source[field], `source.${field}`);
  const sources = object(source.files, "source.files");
  if (!Object.keys(sources).length) throw new Error("Source files are missing");
  for (const [path, digest] of Object.entries(sources)) {
    if (!path.startsWith("src/") && !path.startsWith("scripts/") && path !== "bun.lock")
      throw new Error("Source files must be repository code paths");
    if (path.split("/").some((part) => part === ".." || !part) || path.includes("\\"))
      throw new Error("Unsafe source path");
    hash(digest, `source.files.${path}`);
  }
  const selection = object(input.selection, "selection");
  const cells = choices(selection.cells, AUDIT_CELLS, "cells");
  const arms = choices(selection.arms, AUDIT_ARMS, "arms");
  if (
    !Number.isInteger(selection.seeds_per_cell) ||
    Number(selection.seeds_per_cell) < 1 ||
    Number(selection.seeds_per_cell) > 24
  )
    throw new Error("seeds_per_cell must be an integer from 1 to 24");
  if (!Array.isArray(input.trials)) throw new Error("trials must be an array");
  const seen = new Set<string>();
  const cause = ["self", "external", "sensor", "self+external", "environment"];
  for (const value of input.trials) {
    const trial = object(value, "trial");
    if (!cells.includes(trial.cell as AuditCell) || !arms.includes(trial.arm as AuditArm))
      throw new Error("Trial is outside the declared selection");
    if (
      !Number.isInteger(trial.seed) ||
      Number(trial.seed) < 0 ||
      Number(trial.seed) > 0xffffffff
    )
      throw new Error("Trial seed must be a uint32");
    const id = `${String(trial.cell)}/${String(trial.arm)}/${String(trial.seed)}`;
    if (seen.has(id)) throw new Error(`Duplicate trial ${id}`);
    seen.add(id);
    hash(trial.state_hash, "trial.state_hash", 16);
    const legacy = object(trial.legacy_metrics, "legacy_metrics");
    if (!Object.keys(legacy).length) throw new Error("legacy_metrics is empty");
    for (const metric of Object.values(legacy))
      if (metric !== null && (typeof metric !== "number" || !Number.isFinite(metric)))
        throw new Error("Invalid legacy metric");
    if (!Array.isArray(trial.changes)) throw new Error("changes must be an array");
    // Rebuild only the seeded experiment schedule, never a fly or its states.
    // This inexpensive check fixes the exact event population, identity and order.
    const block = cellBlock("attribution", trial.cell as AuditCell);
    const expected = scoreChanges(
      drawEchoSchedule(
        block.echo!,
        block.duration_s,
        mulberry32(deriveEcho(trial.seed as number, 0x617474, 2)),
      ),
      [],
    );
    if (trial.changes.length !== expected.length)
      throw new Error("Scored change count differs from the seeded protocol schedule");
    const changesSeen = new Set<string>();
    for (const [index, value] of trial.changes.entries()) {
      validateConfidenceObservation(value);
      const change = object(value, "change");
      if (
        !cause.includes(String(change.cause)) ||
        !["onset", "offset"].includes(String(change.edge))
      )
        throw new Error("Invalid scored change cause or edge");
      if (typeof change.at !== "number" || !Number.isFinite(change.at) || change.at < 0)
        throw new Error("Invalid change time");
      const identity = [change.condition, change.cause, change.edge, change.at];
      const key = canonicalJson(identity);
      if (changesSeen.has(key)) throw new Error("Duplicate scored change identity");
      changesSeen.add(key);
      const scheduled = expected[index]!;
      if (
        key !==
        canonicalJson([
          scheduled.condition,
          scheduled.cause,
          scheduled.edge,
          scheduled.at,
        ])
      )
        throw new Error(
          "Scored change identity or order differs from the seeded protocol schedule",
        );
      const blamesSelf =
        change.answered === "self" || change.answered === "self+external";
      const correct =
        change.cause === "environment" ? !blamesSelf : change.answered === change.cause;
      if (change.correct !== correct)
        throw new Error(
          "Recorded correctness disagrees with the unchanged scoreChanges rule",
        );
    }
  }
  if (
    input.trials.length !==
    cells.length * arms.length * Number(selection.seeds_per_cell)
  )
    throw new Error("Trial count does not match the declared design");
  return input as unknown as AuditEvents;
}

export interface ArchiveTrial {
  cell: string;
  arm: string;
  seed: number;
  hash: string;
  metrics: Record<string, number | null>;
}

export interface LegacyReliability {
  rows: { bin: number[]; n: number; stated: number | null; accuracy: number | null }[];
  expected_calibration_error: number | null;
}

const rounded = (value: number | null) =>
  value === null ? null : Number(value.toPrecision(4));

/** The legacy order of rounding, solely for comparison with the untouched archive. */
function legacyReliability(confidence: EchoConfidenceSummary): LegacyReliability {
  const rows = confidence.bins.map((bin) => ({
    bin: [bin.lower, bin.upper],
    n: bin.n,
    stated: rounded(bin.mean_confidence),
    accuracy: rounded(bin.accuracy),
  }));
  return {
    rows,
    expected_calibration_error: confidence.counts.eligible
      ? rounded(
          rows.reduce(
            (sum, row) =>
              sum +
              (row.n / confidence.counts.eligible) *
                Math.abs((row.stated ?? 0) - (row.accuracy ?? 0)),
            0,
          ),
        )
      : null,
  };
}

/** Recompute metrics and archive agreement; never trust a stored verdict. */
export function deriveAuditReport(
  events: AuditEvents,
  archive: readonly ArchiveTrial[],
  archivedReliability: Readonly<Record<string, LegacyReliability>>,
) {
  const checked = parseAuditEvents(events);
  const perTrial = checked.trials.map((trial) => {
    const reference = archive.find(
      (row) =>
        row.cell === trial.cell && row.arm === trial.arm && row.seed === trial.seed,
    );
    if (!reference)
      throw new Error("Trial has no corresponding archived evaluation seed");
    const confidence = summarizeEchoConfidence(trial.changes);
    if (
      trial.legacy_metrics.attribution_accuracy !==
        rounded(confidence.all_considered_accuracy) ||
      trial.legacy_metrics.attribution_brier !== rounded(confidence.brier_score) ||
      trial.legacy_metrics.missed_changes !== confidence.counts.missed
    )
      throw new Error("Recorded confidence events disagree with their legacy metrics");
    return {
      cell: trial.cell,
      arm: trial.arm,
      seed: trial.seed,
      archive_state_matches: reference.hash === trial.state_hash,
      archive_legacy_metrics_match:
        canonicalJson(reference.metrics) === canonicalJson(trial.legacy_metrics),
      confidence,
    };
  });
  const groups = checked.selection.cells.flatMap((cell) =>
    checked.selection.arms.map((arm) => {
      const trials = checked.trials.filter((row) => row.cell === cell && row.arm === arm);
      if (trials.length !== checked.selection.seeds_per_cell)
        throw new Error("A selected cell is missing trials");
      const seeds = trials.map((row) => row.seed).sort((a, b) => a - b);
      const paired = checked.trials
        .filter((row) => row.cell === cell && row.arm === checked.selection.arms[0])
        .map((row) => row.seed)
        .sort((a, b) => a - b);
      if (canonicalJson(seeds) !== canonicalJson(paired))
        throw new Error("Arms must use paired seed sets");
      const confidence = summarizeEchoConfidence(trials.flatMap((row) => row.changes));
      const legacy = legacyReliability(confidence);
      const archived =
        checked.selection.seeds_per_cell === 24
          ? archivedReliability[`${cell}/${arm}`]
          : null;
      if (archived === undefined) throw new Error("Missing archived reliability group");
      return {
        cell,
        arm,
        seeds,
        confidence,
        legacy_reliability: {
          recomputed: legacy,
          archived,
          matches:
            archived === null ? null : canonicalJson(legacy) === canonicalJson(archived),
          comparison:
            archived === null
              ? "not_applicable_to_seed_subset"
              : "complete_archived_seed_domain",
        },
      };
    }),
  );
  return {
    schema: "echo-confidence-report/v2" as const,
    evidence_class: checked.evidence_class,
    analysis: checked.analysis,
    reference: checked.reference,
    source: checked.source,
    selection: checked.selection,
    archive_agreement: {
      trials: perTrial.length,
      matching_states: perTrial.filter((row) => row.archive_state_matches).length,
      matching_legacy_metrics: perTrial.filter((row) => row.archive_legacy_metrics_match)
        .length,
      compared_reliability_groups: groups.filter(
        (row) => row.legacy_reliability.matches !== null,
      ).length,
      matching_reliability_groups: groups.filter(
        (row) => row.legacy_reliability.matches === true,
      ).length,
      all_match:
        perTrial.every(
          (row) => row.archive_state_matches && row.archive_legacy_metrics_match,
        ) && groups.every((row) => row.legacy_reliability.matches !== false),
    },
    groups,
    per_trial: perTrial,
    limitations: [
      "Retrospective simulator diagnostics on already examined evaluation seeds; not a new confirmatory experiment.",
      "The reference is fly-echo/report.json, not the registered ECHO-02 run with accuracy 0.919 versus 0.537.",
      "Brier scores confidence in correctness under the existing attribution rule, not a full multiclass probability vector.",
      "Misleading-sense events are excluded. Missing confidence is never imputed; accuracy and confidence metrics expose their different denominators.",
      "The legacy rule can count a missed obstacle as correct because it did not blame the body. That scoring rule is unchanged.",
      "A completed no-change explanation may have confidence. It is counted separately from an inquiry without a conclusion, using the recorded conclusion latency.",
      "Pooled changes within a seed are dependent. These descriptive metrics have no independence-based significance claim or confidence interval.",
      "ECE is bin-dependent and unsigned. The signed gap can cancel between bins; inspect the bin counts and signed gaps.",
      "A manifest detects changes relative to its recorded hashes. It is not a signature or proof of authorship; replay-check tests the recorded events against the current pinned code.",
    ],
  };
}

export type AuditReport = ReturnType<typeof deriveAuditReport>;

export function renderAuditReport(report: AuditReport): string {
  const number = (value: number | null) =>
    value === null ? "undefined" : value.toFixed(6);
  const lines = [
    "# ECHO confidence audit",
    "",
    "Retrospective, simulated diagnostics. The original evaluation and registered results are unchanged.",
    "",
    `Reference: \`${report.reference.path}\`, SHA-256 \`${report.reference.sha256}\`.`,
    "",
    `Replay source: \`${report.source.commit}\`; ${report.source.fly}, ${report.source.echo}; ${report.source.runtime} on ${report.source.platform}.`,
    "",
    `Archive comparison: ${report.archive_agreement.matching_states}/${report.archive_agreement.trials} state hashes and ${report.archive_agreement.matching_legacy_metrics}/${report.archive_agreement.trials} legacy metric sets match.`,
    `**Archive gate: ${report.archive_agreement.all_match ? "PASSED" : "FAILED — exact archived replay remains unresolved"}.**`,
    `Legacy reliability comparison: ${report.archive_agreement.matching_reliability_groups}/${report.archive_agreement.compared_reliability_groups} complete seed groups match, including the original rounding before ECE. Seed subsets do not claim group-level parity.`,
    "",
    "## Comparable confidence populations",
    "",
    "Confidence, eligible accuracy, Brier, ECE and signed gap use the same events. Positive signed gap means overconfidence under the recorded scoring rule. JSON retains unrounded values; this table rounds only for display.",
    "",
    "| Cell / arm | Eligible / considered | Missing | Excluded | Missed | Unconcluded / no-change conclusions | Accuracy (all / eligible) | Confidence | Brier | ECE | Signed gap |",
    "| :-- | --: | --: | --: | --: | :-- | :-- | --: | --: | --: | --: |",
  ];
  for (const { cell, arm, confidence: s } of report.groups) {
    lines.push(
      `| ${cell} / ${arm} | ${s.counts.eligible} / ${s.counts.considered} | ${s.counts.missing_confidence} | ${s.counts.excluded_misleading_sense} | ${s.counts.missed} | ${s.counts.unconcluded} / ${s.counts.concluded_no_change} | ${number(s.all_considered_accuracy)} / ${number(s.eligible_accuracy)} | ${number(s.mean_confidence)} | ${number(s.brier_score)} | ${number(s.expected_calibration_error)} | ${number(s.signed_confidence_gap)} |`,
    );
  }
  lines.push(
    "",
    "## Legacy and full-precision ECE",
    "",
    "The legacy ECE rounds each bin's mean confidence and accuracy to four significant figures before aggregation, then rounds the result. The audit aggregates unrounded values. Both are retained for a direct comparison; an arithmetic difference does not establish improved calibration.",
    "",
    "| Cell / arm | Legacy rounded ECE | Full-precision ECE | Full minus legacy | Archive bin agreement |",
    "| :-- | --: | --: | --: | :-- |",
  );
  for (const { cell, arm, confidence, legacy_reliability: legacy } of report.groups) {
    const old = legacy.recomputed.expected_calibration_error;
    const current = confidence.expected_calibration_error;
    lines.push(
      `| ${cell} / ${arm} | ${number(old)} | ${number(current)} | ${number(old === null || current === null ? null : current - old)} | ${legacy.matches === null ? "seed subset" : String(legacy.matches)} |`,
    );
  }
  lines.push("", "## Reliability by confidence bin", "");
  for (const { cell, arm, confidence: s } of report.groups) {
    lines.push(
      `### ${cell} / ${arm}`,
      "",
      "| Confidence bin | Events | Mean confidence | Accuracy | Signed gap |",
      "| :-- | --: | --: | --: | --: |",
    );
    for (const b of s.bins)
      lines.push(
        `| [${b.lower}, ${b.upper}${b.upper_inclusive ? "]" : ")"} | ${b.n} | ${number(b.mean_confidence)} | ${number(b.accuracy)} | ${number(b.signed_gap)} |`,
      );
    lines.push("");
  }
  lines.push(
    "## Limits and next decision",
    "",
    ...report.limitations.map((line) => `- ${line}`),
    "",
    "Use these diagnostics to identify confidence strata worth investigating. Any change to the controller or a fitted calibrator needs a separate development set and a new evaluation protocol; this audit does not authorize tuning on these seeds.",
    "",
  );
  return lines.join("\n");
}
