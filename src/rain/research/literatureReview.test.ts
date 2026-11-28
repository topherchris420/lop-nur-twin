import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import corpus from "../data/corpus.json" with { type: "json" };

describe("November literature review", () => {
  it("lists every pinned paper exactly once in the revision queue", () => {
    const review = readFileSync(
      new URL("../../../docs/RAIN_LITERATURE_REVIEW.md", import.meta.url),
      "utf8",
    );
    const titles = review
      .split("## Paper-by-paper revision queue")[1]!
      .split("## Digital flies")[0]!
      .split("\n")
      .map((line) => /^\| ([^|]+)\|/.exec(line)?.[1]?.trim())
      .filter((title) => title && title !== "Pinned manuscript" && !/^-+$/.test(title));
    expect(titles.sort()).toEqual(
      corpus.files.map(({ path }) => path.replace(/\.md$/, "")).sort(),
    );
  });

  it("checks the curvature from the metric rather than an entanglement label", () => {
    // For a metric dα² + f(α)² dβ², R = -2 f''/f away from the poles.
    for (const alpha of [0.13, Math.PI / 4, 1.39]) {
      const f = Math.sin(alpha) * Math.cos(alpha);
      const fSecond = -2 * Math.sin(2 * alpha);
      expect((-2 * fSecond) / f).toBeCloseTo(8, 12);
    }
  });

  it("exhibits an L² counterexample to the manuscript pointwise bound", () => {
    const epsilon = 0.01;
    const endpointResidual = 1 - epsilon;
    const residualL2 = Math.sqrt(epsilon * (1 - epsilon));
    expect(endpointResidual).toBeGreaterThan(9 * residualL2);
  });

  it("checks the free-walk dispersion in the corrected normalization", () => {
    const m = 0.8;
    const k = 1.3;
    const continuum = Math.hypot(m, k);
    const error = (dt: number) =>
      Math.acos(Math.cos(m * dt) * Math.cos(k * dt)) / dt - continuum;
    // Fixed nonzero mode, c = 1, dx = dt. This is not a hardware test.
    expect(error(0.1)).toBeCloseTo(-0.001183260073, 10);
    expect(error(0.05) / error(0.025)).toBeCloseTo(4, 2);
  });
});
