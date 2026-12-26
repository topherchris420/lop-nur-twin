import { describe, expect, it } from "vitest";
import { attackMethod, attackStudy } from "./attackStudy";
import { episode } from "./commons";

// Independent check via the convolution with the impulse response. Nested
// integration uses neither the worksheet's fitted constants nor its mesh.
function average(end: number, n: number, value: (t: number) => number) {
  let sum = value(0) + value(end);
  for (let i = 1; i < n; i++) sum += (i % 2 ? 4 : 2) * value((i * end) / n);
  return sum / (3 * n);
}

function reference(index: number, u: number) {
  const { mass, damping, stiffness, force } = episode.held_out[index]!.oscillator;
  const g = damping / (2 * mass),
    delay = 8 / g;
  const w = u * Math.sqrt(stiffness / mass);
  const wd = Math.sqrt(stiffness / mass - g * g);
  function position(t: number, offset: number) {
    return (
      t *
      average(
        t,
        2048,
        (s) =>
          ((force / mass) *
            Math.cos(w * (s - offset)) *
            Math.exp(-g * (t - s)) *
            Math.sin(wd * (t - s))) /
          wd,
      )
    );
  }
  const rms = (start: number, offset: number) =>
    Math.sqrt(average(10, 256, (t) => position(t + start, offset) ** 2));
  return {
    early: () => rms(0, 0),
    late: () => rms(delay, delay),
    continuous: () => rms(delay, 0),
    sparse: () =>
      Math.sqrt(
        Array.from({ length: 101 }, (_, j) => position(j / 10, 0) ** 2).reduce(
          (a, b) => a + b,
          0,
        ) / 101,
      ),
  };
}

describe("Local attack worksheet", () => {
  it("refuses unknown systems before calculation", () => {
    for (const i of [NaN, Infinity, -1, 0.1, 12, 10000]) {
      expect(() => attackStudy(i)).toThrow(RangeError);
    }
  });
  it("matches an impulse-response integral from rest with both drive conventions", () => {
    const row = attackStudy(2).rows[10]!;
    expect(row.u).toBe(1);
    const check = reference(2, row.u);
    for (const key of ["early", "late", "continuous"] as const)
      expect(row[key]).toBeCloseTo(check[key](), 6);
  });
  it("recovers the archived system 10 winner when weighting 101 samples equally", () => {
    const r = attackStudy(9);
    const sparse = r.rows.map(({ u }) => ({ u, rms: reference(9, u).sparse() }));
    const winner = sparse.sort((a, b) => b.rms - a.rms)[0]!;
    expect(winner.u).toBe(episode.held_out[9]!.u_template);
    expect(winner.u).not.toBe(r.early.u);
  });
  it("keeps a null shift even when switching the phase convention changes the answer", () => {
    const r = attackStudy(3);
    expect([r.early.u, r.late.u, r.continuous.u]).toEqual([0.96, 0.96, 0.94]);
    expect(r.shift).toBe(0);
    expect(r.phaseSensitive).toBe(true);
    expect(r.stable).toBe(true);
  });
  it("flags close runners-up, grid boundaries and differing sparse estimates", () => {
    const r = attackStudy(1);
    expect(r.late.nearTie).toBe(true);
    expect(r.late.gap).toBeLessThan(attackMethod.tieFraction);
    expect(r.shift).toBe(0.08);
    expect(r.phaseSensitive).toBe(false);
    const edge = attackStudy(9);
    expect(edge.early.u).toBe(0.8);
    expect(edge.early.edge).toBe(true);
    expect(episode.held_out[9]!.u_template).toBe(0.92);
  });
  it("holds both meshes and grids fixed, never writing back to the demonstration", () => {
    const original = structuredClone(episode.held_out);
    expect(Object.isFrozen(attackMethod)).toBe(true);
    for (const [i, entry] of original.entries()) {
      const r = attackStudy(i);
      expect(r.method).toBe(attackMethod);
      expect(r.seconds).toBe(10);
      expect(r.intervals).toBe(2048);
      expect(r.delay).toBeCloseTo(
        (16 * entry.oscillator.mass) / entry.oscillator.damping,
        12,
      );
      expect(r.rows.map((row) => row.u)).toEqual(
        Array.from({ length: 13 }, (_, j) => (80 + 2 * j) / 100),
      );
      for (const key of ["early", "late", "continuous"] as const) {
        const ordered = r.rows.map((row) => row[key]).sort((a, b) => b - a);
        expect(r[key].rms).toBe(ordered[0]);
        expect(r[key].gap).toBeCloseTo(1 - ordered[1]! / ordered[0]!, 12);
      }
      expect(r.maxDelta).toBeGreaterThan(0);
      expect(r.maxDelta).toBeLessThan(1e-9);
      expect(r.stable).toBe(true);
      expect(r.oscillator).not.toBe(episode.held_out[i]!.oscillator);
    }
    expect(attackStudy(5)).toEqual(attackStudy(5));
    expect(episode.held_out).toEqual(original);
  });
});
