import { describe, expect, it } from "vitest";
import { parseEpisodeRecords, type EpisodeRecords } from "./episodeRecords.js";
import {
  DEFAULT_HIGHLIGHT_POLICY,
  selectDecisionHighlights,
  type HighlightPolicy,
  type MetricHighlight,
} from "./highlights.js";
import type { DecisionRecord } from "./records.js";
import { outcome, record } from "./testing/fixtures.js";

function episode(decisions: DecisionRecord[]): EpisodeRecords {
  return {
    episodeId: "synthetic",
    brain: null,
    stale: null,
    outcomeWindowS: 5,
    decisions,
    failures: [],
  };
}

function series(values: readonly (number | null)[]): DecisionRecord[] {
  return values.map((wallLatencyMs, index) => {
    const r = record({ sequence: index + 1, acceptedAtSim: index });
    return {
      ...r,
      accounting: { ...r.accounting, wallLatencyMs },
      execution: { ...r.execution, actionStart: index },
      observationHash: `synthetic-observation-${index + 1}`,
    };
  });
}

function metricItems(
  decisions: DecisionRecord[],
  options?: Partial<HighlightPolicy>,
): MetricHighlight[] {
  return selectDecisionHighlights(episode(decisions), options).items.filter(
    (item): item is MetricHighlight => item.kind === "metric-extreme",
  );
}

function deepFreeze(value: unknown): void {
  if (value === null || typeof value !== "object") return;
  Object.freeze(value);
  for (const child of Object.values(value)) deepFreeze(child);
}

describe("read-only decision highlights", () => {
  it("returns an honest empty result, including missing baselines", () => {
    const result = selectDecisionHighlights(episode([]));
    expect(result.items).toEqual([]);
    expect(result.policy).toEqual(DEFAULT_HIGHLIGHT_POLICY);
    expect(result.outcomes).toEqual({
      observedWindowCount: 0,
      disjointWindowCount: 0,
      selectedWindowCount: 0,
    });
    expect(result.metrics.every((m) => m.baseline === null && m.sampleCount === 0)).toBe(
      true,
    );
  });

  it("does not invent extremes for constant data, a small cohort, or tiny zero-IQR noise", () => {
    expect(metricItems(series(Array<number>(20).fill(1000)))).toEqual([]);
    expect(metricItems(series([1, 1, 1, 1, 1, 1, 5000]))).toEqual([]);
    expect(metricItems(series([...Array<number>(20).fill(1000), 1000 + 1e-9]))).toEqual(
      [],
    );
    // An unusually large *relative* value still has to meet the absolute floor.
    expect(metricItems(series([...Array<number>(20).fill(1), 499.999]))).toEqual([]);
    expect(metricItems(series([...Array<number>(20).fill(1), 500]))[0]?.value).toBe(500);
  });

  it("uses strict fence and median-delta comparisons, with a reproducible quantile rule", () => {
    const atFence = series([0, 100, 200, 300, 400, 500, 600, 1050]);
    const exact = selectDecisionHighlights(episode(atFence));
    expect(exact.metrics[0]!.baseline).toEqual({
      sampleCount: 8,
      median: 350,
      q1: 175,
      q3: 525,
      upperFence: 1050,
    });
    expect(metricItems(atFence)).toEqual([]);
    expect(
      metricItems(series([0, 100, 200, 300, 400, 500, 600, 1050.001]))[0]?.value,
    ).toBe(1050.001);
    expect(metricItems(series([...Array<number>(20).fill(1000), 1100]))).toEqual([]);
    expect(
      metricItems(series([...Array<number>(20).fill(1000), 1100.001]))[0]?.value,
    ).toBe(1100.001);
  });

  it("keeps only the strongest per field and time bucket, breaking ties by sequence", () => {
    const decisions = series([...Array<number>(24).fill(100), 1000, 1500, 1500, 1000]);
    for (const r of decisions) r.execution.actionStart = 0;
    decisions[27]!.execution.actionStart = 10;
    const forward = selectDecisionHighlights(episode(decisions));
    const reversed = selectDecisionHighlights(episode([...decisions].reverse()));
    expect(reversed).toEqual(forward);
    const selected = metricItems(decisions);
    expect(selected.map((h) => h.sequence)).toEqual([26, 28]);
    expect(selected.map((h) => h.bucket)).toEqual([
      { startS: 0, endS: 10 },
      { startS: 10, endS: 20 },
    ]);
    expect(forward.metrics[0]).toMatchObject({ eligibleCount: 4, selectedCount: 2 });
    expect(selected[0]).toMatchObject({
      episodeId: "synthetic",
      observationHash: "synthetic-observation-26",
      field: "accounting.wallLatencyMs",
      atSim: 0,
      timeSource: "execution.actionStart",
      window: null,
    });
  });

  it("keeps wall and provider populations separate and reports missing or invalid values", () => {
    const decisions = series([
      ...Array<number>(8).fill(100),
      1000,
      null,
      NaN,
      Infinity,
      -1,
    ]);
    for (let i = 0; i < 8; i += 1) decisions[i]!.accounting.providerLatencyMs = 20;
    decisions[7]!.accounting.providerLatencyMs = 600;
    const input = episode(decisions);
    const before = structuredClone(input);
    deepFreeze(input);
    const result = selectDecisionHighlights(input);
    expect(input).toEqual(before);
    expect(result.metrics[0]).toMatchObject({
      sampleCount: 9,
      missingCount: 1,
      invalidCount: 3,
    });
    expect(result.metrics[1]).toMatchObject({
      sampleCount: 8,
      missingCount: 5,
      invalidCount: 0,
    });
    expect(
      result.items.filter((h) => h.kind === "metric-extreme").map((h) => h.field),
    ).toEqual(["accounting.providerLatencyMs", "accounting.wallLatencyMs"]);
    expect(result.metrics[0]!.baseline?.median).toBe(100);
    expect(result.metrics[1]!.baseline?.median).toBe(20);
    expect(decisions[9]!.accounting.wallLatencyMs).toBeNull();
    expect(decisions[0]!.confidence).toEqual({ source: "none", perAxis: {} });
  });

  it("labels acceptance-time anchors and reports eligible metrics with no usable time", () => {
    const decisions = series([...Array<number>(20).fill(100), 1000, 2000]);
    decisions[20]!.execution.actionStart = null;
    decisions[20]!.acceptedAtSim = 12.5;
    decisions[21]!.execution.actionStart = NaN;
    decisions[21]!.acceptedAtSim = Infinity;
    const result = selectDecisionHighlights(episode(decisions));
    const selected = result.items.filter((h) => h.kind === "metric-extreme");
    expect(selected).toHaveLength(1);
    expect(selected[0]).toMatchObject({
      sequence: 21,
      atSim: 12.5,
      timeSource: "acceptedAtSim",
      bucket: { startS: 10, endS: 20 },
    });
    expect(result.metrics[0]).toMatchObject({
      eligibleCount: 2,
      unlocatedCount: 1,
      selectedCount: 1,
    });
  });

  it("keeps recorded statuses separate, including a status with no recorded time", () => {
    const decisions = series([1, 1, 1]);
    decisions[0]!.validation.status = "executed_illegal";
    decisions[1]!.validation.status = "rejected_stale";
    decisions[1]!.execution.actionStart = null;
    decisions[1]!.acceptedAtSim = NaN;
    const result = selectDecisionHighlights(episode(decisions));
    expect(result.items).toHaveLength(2);
    expect(result.items[0]).toMatchObject({
      kind: "recorded-status",
      field: "validation.status",
      value: "executed_illegal",
      window: null,
    });
    expect(result.items[1]).toMatchObject({
      kind: "recorded-status",
      value: "rejected_stale",
      atSim: null,
      timeSource: null,
    });
  });

  it("selects disjoint windows by time before examining outcomes, preserving partial windows", () => {
    const decisions = series([1, 1, 1, 1, 1]);
    const starts = [0, 1, 2, 5, 7];
    decisions.forEach((r, i) => {
      r.execution.actionStart = starts[i]!;
    });
    decisions[1]!.outcome = outcome({ damageTaken: 40 });
    decisions[2]!.outcome = outcome({ kills: 2 });
    decisions[3]!.outcome = outcome({ died: true, elapsedS: 2, complete: false });
    decisions[4]!.outcome = outcome({ kills: 1 });
    const result = selectDecisionHighlights(episode(decisions));
    expect(result.outcomes).toEqual({
      observedWindowCount: 5,
      disjointWindowCount: 3,
      selectedWindowCount: 2,
    });
    expect(result.items.map((h) => [h.sequence, h.field, h.value])).toEqual([
      [4, "outcome.died", true],
      [5, "outcome.kills", 1],
    ]);
    expect(result.items[0]).toMatchObject({
      kind: "recorded-outcome",
      atSim: 5,
      timeSource: "execution.actionStart",
      window: { startS: 5, endS: 7, complete: false },
    });
    // Removing all outcome facts cannot change the time-only selection population.
    const blank = decisions.map((r) => ({
      ...r,
      outcome: { ...r.outcome!, died: false, kills: 0, damageTaken: 0 },
    }));
    const blankResult = selectDecisionHighlights(episode(blank));
    expect(blankResult.outcomes.disjointWindowCount).toBe(3);
    expect(blankResult.items).toEqual([]);
  });

  it("never invents outcome windows from acceptance time or fills missing outcomes", () => {
    const decisions = series([1, 1, 1]);
    decisions[0]!.execution.actionStart = null;
    decisions[0]!.outcome = outcome({ died: true });
    decisions[1]!.outcome = null;
    decisions[2]!.outcome = outcome({ damageTaken: NaN, kills: Infinity });
    const result = selectDecisionHighlights(episode(decisions));
    expect(result.items).toEqual([]);
    expect(result.outcomes.observedWindowCount).toBe(1);
    expect(decisions[1]!.outcome).toBeNull();
  });

  it("accepts legacy missing or different headers without changing record provenance", () => {
    const decisions = series([...Array<number>(20).fill(100), 1000]);
    for (const header of [{}, { episodeId: "a-legacy-file-header" }]) {
      const parsed = parseEpisodeRecords(
        JSON.stringify({ ...header, decisions, failures: [] }),
      );
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) throw new Error(parsed.error);
      const result = selectDecisionHighlights(parsed.value);
      expect(result.items[0]).toMatchObject({ episodeId: "synthetic", sequence: 21 });
      expect(result.metrics.every((m) => m.episodeId === "synthetic")).toBe(true);
    }
  });

  it("does not pool distinct record episodes or overlap their simulation clocks", () => {
    const decisions = series([...Array<number>(7).fill(100), 1000]);
    decisions.forEach((r, i) => {
      r.episodeId = i < 7 ? "synthetic-first" : "synthetic-second";
      r.execution.actionStart = 0;
      r.outcome = i === 0 || i === 7 ? outcome({ died: true }) : null;
    });
    const parsed = parseEpisodeRecords(JSON.stringify({ decisions, failures: [] }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) throw new Error(parsed.error);
    const result = selectDecisionHighlights(parsed.value);
    expect(result.items.map((h) => [h.episodeId, h.kind])).toEqual([
      ["synthetic-first", "recorded-outcome"],
      ["synthetic-second", "recorded-outcome"],
    ]);
    expect(
      result.metrics
        .filter((m) => m.field === "accounting.wallLatencyMs")
        .map((m) => [m.episodeId, m.sampleCount, m.baseline]),
    ).toEqual([
      ["synthetic-first", 7, null],
      ["synthetic-second", 1, null],
    ]);
    expect(result.outcomes).toEqual({
      observedWindowCount: 2,
      disjointWindowCount: 2,
      selectedWindowCount: 2,
    });
  });

  it("rejects ambiguous or non-finite sequence references, as the episode reader does", () => {
    const duplicate = series([1, 2]);
    duplicate[1]!.sequence = duplicate[0]!.sequence;
    expect(() => selectDecisionHighlights(episode(duplicate))).toThrow(/unique/);
    for (const sequence of [NaN, Infinity, -1, 0.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => selectDecisionHighlights(episode([record({ sequence })]))).toThrow(
        /sequences/,
      );
    }
  });

  it("bounds policy options instead of silently producing non-finite rules", () => {
    for (const options of [
      { iqrMultiplier: NaN },
      { iqrMultiplier: 11 },
      { minimumSamples: 3 },
      { minimumSamples: 8.5 },
      { minimumSamples: 6001 },
      { minimumLatencyMs: -1 },
      { minimumDeltaMs: 0 },
      { minimumDeltaMs: Infinity },
      { bucketSeconds: 0 },
      { bucketSeconds: 1e7 },
    ]) {
      expect(() => selectDecisionHighlights(episode([]), options)).toThrow(RangeError);
    }
  });
});
