import { describe, expect, it } from "vitest";
import {
  assignments,
  blindPackets,
  evaluatePairs,
  type Outcome,
  type Review,
} from "./comparison.js";

const seed = 42;
const plan = assignments(seed);
function outcome(id: string): Outcome {
  return {
    id,
    status: "complete",
    answer: "A",
    explanation: "Compare the two corrected readings.",
    elapsedMs: 23,
    tokens: 67,
    costMicros: 11,
  };
}
const outcomes = plan.map((row) => outcome(row.id));

/** Independent oracle reading only what a seat sees, with no generator parameters. */
function solve(brief: string) {
  const [a, b, c, d, e, f, g, h] = brief.match(/\d+/g)!.map(Number) as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  let difference: number;
  if (brief.includes("impulse")) difference = (c - e) * a + (d - f) * b;
  else if (brief.includes("drift")) difference = b - d - (a - c) - (f - h - (e - g));
  else {
    const detections = (x: number, n: number) => Math.round((100 * x) / n);
    difference =
      detections(a, b) + detections(c, d) - detections(e, f) - detections(g, h);
  }
  return difference > 0 ? "A" : difference < 0 ? "B" : "tie";
}
describe("Fresh matched tasks", () => {
  it("binds the plan to the seed and presents each task in independent assignment records without a key", () => {
    expect(assignments(seed)).toEqual(plan);
    expect(evaluatePairs(seed, []).designDigest).toBe(
      "38a8e245b6f55175b63e2371531b30ead6ad47dbf7ba379064281fca0edbbb74",
    );
    expect(new Set(plan.map((a) => a.id)).size).toBe(12);
    expect(new Set([...plan, ...assignments(seed + 1)].map((a) => a.taskId)).size).toBe(
      12,
    );
    const [first, second] = assignments(seed);
    expect(Object.keys(first!).sort()).toEqual(["arm", "id", "objective", "taskId"]);
    const original = first!.objective;
    first!.objective = "Changed";
    expect(second!.objective).toBe(original);
    expect(assignments(seed)[0]).toEqual(plan[0]);
  });
  it("balances order, family and answer within each block, and checks scores independently from visible data", () => {
    for (const value of [0, seed, 0xffffffff]) {
      const report = evaluatePairs(value, [], { pairs: 60 });
      for (let i = 0; i < report.rows.length; i += 12) {
        const rows = report.rows.slice(i, i + 12);
        for (let j = 0; j < 12; j += 2) {
          const first = rows[j]!,
            second = rows[j + 1]!;
          expect(first.arm).not.toBe(second.arm);
          expect(first.objective).toBe(second.objective);
          expect(first.taskId).toBe(second.taskId);
          expect(first.objective.length).toBeLessThanOrEqual(310);
          expect(solve(first.objective)).toBe(first.truth);
          expect(first.truth).toBe(second.truth);
        }
        for (const arm of ["conventional", "flexible"]) {
          const first = rows.filter((row, j) => j % 2 === 0 && row.arm === arm);
          expect(first.map((row) => row.truth).sort()).toEqual(["A", "B", "tie"]);
          expect(first.map((row) => row.family).sort()).toEqual([
            "drift",
            "impulse",
            "strata",
          ]);
        }
      }
    }
  });
  it("refuses ambiguous seeds, overlarge and unbalanced plans and duplicated prompts before a run", () => {
    for (const value of [-1, 2 ** 32, 1.5, NaN])
      expect(() => assignments(value)).toThrow();
    for (const pairs of [0, 5, 6.2, 66]) expect(() => assignments(seed, pairs)).toThrow();
    expect(() => assignments(71, 60)).toThrow(/Repeated task/);
  });
});
describe("Primary, repeat and paired reporting", () => {
  it("keeps flexible regressions and costs even when wrong decisions repeat", () => {
    const primary = plan.map((item) => {
      const truth = solve(item.objective);
      const result = outcome(item.id);
      if (item.arm === "conventional") result.answer = truth;
      else {
        result.answer = truth === "A" ? "tie" : "A";
        result.tokens = 70;
        result.costMicros = 21;
      }
      return result;
    });
    const report = evaluatePairs(seed, primary, { repeats: structuredClone(primary) });
    expect(report.delta).toMatchObject({
      accuracy: -1,
      gains: 0,
      losses: 6,
      tokens: 18,
      costMicros: 60,
      reproducibility: 0,
      originality: null,
      usefulness: null,
    });
    expect(report.flexible).toMatchObject({
      assigned: 6,
      correct: 0,
      incorrect: 6,
      repeatDecisions: 6,
      reproducibility: 1,
      reviewed: 0,
    });
    expect(report.conventional.correct).toBe(6);
    expect(report.flexible.repeatUsage.costMicros).toBe(126);
    expect(report.rows.map((row) => row.primary)).toEqual(primary);
  });
  it("retains missed, failed, stopped and abstaining assignments without selecting on completion or imputing costs", () => {
    const primary = plan
      .filter((row) => row.arm === "flexible")
      .slice(0, 5)
      .map<Outcome>((item) => ({ ...outcome(item.id), answer: solve(item.objective) }));
    primary[0]!.status = "stopped";
    primary[1]!.status = "failed";
    primary[2]!.answer = null;
    primary[3]!.tokens = null;
    const repeats = structuredClone(primary);
    repeats[3]!.answer = primary[3]!.answer === "A" ? "B" : "A";
    const result = evaluatePairs(seed, primary, { repeats });
    expect(result.flexible).toMatchObject({
      accuracy: 2 / 6,
      decided: 2,
      correct: 2,
      failed: 1,
      stopped: 1,
      abstained: 1,
      missing: 1,
      tokens: null,
      elapsedMs: null,
      costMicros: null,
      reproducibility: 0.5,
      repeatDecisions: 2,
    });
    expect(result.flexible.accounting.token).toEqual({
      observed: 4 * 67,
      missing: 2,
      total: null,
    });
    expect(result.flexible.accounting.cost.observed).toBe(5 * 11);
    expect(result.conventional).toMatchObject({
      missing: 6,
      decided: 0,
      accuracy: 0,
      reproducibility: null,
    });
    expect(result.delta).toMatchObject({
      gains: 2,
      losses: 0,
      repeatedPairs: 0,
      reproducibility: null,
    });
    expect(result.rows).toHaveLength(12);
  });
  it("rejects cross-plan, duplicate or malformed reports", () => {
    const first = outcomes[0]!;
    expect(() => evaluatePairs(seed + 1, [first])).toThrow();
    expect(() => evaluatePairs(seed, [first, first])).toThrow();
    expect(() => evaluatePairs(seed, [], { repeats: [first, first] })).toThrow();
    for (const field of [
      { tokens: -1 },
      { costMicros: NaN },
      { elapsedMs: Infinity },
      { status: "better" },
      { answer: "C" },
      { explanation: "\u2066" },
    ])
      expect(() => evaluatePairs(seed, [{ ...first, ...field } as Outcome])).toThrow();
  });
});
describe("Masked assessments", () => {
  const key = "test-only review key";
  const primary = outcomes.map((row) => ({
    ...row,
    explanation: "Jasmine challenges the flexible estimate.",
  }));
  const items = blindPackets(seed, primary, 6, key);
  const review: Review = {
    id: items[0]!.id,
    reader: "R1",
    originality: 1,
    usefulness: 0,
    reason: "A familiar approach misses the control.",
    likelyUnmasked: true,
  };
  it("projects only the final explanation and task, without labels, costs, assignment IDs or truth", () => {
    expect(items).toHaveLength(12);
    expect(items).toEqual(blindPackets(seed, [...primary].reverse(), 6, key));
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual([
        "answer",
        "explanation",
        "id",
        "objective",
      ]);
      expect(item.explanation).toBe("[masked] challenges the [masked] estimate.");
      expect(plan.some((row) => row.id === item.id)).toBe(false);
    }
    expect(new Set(items.map((i) => i.id)).size).toBe(12);
    expect(blindPackets(seed, primary)).not.toEqual(items);
    expect(() => blindPackets(seed, primary, 6, "short")).toThrow();
  });
  it("requires independent ratings per explanation, retains disagreement, and pairs by task", () => {
    const pair = items.filter((row) => row.objective === items[0]!.objective);
    const r2: Review = {
      ...review,
      reader: "R2",
      originality: 2,
      usefulness: 2,
      reason: "I could reconstruct the check.",
      likelyUnmasked: false,
    };
    const reviews = [review, r2, { ...review, id: pair[1]!.id }];
    const initial = evaluatePairs(seed, primary, { reviews, maskKey: key });
    expect(initial.delta).toMatchObject({
      reviewedPairs: 0,
      originality: null,
      usefulness: null,
    });
    expect(initial.rows.find((r) => r.readers.length === 2)).toMatchObject({
      readers: [review, r2],
      originality: 1.5,
      usefulness: 1,
    });
    const complete = evaluatePairs(seed, primary, {
      reviews: [...reviews, { ...r2, id: pair[1]!.id }],
      maskKey: key,
    });
    expect(complete.delta).toMatchObject({
      reviewedPairs: 1,
      originality: 0,
      usefulness: 0,
    });
    expect(complete.flexible.likelyUnmasked).toBe(1);
  });
  it("refuses duplicate, unlinked, malformed or stale ratings after the underlying answer changes", () => {
    for (const reviews of [
      [review, review],
      [{ ...review, reason: "  " }],
      [{ ...review, id: "unlinked" }],
      [{ ...review, usefulness: 7 } as unknown as Review],
    ])
      expect(() => evaluatePairs(seed, primary, { maskKey: key, reviews })).toThrow();
    const changed = primary.map((row) => ({
      ...row,
      explanation: "A rewritten explanation.",
    }));
    expect(() =>
      evaluatePairs(seed, changed, { reviews: [review], maskKey: key }),
    ).toThrow();
  });
});
