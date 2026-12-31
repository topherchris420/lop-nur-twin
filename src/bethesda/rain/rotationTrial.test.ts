import { describe, expect, it, vi } from "vitest";
import { evolve, scatter } from "./palimpsest";
import { assessRotation, measureRotation } from "./rotationTrial";

// Neither the real scatter nor the simulated plate is loaded in this suite.
vi.mock("./palimpsest", () => ({ scatter: vi.fn(), evolve: vi.fn() }));

function fixture() {
  return Array.from({ length: 12 }, (_, i) => ({
    seed: i + 1,
    aligned: 0,
    half: i < 10 ? 0.005 : 0.00499,
    full: 0.001,
    quietAligned: 0,
    quietHalf: 1e-12,
    quietFull: 0,
  }));
}

describe("Rotation trial on synthetic fixtures", () => {
  it("pairs grains by index and rotates both histories before each drive or silence", () => {
    const start = new Float64Array(1024);
    vi.mocked(scatter).mockReturnValue(start);
    vi.mocked(evolve).mockImplementation((xy, drive) => {
      const out = xy.slice();
      if (drive === 220 || drive === 330) {
        // The last tone puts the same point on a different grain in each history.
        out.fill(0);
        out.set([0.5, 0.25], drive === 330 ? 0 : 2);
      }
      if (drive === 440) {
        // A synthetic projection onto x breaks rotational symmetry.
        for (let i = 1; i < out.length; i += 2) out[i] = 0;
      }
      return out;
    });
    const result = measureRotation(77);
    expect(scatter).toHaveBeenCalledExactlyOnceWith(77, 512);
    expect(vi.mocked(evolve).mock.calls.map(([, hz, seconds]) => [hz, seconds])).toEqual([
      [220, 5],
      [330, 5],
      [330, 5],
      [220, 5],
      ...Array(6).fill([440, 30]),
      ...Array(6).fill([0, 30]),
    ]);
    expect(vi.mocked(evolve).mock.calls[0]![0]).toEqual(start);
    expect(vi.mocked(evolve).mock.calls[2]![0]).toEqual(start);
    expect(result.seed).toBe(77);
    // Two equal displacements among 512 grains give an RMS factor of 1/16.
    expect(result.aligned).toBe(0.5 / 16);
    expect(result.half).toBeCloseTo((0.5 * 0.9238795325 - 0.25 * 0.3826834324) / 16, 10);
    expect(result.full).toBeCloseTo((0.25 * Math.SQRT1_2) / 16, 14);
    for (const quiet of [result.quietAligned, result.quietHalf, result.quietFull])
      expect(quiet).toBeCloseTo(Math.sqrt(5) / 64, 14);
  });

  it("includes all three threshold boundaries and rejects nine hits", () => {
    const rows = fixture();
    expect(assessRotation(rows)).toEqual({
      valid: true,
      passes: true,
      metrics: { hits: 10, worstFullError: 0.001, worstQuietError: 1e-12 },
    });
    rows[0]!.half = 0.00499;
    expect(assessRotation(rows)).toMatchObject({
      valid: true,
      passes: false,
      metrics: { hits: 9 },
    });
  });

  it.each([
    { aligned: 0.1, half: 0.2, full: 0.098 },
    { quietAligned: 0.5, quietHalf: 0.5 - 2e-12, quietFull: 0.5 },
    { quietAligned: 0.5, quietHalf: 0.5, quietFull: 0.5 + 2e-12 },
  ])("invalidates the result if any control fails %o", (change) => {
    const rows = fixture();
    Object.assign(rows[0]!, change);
    expect(assessRotation(rows)).toMatchObject({
      valid: false,
      passes: false,
      metrics: { hits: 10 },
    });
  });

  it("requires twelve distinct bounded seeds and finite distances within the plate diameter", () => {
    expect(() => assessRotation(fixture().slice(1))).toThrow();
    expect(() => assessRotation([...fixture(), fixture()[0]!])).toThrow();
    for (const change of [
      { seed: 2 },
      { seed: -1 },
      { seed: 0.5 },
      { seed: 2 ** 32 },
      { aligned: -0.1 },
      { half: Infinity },
      { full: NaN },
      { quietAligned: 2.01 },
      { quietHalf: undefined },
      { quietFull: -1 },
    ]) {
      const rows = fixture();
      Object.assign(rows[0]!, change);
      expect(() => assessRotation(rows)).toThrow();
    }
  });
});
