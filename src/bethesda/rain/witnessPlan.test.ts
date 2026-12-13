import { describe, expect, it } from "vitest";
import { witnessPlan, type Reading } from "./witnessPlan";

const row = (time: number, ...deltas: (number | null)[]): Reading => ({
  time,
  metric: "x",
  deltas,
});

describe("choosing when and what to measure", () => {
  it("finds an exact minimum even when the broadest single reading is a greedy dead end", () => {
    const plan = witnessPlan(
      [1, 2, 3, 4, 5, 6],
      [row(1, 1, 1, 1, 1, 0, 0), row(2, 1, 1, 0, 0, 1, 0), row(3, 0, 0, -2, 1, 0, 1)],
    );
    expect(plan.frontier.map((p) => p.count)).toEqual([0, 4, 6]);
    expect(plan.frontier.at(-1)?.readings.map((w) => w.time)).toEqual([2, 3]);
  });
  it("matches brute force on every binary three-seed, three-reading matrix", () => {
    for (let pattern = 0; pattern < 512; pattern++) {
      const rows = [0, 1, 2].map((i) =>
        row(i, ...[0, 1, 2].map((j) => (pattern >> (i * 3 + j)) & 1)),
      );
      const { frontier } = witnessPlan([10, 11, 12], rows);
      for (let budget = 1; budget <= 3; budget++) {
        let max = 0,
          finish = Infinity;
        for (let subset = 0; subset < 8; subset++) {
          const selected = rows.filter((_, i) => subset & (1 << i));
          if (selected.length > budget) continue;
          const count = [0, 1, 2].filter((i) => selected.some((s) => s.deltas[i])).length;
          const last = selected.at(-1)?.time ?? -1;
          if (count > max || (count === max && last < finish)) {
            max = count;
            finish = last;
          }
        }
        const found = frontier.filter((p) => p.readings.length <= budget).at(-1)!;
        expect(found.count).toBe(max);
        if (found.readings.length === budget)
          expect(found.readings.at(-1)?.time).toBe(finish);
      }
    }
  });
  it("leaves the omitted outcome out of selection and separates missing from equal", () => {
    const a = witnessPlan([1, 2, 3, 4], [row(9, 1, 1, null, 0), row(3, 0, 1, null, 0)]);
    const b = witnessPlan([1, 2, 3, 4], [row(9, 0, 1, null, 0), row(3, 1, 1, null, 0)]);
    expect(a.folds[0]?.readings).toEqual(b.folds[0]?.readings);
    expect(a.folds[0]).toMatchObject({
      readings: [{ time: 3, metric: "x" }],
      result: "no difference",
    });
    expect(b.folds[0]?.result).toBe("seen");
    expect(a.tied).toEqual([4]);
    expect(a.unresolved).toEqual([3]);
    expect(a.folds[2]?.result).toBe("unknown");
    expect(witnessPlan([7], [row(1, 0)]).folds[0]?.result).toBe("no plan");
  });
  it("rejects malformed data and bounds the subset space", () => {
    for (const seeds of [[], [1, 1], [1, NaN], Array.from({ length: 13 }, (_, i) => i)])
      expect(() => witnessPlan(seeds, [row(1, ...seeds)])).toThrow();
    for (const rows of [
      [],
      [row(1, NaN)],
      [row(2, 0, 0)],
      [row(1, 1), row(1, 0)],
      Array.from({ length: 257 }, (_, i) => row(i, 1)),
    ])
      expect(() => witnessPlan([1], rows)).toThrow();
  });
});
