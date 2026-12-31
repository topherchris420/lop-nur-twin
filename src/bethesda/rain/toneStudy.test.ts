import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { measureDecoding } from "./decoderTrial";
import { measureImprint } from "./imprintTrial";
import { measureRotation } from "./rotationTrial";
import { measureSpacing } from "./spacingTrial";
import {
  pairRequest,
  proposalBook,
  readPlan,
  readRun,
  registerTrial,
  repeatPlan,
  replayPair,
  runRequest,
  runTrial,
  type TonePlan,
  type ToneRun,
} from "./toneStudy";

// Keep the scoring rules, replace all measurements and make the plate unavailable.
vi.mock("./palimpsest", () => ({}));
vi.mock(import("./decoderTrial"), async (original) => ({
  ...(await original()),
  measureDecoding: vi.fn(),
}));
vi.mock(import("./imprintTrial"), async (original) => ({
  ...(await original()),
  measureImprint: vi.fn(),
}));
vi.mock(import("./rotationTrial"), async (original) => ({
  ...(await original()),
  measureRotation: vi.fn(),
}));
vi.mock(import("./spacingTrial"), async (original) => ({
  ...(await original()),
  measureSpacing: vi.fn(),
}));

const id = "00000000-0000-4000-8000-000000000001";
const other = "00000000-0000-4000-8000-000000000002";
const spacing = (seed: number) => ({ seed, moved: 52, middleErrors: 0, edgeErrors: 0 });
const imprint = (seed: number) => ({
  seed,
  x: 1 / 64,
  y: 1 / 32,
  controlX: 0,
  controlY: 0,
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(measureSpacing).mockImplementation(spacing);
  vi.mocked(measureImprint).mockImplementation(imprint);
  vi.mocked(measureRotation).mockImplementation((seed) => ({
    seed,
    aligned: 0,
    half: 0.005,
    full: 0,
    quietAligned: 0,
    quietHalf: 0,
    quietFull: 0,
  }));
  vi.mocked(measureDecoding).mockImplementation((first, swaps) => {
    expect(swaps).toHaveLength(32);
    expect(swaps.every((s) => typeof s === "boolean")).toBe(true);
    return swaps.map((_, i) => ({
      seed: first + 16 + i,
      correctCost: i < 24 ? 0 : 1,
      swappedCost: 1,
      controlGap: 0,
    }));
  });
});

function expectNoMeasurements() {
  for (const fn of [measureDecoding, measureImprint, measureRotation, measureSpacing])
    expect(fn).not.toHaveBeenCalled();
}

function confirm(request: ReturnType<typeof runRequest>) {
  return {
    reviewed: true,
    operator: request.operator,
    typedPrefix: request.digest.slice(0, 8),
  };
}
function synthetic(plan: TonePlan, operator: string) {
  return runTrial(plan, confirm(runRequest(plan, operator)));
}
function pair(seat: Perspective) {
  const plan = registerTrial(seat, id);
  return [synthetic(plan, "A"), synthetic(repeatPlan(plan), "B")] as const;
}
function compare(a: ToneRun, b: ToneRun) {
  return replayPair(a, b, confirm(pairRequest(a, b, "C")));
}

describe("Tone study checkpoints with synthetic rows only", () => {
  it.each([
    ["James", 1701, 8101, 0, 12],
    ["Jasmine", 1701, 2701, 0, 8],
    ["Luca", 4101, 8101, 0, 32],
    ["Elena", 1, 101, 16, 32],
  ] as const)(
    "makes a blind %s task with disjoint blocks before any measurement",
    (seat, first, next, training, tests) => {
      const primary = registerTrial(seat, id);
      const repeat = repeatPlan(primary);
      expect(primary.lastSeed).toBeLessThan(repeat.firstSeed);
      for (const [plan, start] of [
        [primary, first],
        [repeat, next],
      ] as const) {
        expect(plan).toMatchObject({
          firstSeed: start,
          lastSeed: start + training + tests - 1,
          trainingCount: training,
          testCount: tests,
          proposalDigest: proposalBook.digest,
          authorizes_execution: false,
        });
        expect(readPlan(JSON.stringify(plan), plan.digest)).toEqual(plan);
        expect(JSON.stringify(plan)).not.toMatch(
          /"(rows|score|verdict|approval|operator|outcome|metrics|passes)"\s*:/,
        );
      }
      expect(() => repeatPlan(repeat)).toThrow();
      expectNoMeasurements();
      const [a, b] = pair(seat);
      for (const run of [a, b]) {
        expect(run.rows.map((r) => r.seed)).toEqual(
          Array.from({ length: tests }, (_, i) => run.plan.firstSeed + training + i),
        );
        expect(run.approval).toMatchObject({
          subject: run.plan.digest,
          identity_verified: false,
        });
        expect(run.verdict).toBe("Threshold met");
      }
      const result = compare(a, b);
      expect(result).toMatchObject({
        verdict: "Both blocks met the rule",
        authorizes_execution: false,
        scientificEvidence: false,
      });
      expect(result.replay.every((r) => r.matches && r.stored === r.replayed)).toBe(true);
    },
  );

  it("requires review and the exact request for the plan, stage and operator", () => {
    const plan = registerTrial("Elena", id);
    const approval = confirm(runRequest(plan, "A"));
    for (const invalid of [
      { ...approval, reviewed: false },
      { ...approval, typedPrefix: "" },
      { ...approval, operator: "B" },
      { ...approval, extra: true },
      { ...approval, typedPrefix: plan.digest.slice(0, 8) },
    ])
      expect(() => runTrial(plan, invalid)).toThrow();
    expect(() => runTrial(registerTrial("Elena", other), approval)).toThrow();
    expect(() => runTrial(repeatPlan(plan), approval)).toThrow();
    const changed = { ...plan, rule: registerTrial("James", id).rule };
    expect(() => runTrial(changed, approval)).toThrow();
    expect(() => runRequest(plan, "")).toThrow();
    expect(() => readPlan(JSON.stringify(plan), repeatPlan(plan).digest)).toThrow();
    expect(() =>
      readPlan(JSON.stringify({ ...plan, stage: "repeat" }), plan.digest),
    ).toThrow();
    expectNoMeasurements();
  });

  it("checks receipts without measuring, including changed contents with a new digest", () => {
    const run = synthetic(registerTrial("Elena", id), "A");
    vi.clearAllMocks();
    const json = JSON.stringify(run);
    expect(readRun(json, run.digest)).toEqual(run);
    expect(() => readRun(json, run.plan.digest)).toThrow();
    // Standard parsing silently keeps the final verdict. The importer must
    // reject the duplicate even when the parsed contents match the receipt.
    const duplicate = '{"verdict":"duplicate",' + json.slice(1);
    expect(JSON.parse(duplicate)).toEqual(run);
    expect(() => readRun(duplicate, run.digest)).toThrow();
    const { rows, approval } = run;
    const edited = (change: object) => [{ ...rows[0], ...change }, ...rows.slice(1)];
    for (const change of [
      { rows: rows.slice(1) },
      { rows: edited({ seed: 16 }) },
      { rows: edited({ seed: 18 }) },
      { rows: edited({ correctCost: "0" }) },
      { rows: edited({ correctCost: 5 }) },
      { rows: edited({ controlGap: undefined }) },
      { rows: edited({ leak: 1 }) },
      { approval: { ...approval, operator: "B" } },
      { approval: { ...approval, at: "invalid" } },
      { score: { ...run.score, passes: false } },
      { verdict: "Threshold missed" },
      { source: undefined },
      { extra: true },
      { authorizes_execution: true },
    ]) {
      const body = { ...run, ...change, digest: undefined };
      const digest = sha256Json(body);
      expect(() => readRun(JSON.stringify({ ...body, digest }), digest)).toThrow();
    }
    expectNoMeasurements();
  });

  it("refuses the same operator, swapped roles, unrelated blocks and stale replay approvals", () => {
    const [a, b] = pair("James");
    const same = synthetic(b.plan, "a");
    const unrelated = synthetic(repeatPlan(registerTrial("James", other)), "B");
    const foreign = synthetic(repeatPlan(registerTrial("Jasmine", id)), "B");
    vi.clearAllMocks();
    for (const wrong of [a, same, unrelated, foreign])
      expect(() => pairRequest(a, wrong, "C")).toThrow();
    expect(() => pairRequest(b, a, "C")).toThrow();
    const approval = confirm(pairRequest(a, b, "C"));
    expect(() => replayPair(a, b, { ...approval, operator: "D" })).toThrow();
    expect(() => replayPair(a, b, confirm(runRequest(a.plan, "C")))).toThrow();
    expect(() => replayPair(a, { ...b, rows: [] }, approval)).toThrow();
    expectNoMeasurements();
  });

  it("preserves a repeat miss separately from a failed control", () => {
    vi.mocked(measureSpacing).mockImplementation((seed) => ({
      ...spacing(seed),
      moved: seed >= 2701 ? 51 : 52,
    }));
    const miss = pair("Jasmine");
    expect(miss[1].verdict).toBe("Threshold missed");
    expect(compare(...miss).verdict).toBe("Prediction failed");
    vi.mocked(measureSpacing).mockImplementation((seed) => ({
      ...spacing(seed),
      edgeErrors: Number(seed === 1701),
    }));
    const failed = pair("Jasmine");
    expect(failed[0].verdict).toBe("Control failed");
    expect(compare(...failed).verdict).toBe("Control failed");
  });

  it("reports a replay mismatch even when the changed row still passes", () => {
    const [a, b] = pair("Jasmine");
    vi.mocked(measureSpacing).mockImplementationOnce((seed) => ({
      ...spacing(seed),
      moved: 53,
    }));
    const result = compare(a, b);
    expect(result.verdict).toBe("Replay mismatch");
    expect(result.replay.map((r) => r.matches)).toEqual([false, true]);
  });

  it.each([
    [1 / 64, 1 / 32, 5 / 4096],
    [1 / 32, -1 / 64, 0],
    [1 / 64, -1 / 32, -3 / 4096],
  ])(
    "requires a strictly positive Luca dot product with repeat vector (%f, %f)",
    (x, y, dot) => {
      vi.mocked(measureImprint).mockImplementation((seed) =>
        seed < 8101 ? imprint(seed) : { ...imprint(seed), x, y },
      );
      const [a, b] = pair("Luca");
      expect(a.score.passes && b.score.passes).toBe(true);
      const result = compare(a, b);
      expect(result.dot).toBe(dot);
      expect(result.verdict).toBe(
        dot > 0 ? "Both blocks met the rule" : "Prediction failed",
      );
    },
  );
});
