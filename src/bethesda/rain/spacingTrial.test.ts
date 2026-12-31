import { beforeEach, describe, expect, it, vi } from "vitest";
import { scatter, evolve } from "./palimpsest";
import {
  measureSpacing,
  assessSpacing,
  spacingSchedules,
  gridStep,
} from "./spacingTrial";

vi.mock("./palimpsest", () => ({
  scatter: vi.fn(() => new Float64Array(1024)),
  evolve: vi.fn((start: Float64Array) => start.slice()),
}));
describe("matched pulse timing with a synthetic instrument", () => {
  beforeEach(() => vi.resetAllMocks());
  it("matches total duration and exposure midpoint for each tone", () => {
    for (const lengths of spacingSchedules) {
      let t = 0,
        a = 0,
        b = 0;
      for (const d of lengths) {
        a += d * (t + d / 2);
        t += d;
        b += 4 * (t + 2);
        t += 4;
      }
      expect([t, a / 16, b / 16]).toEqual([32, 14, 18]);
      expect(lengths.reduce<number>((total, value) => total + value, 0)).toBe(16);
    }
  });
  it("segments both full schedules and compares corresponding grains at the boundary", () => {
    vi.mocked(evolve).mockImplementation((start, hz, s) => {
      const out = start.slice();
      if (hz === 220 && s === 7 && vi.mocked(evolve).mock.calls.length === 84)
        out[0] = gridStep;
      return out;
    });
    expect(measureSpacing(707)).toEqual({
      seed: 707,
      moved: 1,
      middleErrors: 0,
      edgeErrors: 1,
    });
    expect(scatter).toHaveBeenCalledWith(707, 512);
    const calls = vi.mocked(evolve).mock.calls.map(([, hz, s]) => [hz, s]);
    for (const [i, times] of spacingSchedules.entries()) {
      const whole = [
        ...times.flatMap((d) => [
          [220, d],
          [330, 4],
        ]),
        [440, 5],
      ];
      const parts = whole.flatMap(([hz, t]) =>
        Array.from({ length: 2 * t! }, () => [hz, 0.5]),
      );
      expect(calls.slice(i * 83, (i + 1) * 83)).toEqual([...whole, ...parts]);
    }
  });
  it("keeps negative outcomes distinct from invalid controls", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({
      seed: 800 + i,
      moved: i < 7 ? 52 : 0,
      middleErrors: 0,
      edgeErrors: 0,
    }));
    expect(assessSpacing(rows).passes).toBe(true);
    rows[0]!.edgeErrors = 1;
    expect(assessSpacing(rows)).toMatchObject({ valid: false, passes: false });
    rows[0]!.edgeErrors = 0;
    rows[1]!.moved = 51;
    expect(assessSpacing(rows)).toMatchObject({ valid: true, passes: false });
    expect(() => assessSpacing(rows.slice(1))).toThrow();
  });
});
