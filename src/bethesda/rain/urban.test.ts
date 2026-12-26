import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import {
  area,
  cubicFeet,
  drawStudio,
  squareMetres,
  edges,
  maxBytes,
  readScreen,
  wayId,
  type Screen,
} from "./urban";
import UrbanStudio, { DesignTable } from "./UrbanStudio";
import sample from "./urban-example.json" with { type: "json" };

const parse = (data: unknown) => readScreen(JSON.stringify(data));
const reference = parse(sample);
const custom = parse({ ...sample, source: "User outline" });
const render = (s: Screen) =>
  renderToStaticMarkup(createElement(DesignTable, { s, imported: true, end: () => {} }));

describe("Mannahatta screening reader", () => {
  it("reads the DC reference lot, preserving attribution and central estimates", () => {
    expect(reference).toEqual(sample);
    expect(wayId(reference.source)).toBe("48110941");
    expect(reference.areaM2).toBeCloseTo(4633.25, 2);
    expect(reference.baselineFt3).toBeCloseTo(3287, 2);
    expect(reference.garden.retainedFt3).toBeCloseTo(2169.42, 2);
    expect(reference.paving.retainedFt3).toBeCloseTo(2465.25, 2);
    expect(wayId(custom.source)).toBeNull();
  });

  it("uses the field brief's display precision and preserves small positive volumes", () => {
    expect(squareMetres(reference.areaM2)).toBe("4,630");
    expect(cubicFeet(reference, reference.baselineFt3)).toBe("3,290");
    expect(cubicFeet(reference, 4.99)).toBe("under 10");
    expect(cubicFeet(reference, 5)).toBe("10");
    expect(cubicFeet({ ...reference, baselineFt3: 353.146 }, 0.4)).toBe("under 1");
    expect(cubicFeet({ ...reference, baselineFt3: 353.147 }, 0)).toBe("0");
  });

  it("rejects malformed or oversized input, extra keys and untrusted source text", () => {
    expect(() => readScreen("wrong")).toThrow();
    expect(() => readScreen(" ".repeat(maxBytes) + JSON.stringify(sample))).toThrow();
    for (const patch of [
      { format: "mannahatta-urban-v2" },
      { source: "https://www.openstreetmap.org/way/48110941" },
      { source: sample.source + "?lat=2" },
      { source: sample.source + "\n" },
      { source: "<svg/>" },
      { prompt: "should never be accepted" },
      { garden: { ...sample.garden, constructor: "extra" } },
      { trees: 1 },
    ])
      expect(() => parse({ ...sample, ...patch })).toThrow();
  });

  it("rejects invalid geometry, shares, depths and impossible volumes", () => {
    const a = reference.corners;
    for (const patch of [
      { corners: a.slice(0, 2) },
      { corners: [...a, a[0]] },
      { corners: [a[0], a[9], a[1], a[10], ...a.slice(2)] },
      { corners: [[0, 89], ...a.slice(1)] },
      { corners: [[0, 0, 1], ...a.slice(1)] },
      { corners: Array.from({ length: 41 }, () => a[0]) },
      { areaM2: sample.areaM2 * 2 },
      { rainIn: 0 },
      { rainIn: 21 },
      { baselineFt3: 1e5 },
      { garden: { ...sample.garden, retainedFt3: -1 } },
      { paving: { ...sample.paving, retainedFt3: sample.baselineFt3 + 1 } },
      { garden: { ...sample.garden, percent: 16 } },
      { paving: { ...sample.paving, percent: 0.5 } },
    ])
      expect(() => parse({ ...sample, ...patch })).toThrow();
    expect(() =>
      readScreen(JSON.stringify(sample).replace('"rainIn":1', '"rainIn":1e500')),
    ).toThrow();
    const low = { retainedFt3: 0 };
    expect(
      parse({
        ...sample,
        rainIn: 0.1,
        baselineFt3: 0,
        garden: { ...low, percent: 1 },
        paving: { ...low, percent: 5 },
      }).baselineFt3,
    ).toBe(0);
  });
});

describe("Urban Studio", () => {
  it("keeps the same outline for all four seats and conserves area for every orientation", () => {
    const saved = structuredClone(reference);
    for (const entry of edges) {
      for (const [g, p] of [
        [1, 5],
        [6, 30],
        [15, 50],
      ] as const) {
        const s = {
          ...reference,
          garden: { ...reference.garden, percent: g },
          paving: { ...reference.paving, percent: p },
        };
        const { ring, plates, scale } = drawStudio(s, entry);
        expect(area(ring) / scale ** 2).toBeCloseTo(s.areaM2, 4);
        expect(plates.map((x) => x.name)).toEqual(PERSPECTIVES);
        expect(new Set(plates.map((x) => x.reviewer))).toEqual(new Set(PERSPECTIVES));
        const shares = (parts: Screen["corners"][]) =>
          parts.map((part) => (100 * area(part)) / area(ring));
        for (const plate of plates) {
          expect(plate.reviewer).not.toBe(plate.name);
          const garden = shares(plate.garden);
          const paving = shares(plate.paving);
          expect(garden.reduce((a, b) => a + b, 0)).toBeCloseTo(
            plate.name === "Jasmine" ? 0 : g,
            5,
          );
          expect(paving.reduce((a, b) => a + b, 0)).toBeCloseTo(
            plate.name === "Elena" || plate.name === "Jasmine" ? p : 0,
            5,
          );
          if (plate.name === "Luca") {
            expect(garden).toHaveLength(2);
            expect(garden[0]).toBeCloseTo(g / 2, 5);
            expect(garden[1]).toBeCloseTo(g / 2, 5);
          }
        }
      }
    }
    expect(reference).toEqual(saved);
  });

  it("moves the threshold and far garden with the entrance, never the screening numbers", () => {
    const north = drawStudio(reference, "North");
    const south = drawStudio(reference, "South");
    expect(north.ring).toEqual(south.ring);
    const gardenY = (study: typeof north) => study.plates[0]!.garden[0]!.map((p) => p[1]);
    const pavingY = (study: typeof north) => study.plates[1]!.paving[0]!.map((p) => p[1]);
    expect(Math.min(...gardenY(north))).toBeGreaterThan(Math.max(...pavingY(north)));
    expect(Math.max(...gardenY(south))).toBeLessThan(Math.min(...pavingY(south)));
    expect(north).toEqual(drawStudio(reference, "North"));
  });

  it("requires a human start and distinguishes estimates from the scripted drawings", () => {
    const initial = renderToStaticMarkup(createElement(UrbanStudio));
    expect(initial).toContain("Start design round");
    expect(initial).not.toContain("Pin this sketch");
    expect(initial).toContain("Mannahatta × OpenCities");
    expect(initial).toContain("© OpenStreetMap contributors");
    expect(initial).toContain("ODbL 1.0");
    expect(initial).toContain("https://phaseroot.vercel.app/city?lot=48110941");
    const local = render(custom);
    expect(local).toContain("Imported screening · unverified");
    expect(local).toContain("Never add these values");
    expect(local).toContain("Scripted concepts");
    expect(local).toContain("Exhibit all four");
    expect(local).not.toMatch(/\?lot=|NaN|Infinity|48110941|-77\.0104426/);
    expect(initial + local).not.toMatch(/<a\s|href=|window\.open/);
    expect(initial).toContain("www.openstreetmap.org/copyright");
    for (const seat of PERSPECTIVES) expect(local).toContain(seat);
    for (const id of ["48102054", "52299330", "12345678"]) {
      const html = render(
        parse({ ...sample, source: sample.source.replace("48110941", id) }),
      );
      expect(html.includes("city?lot=" + id)).toBe(id !== "12345678");
    }
  });

  it("does not persist, upload, fetch a viewer or call the live runner", () => {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
    expect(read("UrbanStudio.tsx") + read("urban.ts")).not.toMatch(
      /localStorage|sessionStorage|indexedDB|sendBeacon|fetch\(|XMLHttpRequest|WebSocket|<iframe|studioPath|dangerouslySetInnerHTML/,
    );
  });
});
