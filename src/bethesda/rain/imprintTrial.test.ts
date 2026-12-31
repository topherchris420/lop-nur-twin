import { expect, it, vi } from "vitest";
import { assessImprint, measureImprint } from "./imprintTrial";
import { evolve, scatter } from "./palimpsest";

// No plate code runs. All final clouds and verdict rows are hand-set fixtures.
vi.mock("./palimpsest", () => ({ scatter: vi.fn(), evolve: vi.fn() }));

function cloud(x: number, y: number, count = 1024) {
  const points = new Float64Array(2 * count);
  for (let i = 0; i < points.length; i += 2) points.set([x, y], i);
  return points;
}

it("starts four matched histories, applies five seconds per drive and subtracts moments", () => {
  vi.mocked(scatter).mockReturnValue(cloud(0.25, 0.5, 256));
  const mixed = cloud(1, 0);
  mixed.set(cloud(0.5, 0.5, 512), 1024);
  // Forward Q = (1/2, 1/4), reverse Q = (-1/4, 0).
  for (const final of [mixed, cloud(0, 0.5), cloud(0, 0.5), cloud(0.5, 0.5)]) {
    vi.mocked(evolve)
      .mockImplementationOnce((xy) => xy.slice())
      .mockImplementationOnce((xy) => xy.slice())
      .mockReturnValueOnce(final);
  }
  expect(measureImprint(7)).toEqual({
    seed: 7,
    x: 0.75,
    y: 0.25,
    controlX: -0.25,
    controlY: -0.5,
  });
  expect(scatter).toHaveBeenCalledExactlyOnceWith(7, 256);
  const calls = vi.mocked(evolve).mock.calls;
  expect(calls.map(([, hz, seconds]) => [hz, seconds])).toEqual(
    [220, 330, 440, 330, 220, 440, 220, 440, 440, 440, 220, 440].map((hz) => [hz, 5]),
  );
  const expected = new Float64Array(2048);
  for (let i = 0; i < expected.length; i += 8)
    expected.set([0.25, 0.5, -0.5, 0.25, -0.25, -0.5, 0.5, -0.25], i);
  for (const i of [0, 3, 6, 9]) expect(calls[i]![0]).toEqual(expected);
});

function fixture() {
  return Array.from({ length: 32 }, (_, seed) => ({
    seed,
    x: 0,
    y: 0,
    controlX: 0,
    controlY: 0,
  }));
}

it("averages signed vectors before measuring length and includes the effect threshold", () => {
  const rows = fixture();
  rows[0]!.y = -0.096;
  expect(assessImprint(rows)).toMatchObject({
    valid: true,
    passes: true,
    metrics: { x: 0, y: -0.003, length: 0.003 },
  });
  rows[1]!.y = 0.096;
  expect(assessImprint(rows)).toMatchObject({
    valid: true,
    passes: false,
    metrics: { length: 0 },
  });
});

it("invalidates even cancelling control leaks and treats the limit as exclusive", () => {
  const rows = fixture();
  rows[0]!.x = 0.25;
  rows[0]!.controlY = 1e-8;
  rows[1]!.controlY = -1e-8;
  expect(assessImprint(rows)).toMatchObject({
    valid: false,
    passes: false,
    metrics: { controlLength: 0, maxControlLength: 1e-8 },
  });
  rows[0]!.controlY = 0;
  rows[1]!.controlY = -0.5e-8;
  expect(assessImprint(rows)).toMatchObject({ valid: true, passes: true });
});

it("measures both axes of the mean effect and the control", () => {
  const rows = fixture();
  rows[0]!.x = 3 / 32;
  rows[1]!.y = -4 / 32;
  rows[2]!.controlX = 8e-9;
  rows[2]!.controlY = 8e-9;
  const { valid, passes, metrics } = assessImprint(rows);
  expect(valid).toBe(false);
  expect(passes).toBe(false);
  expect(metrics).toMatchObject({
    x: 3 / 1024,
    y: -4 / 1024,
    length: 5 / 1024,
    controlX: 8e-9 / 32,
    controlY: 8e-9 / 32,
  });
  expect(metrics.controlLength).toBeCloseTo((Math.SQRT2 * 8e-9) / 32, 16);
});

it("rejects incomplete or duplicate batches, bad seeds and impossible vectors", () => {
  const rows = fixture();
  expect(() => assessImprint(rows.slice(1))).toThrow();
  expect(() => assessImprint([...rows, rows[0]!])).toThrow();
  for (const change of [
    { seed: 1 },
    { seed: 2 ** 32 },
    { seed: 1.5 },
    { x: NaN },
    { controlY: Infinity },
    { x: 1.5, y: 1.5 },
    { controlX: -2.01 },
  ]) {
    const invalid = fixture();
    Object.assign(invalid[0]!, change);
    expect(() => assessImprint(invalid)).toThrow();
  }
});
