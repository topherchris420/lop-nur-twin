import { describe, expect, it } from "vitest";
import { forearmRadius, simulateSleeve } from "./cloth";

describe("the simulated sleeve", () => {
  const cloth = simulateSleeve(11, [0, -1]);
  const { around, rows, points, length } = cloth;
  const at = (i: number, j: number): [number, number, number] => {
    const k = (i * around + (j % around)) * 3;
    return [points[k]!, points[k + 1]!, points[k + 2]!];
  };
  const gap = (a: readonly number[], b: readonly number[]): number =>
    Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);

  it("is the same cloth every time, and another for another seed", () => {
    expect(simulateSleeve(11, [0, -1]).points).toEqual(points);
    expect(simulateSleeve(12, [0, -1]).points).not.toEqual(points);
  });

  it("stays on the arm: finite, outside the forearm, near it", () => {
    for (let i = 0; i < rows; i += 1) {
      for (let j = 0; j < around; j += 1) {
        const [x, y, z] = at(i, j);
        expect(Number.isFinite(x + y + z)).toBe(true);
        const r = Math.hypot(x, y / 0.84);
        expect(r).toBeGreaterThan(forearmRadius(z) - 1e-4);
        expect(r).toBeLessThan(forearmRadius(z) + 0.02);
      }
    }
  });

  it("hardly stretches", () => {
    let worst = 0;
    for (let i = 0; i + 1 < rows; i += 1) {
      for (let j = 0; j < around; j += 1) {
        const rest = length[i + 1]! - length[i]!;
        worst = Math.max(worst, gap(at(i, j), at(i + 1, j)) / rest);
      }
    }
    expect(worst).toBeLessThan(1.12);
  });

  it("folds: the radius behind the cuff rises and falls by millimetres", () => {
    const radii: number[] = [];
    for (let i = 0; i < rows; i += 1) {
      const [x, y, z] = at(i, 5);
      if (z > 0.03 && z < 0.2) radii.push(Math.hypot(x, y / 0.84) - forearmRadius(z));
    }
    expect(Math.max(...radii) - Math.min(...radii)).toBeGreaterThan(0.004);
  });
});
