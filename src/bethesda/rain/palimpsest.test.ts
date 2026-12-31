import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { sha256Json } from "../../rain/sha256";
import Palimpsest from "./PalimpsestView";
import { poem, salon } from "./salon001";
import {
  compareClouds,
  compareHistories,
  condition,
  distance,
  evolve,
  initialDesign,
  project,
  scatter,
  sequences,
  times,
  tones,
} from "./palimpsest";

describe("The Palimpsest, synthetic patterns only", () => {
  it("keeps every grain on the plate and leaves its inputs untouched", () => {
    const x = scatter(100, 512),
      before = x.slice();
    expect(scatter(101, 512)).not.toEqual(x);
    expect(evolve(x, 0, 5)).toEqual(x);
    for (const hz of tones) {
      const y = evolve(x, hz, 120);
      for (let i = 0; i < y.length; i += 2)
        expect(Math.hypot(y[i]!, y[i + 1]!)).toBeLessThanOrEqual(1 + 1e-12);
    }
    expect(x).toEqual(before);
  });
  it("uses only the inherited positions and the new tone", () => {
    const x = scatter(27, 32);
    const { A, B, C, D, E } = sequences(27);
    expect([A, B, C, D]).toEqual([
      [220, 330],
      [330, 220],
      [440, 440],
      [0, 0],
    ]);
    expect(E).toEqual(sequences(27).E);
    expect(condition(x, [...A, 440])).not.toEqual(condition(x, [...B, 440]));
    expect(evolve(evolve(x, 330, 2), 330, 3)).toEqual(evolve(x, 330, 5));
    expect(condition(x, D)).toEqual(x);
  });
  it("matches a known projection and ignores point ordering", () => {
    const p = project(Float64Array.of(0, 0, 1, 0));
    expect(distance(p, project(Float64Array.of(1, 0, 0, 0)))).toBe(0);
    const expected =
      Array.from({ length: 8 }, (_, i) => Math.abs(Math.cos((i * Math.PI) / 8))).reduce(
        (a, b) => a + b,
        0,
      ) / 16;
    expect(distance(p, project(new Float64Array(4)))).toBeCloseTo(expected, 12);
  });
  it("excludes same-start comparisons and keeps negative contrasts", () => {
    const a = Float64Array.of(0),
      b = Float64Array.of(1);
    expect(compareClouds([a, b], [b, a])).toEqual({
      within: 1,
      between: 0,
      excess: -1,
      pairs: [{ i: 0, j: 1, aa: 1, bb: 1, ab: 0, ba: 0 }],
    });
  });
  it("replays a design, saves all pairs and isolates every probe", () => {
    const first = compareHistories(initialDesign);
    expect(first.seeds).toEqual([1701, 1702, 1703, 1704, 1705, 1706]);
    expect(first.points.map((p) => p.seconds)).toEqual(times);
    const second = compareHistories({ ...initialDesign, probe: 330 });
    for (const [i, p] of first.points.entries()) {
      expect(p.pattern.pairs).toHaveLength(15);
      expect(p.motion.pairs).toHaveLength(15);
      expect(p.pattern).toEqual(second.points[i]!.pattern);
      expect(p.motion).not.toEqual(second.points[i]!.motion);
    }
    expect(sha256Json(first)).toBe(sha256Json(compareHistories(initialDesign)));
  });
  it("gives zero excess after reset or for identical histories at all times", () => {
    for (const design of [
      { ...initialDesign, reset: true },
      { ...initialDesign, other: "A" as const },
    ]) {
      for (const p of compareHistories(design).points) {
        expect(p.pattern.excess).toBe(0);
        expect(p.motion.excess).toBe(0);
        expect(p.pattern.within).toBeGreaterThan(0);
      }
    }
  });
  it("rejects invalid designs and unpaired samples", () => {
    for (const seed of [-1, 0, 0.1, NaN, 1000000])
      expect(() => compareHistories({ ...initialDesign, seed })).toThrow();
    expect(() => scatter(1, 32769)).toThrow();
    expect(() => evolve(scatter(1, 1), 440, 0.1)).toThrow();
    expect(() => distance(Float64Array.of(0), Float64Array.of(1, 2))).toThrow();
    expect(() => compareClouds([], [])).toThrow();
  });
  it("keeps the withdrawal, objections and poem with the external discussion", () => {
    expect(salon.map((s) => s.name)).toEqual(
      Array(2).fill(["James", "Luca", "Jasmine", "Elena"]).flat(),
    );
    expect(salon[4].quote).toContain("withdrawing");
    expect(salon[6].quote).toContain("computer remembers");
    const archive = readFileSync(
      new URL("../../../docs/SALON_001.md", import.meta.url),
      "utf8",
    ).replace(/^> ?/gm, "");
    for (const turn of salon) expect(archive.replace(/\s+/g, " ")).toContain(turn.quote);
    expect(archive).toContain(poem);
    const html = renderToStaticMarkup(
      createElement(Palimpsest, { room: "Salon 001", change: () => {} }),
    );
    expect(html).toContain("Independent reviews pending");
    expect(html).toContain("Sound off");
    expect(html).toContain("No calculation yet");
  });
  it("does not send, import, persist or authorize sessions", () => {
    for (const file of [
      "palimpsest.ts",
      "palimpsestPlate.ts",
      "PalimpsestView.tsx",
      "PalimpsestExperiment.tsx",
      "salon001.ts",
    ]) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(source).not.toMatch(
        /fetch\(|sendBeacon|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|studioProtocol|liveStudy|authorize\(/,
      );
    }
  });
});
