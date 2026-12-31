import { beforeEach, describe, expect, it, vi } from "vitest";
import { condition, distance, evolve, scatter } from "./palimpsest";
import { assessDecoding, measureDecoding } from "./decoderTrial";

// Synthetic arithmetic only. The entire plate module is replaced before import.
vi.mock("./palimpsest", () => ({
  hold: 5,
  scatter: vi.fn((seed: number) => Float64Array.of(seed, 0)),
  condition: vi.fn((start: Float64Array, history: readonly number[]) =>
    Float64Array.of(start[0]!, (start[0]! % 100) + (history[2] === 330 ? 30 : 0)),
  ),
  evolve: vi.fn((xy: Float64Array) => xy.slice()),
  project: (xy: Float64Array) => {
    const projection = new Float64Array(512 * 8);
    projection[0] = xy[1]!;
    projection[1] = 2 * xy[1]!;
    return projection;
  },
  distance: vi.fn(
    (x: Float64Array, y: Float64Array) =>
      (Math.abs(x[0]! - y[0]!) + Math.abs(x[1]! - y[1]!)) / 2,
  ),
}));

const swap = Array.from({ length: 32 }, (_, i) => i % 2 === 1);
const fixture = () =>
  Array.from({ length: 32 }, (_, i) => ({
    seed: 17 + i,
    correctCost: i < 24 ? 0 : 1,
    swappedCost: 1,
    controlGap: 0,
  }));

describe("matched tone decoder with a synthetic instrument", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    expect(vi.isMockFunction(scatter)).toBe(true);
  });

  it.each([1, 101])(
    "freezes the training block at seed %i before blind scoring",
    (first) => {
      const rows = measureDecoding(first, swap);
      expect(vi.mocked(scatter).mock.calls).toEqual(
        Array.from({ length: 48 }, (_, i) => [first + i, 512]),
      );
      const calls = vi.mocked(condition).mock.calls;
      expect(calls).toHaveLength(96);
      const [a, b] = calls
        .slice(0, 2)
        .map(([, history]) =>
          history.map((t) => (t === 220 ? "A" : t === 330 ? "B" : "?")).join(""),
        );
      expect([a, b]).toEqual(["AAABAAB", "AABAAAB"]);
      for (let i = 0; i < calls.length; i += 2)
        expect(calls[i]![0]).toBe(calls[i + 1]![0]);
      expect(evolve).toHaveBeenCalledTimes(16 * 2 + 32 * 4);
      expect(
        vi
          .mocked(evolve)
          .mock.calls.every(([, tone, seconds]) => tone === 440 && seconds === 30),
      ).toBe(true);

      // Means [8.5, 17] and [38.5, 77]. The first test pair has offsets
      // (8.5, 8.5) or (21.5, 38.5), each weighted by (1 + 2) / 2.
      expect(rows).toHaveLength(32);
      expect(rows[0]).toEqual({
        seed: first + 16,
        correctCost: 25.5,
        swappedCost: 90,
        controlGap: 0,
      });
      expect(rows[1]).toEqual({
        seed: first + 17,
        correctCost: 28.5,
        swappedCost: 90,
        controlGap: 0,
      });
      expect(rows[31]?.seed).toBe(first + 47);
      // The second pair must actually reach the scorer in reversed order.
      const order = vi.mocked(distance).mock.calls.map(([cloud]) => cloud[0]);
      expect(order.slice(0, 12)).toEqual([17, 47, 17, 47, 0, 0, 0, 0, 48, 18, 48, 18]);
      expect(
        measureDecoding(
          first,
          swap.map((v) => !v),
        ),
      ).toEqual(rows);
    },
  );

  it("measures both reset clouds independently and catches a broken control", () => {
    let resets = 0;
    vi.mocked(evolve).mockImplementation((xy) =>
      xy[1] === 0 ? Float64Array.of(xy[0]!, ++resets % 2 ? 10 : 20) : xy.slice(),
    );
    const rows = measureDecoding(1, swap);
    expect(rows[0]?.controlGap).toBe(30);
    expect(assessDecoding(rows)).toMatchObject({
      valid: false,
      passes: false,
      metrics: { controlFailures: 32 },
    });
  });

  it("refuses bad seed blocks or missing blind assignments before scattering", () => {
    expect(() => measureDecoding(2, swap)).toThrow();
    expect(() => measureDecoding(1, swap.slice(1))).toThrow();
    expect(() => measureDecoding(1, new Array<boolean>(32))).toThrow();
    expect(scatter).not.toHaveBeenCalled();
  });

  it("counts ties as failures and requires 24 hits with 32 exact control ties", () => {
    const rows = fixture();
    expect(assessDecoding(rows)).toEqual({
      valid: true,
      passes: true,
      metrics: { hits: 24, ties: 8, controlTies: 32, controlFailures: 0 },
    });
    rows[0]!.correctCost = 2;
    expect(assessDecoding(rows)).toMatchObject({
      valid: true,
      passes: false,
      metrics: { hits: 23 },
    });
    rows[0]!.correctCost = 0;
    rows[31]!.controlGap = Number.EPSILON;
    expect(assessDecoding(rows)).toMatchObject({
      valid: false,
      passes: false,
      metrics: { controlFailures: 1 },
    });
  });

  it("rejects malformed seed blocks and invalid costs", () => {
    const invalid = { valid: false, passes: false };
    expect(assessDecoding(fixture().slice(1))).toMatchObject(invalid);
    for (const bad of [
      { seed: 17 },
      { seed: 117 },
      { correctCost: -1 },
      { swappedCost: Infinity },
      { controlGap: NaN },
    ]) {
      const rows = fixture();
      Object.assign(rows[1]!, bad);
      expect(assessDecoding(rows)).toMatchObject(invalid);
    }
  });
});
