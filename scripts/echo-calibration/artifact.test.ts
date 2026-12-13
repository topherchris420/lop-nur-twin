import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  deriveAuditReport,
  EVENTS_SCHEMA,
  parseAuditEvents,
  REFERENCE_PATH,
  type ArchiveTrial,
  type AuditEvents,
  type LegacyReliability,
} from "./artifact.js";

// Real event identities from the immutable v1 diagnostic, not a schedule
// invented to fit the verifier. Reuse data only; v2 has a stricter contract.
const captured = JSON.parse(
  readFileSync("docs/benchmarks/fly-echo-calibration-v1/events.json", "utf8"),
) as AuditEvents;
const archivedReliability = JSON.parse(readFileSync(REFERENCE_PATH, "utf8")) as {
  attribution: Record<string, { reliability: LegacyReliability }>;
};

function fixture(): AuditEvents {
  return {
    schema: EVENTS_SCHEMA,
    evidence_class: "simulated",
    analysis: "retrospective_diagnostic_replay",
    reference: { path: REFERENCE_PATH, sha256: "a".repeat(64) },
    source: {
      commit: "b".repeat(40),
      runtime: "v24.24.0",
      platform: "linux/x64",
      fly: "digital-fly/9",
      echo: "echo-self-model/v3",
      files: { "src/example.ts": "c".repeat(64) },
    },
    selection: { cells: ["development"], arms: ["full"], seeds_per_cell: 1 },
    trials: [structuredClone(captured.trials[0]!)],
  };
}
function archive(events: AuditEvents): ArchiveTrial[] {
  return events.trials.map((trial) => ({
    cell: trial.cell,
    arm: trial.arm,
    seed: trial.seed,
    hash: trial.state_hash,
    metrics: structuredClone(trial.legacy_metrics),
  }));
}

describe("confidence export validation and independent arithmetic", () => {
  it("recomputes confidence and declares subset limits without a stored verdict", () => {
    const events = fixture();
    const report = deriveAuditReport(events, archive(events), {});
    expect(report.archive_agreement).toEqual({
      trials: 1,
      matching_states: 1,
      matching_legacy_metrics: 1,
      compared_reliability_groups: 0,
      matching_reliability_groups: 0,
      all_match: true,
    });
    expect(report.groups[0]!.confidence.signed_confidence_gap).toBeLessThan(0);
    expect(report.groups[0]!.legacy_reliability.comparison).toBe(
      "not_applicable_to_seed_subset",
    );
    expect(report.source).toEqual(events.source);
  });

  it("detects state hash and legacy metric divergence separately", () => {
    const events = fixture(),
      reference = archive(events);
    events.trials[0]!.state_hash = "e".repeat(16);
    events.trials[0]!.legacy_metrics.latency_s = 2;
    const report = deriveAuditReport(events, reference, {});
    expect(report.archive_agreement.all_match).toBe(false);
    expect(report.archive_agreement.matching_states).toBe(0);
    expect(report.archive_agreement.matching_legacy_metrics).toBe(0);
  });

  it("rejects edited event confidence even when the recorded legacy verdict looks unchanged", () => {
    const events = fixture(),
      reference = archive(events);
    events.trials[0]!.changes[0]!.probability = 0.3;
    expect(() => deriveAuditReport(events, reference, {})).toThrow(
      /disagree with their legacy/,
    );
  });

  it("rejects a missing archive entry rather than granting unverifiable agreement", () => {
    expect(() => deriveAuditReport(fixture(), [], {})).toThrow(
      /no corresponding archived/,
    );
  });

  it("compares the original rounded reliability bins for a complete seed domain", () => {
    const events = fixture();
    events.selection.seeds_per_cell = 24;
    events.trials = structuredClone(
      captured.trials.filter((t) => t.cell === "development" && t.arm === "full"),
    );
    const reliability = structuredClone(
      archivedReliability.attribution["development/full"]!.reliability,
    );
    const reference = archive(events);
    expect(
      deriveAuditReport(events, reference, { "development/full": reliability })
        .archive_agreement,
    ).toMatchObject({
      compared_reliability_groups: 1,
      matching_reliability_groups: 1,
      all_match: true,
    });
    reliability.expected_calibration_error = 0.1;
    expect(
      deriveAuditReport(events, reference, { "development/full": reliability })
        .archive_agreement.all_match,
    ).toBe(false);
    expect(() => deriveAuditReport(events, reference, {})).toThrow(
      /Missing archived reliability/,
    );
  });

  it("rejects unpaired arms even if each individual trial has an archive entry", () => {
    const events = fixture();
    events.selection.arms.push("motion_gated");
    events.trials.push(
      structuredClone(
        captured.trials.filter(
          (t) => t.cell === "development" && t.arm === "motion_gated",
        )[1]!,
      ),
    );
    expect(() => deriveAuditReport(events, archive(events), {})).toThrow(/paired seed/);
  });

  it("rejects cause and answer edits even when confidence aggregates are unchanged", () => {
    const cause = fixture();
    cause.trials[0]!.changes[0]!.cause = "self";
    expect(() => deriveAuditReport(cause, archive(cause), {})).toThrow(
      /protocol schedule/,
    );
    const answer = fixture();
    answer.trials[0]!.changes[0]!.answered = "self";
    expect(() => deriveAuditReport(answer, archive(answer), {})).toThrow(
      /correctness.*scoreChanges/,
    );
    const correctness = fixture();
    correctness.trials[0]!.changes[0]!.correct = false;
    expect(() => deriveAuditReport(correctness, archive(correctness), {})).toThrow(
      /correctness.*scoreChanges/,
    );
    const unknown = fixture();
    unknown.trials[0]!.changes[0]!.condition = "invented-condition";
    expect(() => parseAuditEvents(unknown)).toThrow(/protocol schedule/);
  });

  it("rejects duplicated, deleted and reordered events even when mean metrics would agree", () => {
    const doubled = fixture();
    doubled.trials[0]!.changes.push(...structuredClone(doubled.trials[0]!.changes));
    expect(() => deriveAuditReport(doubled, archive(doubled), {})).toThrow(
      /Scored change count/,
    );
    const duplicate = fixture();
    duplicate.trials[0]!.changes[1] = structuredClone(duplicate.trials[0]!.changes[0]!);
    expect(() => parseAuditEvents(duplicate)).toThrow(/Duplicate scored change/);
    const deleted = fixture();
    deleted.trials[0]!.changes.pop();
    expect(() => parseAuditEvents(deleted)).toThrow(/Scored change count/);
    const reordered = fixture();
    reordered.trials[0]!.changes.reverse();
    expect(() => parseAuditEvents(reordered)).toThrow(/identity or order/);
  });

  it("preserves the inherited obstacle rule, including a missed obstacle counted as correct", () => {
    const events = fixture();
    events.selection.cells = ["held-out"];
    events.trials = [
      structuredClone(
        captured.trials.find(
          (trial) =>
            trial.cell === "held-out" &&
            trial.arm === "full" &&
            trial.changes.some((change) => change.cause === "environment"),
        )!,
      ),
    ];
    const obstacle = events.trials[0]!.changes.find(
      (change) => change.cause === "environment",
    )!;
    Object.assign(obstacle, {
      answered: "missed",
      probability: null,
      latencyS: null,
      correct: true,
    });
    expect(() => parseAuditEvents(events)).not.toThrow();
    obstacle.correct = false;
    expect(() => parseAuditEvents(events)).toThrow(/correctness.*scoreChanges/);
    Object.assign(obstacle, {
      answered: "self",
      probability: 0.8,
      latencyS: 1,
      correct: false,
    });
    expect(() => parseAuditEvents(events)).not.toThrow();
  });

  it("rejects duplicate trials, missing trials and undeclared selection", () => {
    const duplicate = fixture();
    duplicate.selection.seeds_per_cell = 2;
    duplicate.trials.push(structuredClone(duplicate.trials[0]!));
    expect(() => parseAuditEvents(duplicate)).toThrow(/Duplicate trial/);
    const missing = fixture();
    missing.selection.seeds_per_cell = 2;
    expect(() => parseAuditEvents(missing)).toThrow(/Trial count/);
    const outside = fixture();
    outside.trials[0]!.cell = "held-out";
    expect(() => parseAuditEvents(outside)).toThrow(/outside/);
  });

  it("rejects invalid seeds, source hashes, probability values and times", () => {
    const cases: [string, (events: AuditEvents) => void][] = [
      [
        "seed",
        (events) => {
          events.trials[0]!.seed = -1;
        },
      ],
      [
        "digest",
        (events) => {
          events.reference.sha256 = "not-a-hash";
        },
      ],
      [
        "probability",
        (events) => {
          events.trials[0]!.changes[0]!.probability = Infinity;
        },
      ],
      [
        "change time",
        (events) => {
          events.trials[0]!.changes[0]!.at = -1;
        },
      ],
      [
        "latency",
        (events) => {
          events.trials[0]!.changes[0]!.latencyS = -1;
        },
      ],
    ];
    for (const [message, mutate] of cases) {
      const events = fixture();
      mutate(events);
      expect(() => parseAuditEvents(events)).toThrow(new RegExp(message));
    }
  });

  it("rejects untrusted file paths before accessing any source", () => {
    for (const path of ["/etc/passwd", "src/../secret", "scripts//x", "src/a\\b"]) {
      const events = fixture();
      events.source.files = { [path]: "e".repeat(64) };
      expect(() => parseAuditEvents(events)).toThrow(/path/);
    }
  });
});
