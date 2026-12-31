import { afterEach, describe, expect, it, vi } from "vitest";
import { sha256Json } from "../../rain/sha256";
import {
  planReplication,
  replicationTolerance,
  runPrimary,
  runBlind,
  stageComparison,
  unblind,
} from "./blindReplication";
import { exploreThreshold } from "./foundryInstrument";
import * as toy from "./palimpsest";

afterEach(() => vi.restoreAllMocks());

// Synthetic test data pass through the real seals. Never start the simulator.
function fixture(first: number, second: number) {
  const instrument = vi.spyOn(toy, "compareHistories").mockImplementation((design) => {
    const excess = design.seed === 1 ? first : second;
    const pattern = {
      between: Math.max(0, excess),
      within: Math.max(0, -excess),
      excess,
      pairs: Array.from({ length: 15 }, (_, i) => ({
        i,
        j: i + 1,
        aa: 0,
        bb: 0,
        ab: 0,
        ba: 0,
      })),
    };
    return {
      schema: "palimpsest-toy/v1",
      source: "fixture",
      design,
      seeds: Array.from({ length: 6 }, (_, i) => design.seed + i),
      count: 512,
      axes: 8,
      interval: 0.5,
      conditioningSecondsPerDrive: 5,
      probeSeconds: 5,
      sequences: { A: [220, 330, 440], comparison: [330, 220, 440] },
      points: toy.times.map((seconds) => ({ seconds, pattern, motion: pattern })),
    };
  });
  const plan = planReplication(
    1,
    11,
    "d1593549-f2d5-45ce-8081-f493fac118ac",
    sha256Json("fixture"),
  );
  const approval = (digest: string, operator = "PrivateLabel") => ({
    reviewed: true,
    typedPrefix: digest.slice(0, 8),
    operator,
  });
  const primary = runPrimary(plan, approval(plan.digest));
  const repeat = runBlind(
    primary.task,
    approval(primary.task.digest, "OtherPrivateLabel"),
  );
  const pending = stageComparison(primary, JSON.stringify(repeat));
  const report = unblind(pending, approval(pending.digest));
  instrument.mockClear();
  return { report, instrument };
}

describe("Palimpsest sensitivity instrument", () => {
  it("moves only the interval, includes its boundary, and preserves the registered comparison", () => {
    const { report, instrument } = fixture(-0.125, 0.25);
    const original = structuredClone(report);
    const registered = exploreThreshold(report);
    const below = exploreThreshold(report, 0.125 - Number.EPSILON);
    const edge = exploreThreshold(report, 0.125);
    expect(registered.data).toMatchObject({
      reportDigest: report.digest,
      registeredOutcome: "conflicting",
      exploratory: "conflicting",
      registeredTolerance: replicationTolerance,
      threshold: replicationTolerance,
      primaryExcess: -0.125,
      repeatExcess: 0.25,
      boundary: 0.125,
    });
    expect(below.data.exploratory).toBe("conflicting");
    expect(edge.data.exploratory).toBe("inconclusive");
    expect(edge.data.registeredOutcome).toBe("conflicting");
    expect(edge.span).toBe(registered.span);
    expect(edge.svg).not.toEqual(registered.svg);
    expect(exploreThreshold(report)).toEqual(registered);
    expect(report).toEqual(original);
    expect(instrument).not.toHaveBeenCalled();
  });

  it.each([
    [0, 0, "inconclusive", "inconclusive"],
    [0.1, 0, "inconclusive", "inconclusive"],
    [-0.1, -0.2, "consistent", "consistent"],
    [0.1, replicationTolerance, "inconclusive", "consistent"],
    [-replicationTolerance, 0.1, "inconclusive", "conflicting"],
  ] as const)("checks exact and near-zero values %s, %s", (a, b, fixed, atZero) => {
    const { report } = fixture(a, b);
    const { data, span } = exploreThreshold(report, 0);
    expect(span).toBeGreaterThan(0);
    expect(data.registeredOutcome).toBe(fixed);
    expect(data.exploratory).toBe(atZero);
    expect(exploreThreshold(report, span).data.exploratory).toBe("inconclusive");
  });

  it("exports static SVG with exact values and report trace, withholding operator and plan details", () => {
    const { report } = fixture(0.00000123456789, 0.000555555);
    const { svg, data } = exploreThreshold(report);
    expect(svg).toContain(report.digest);
    expect(svg).toContain("plate radii");
    expect(svg).toContain("120 s");
    expect(svg).not.toMatch(
      /<script|<foreignObject|href=|onload=|PrivateLabel|NaN|Infinity/i,
    );
    expect(svg).not.toContain(report.request.primary.plan.studyId);
    expect(svg).not.toContain(report.request.primary.plan.roundDigest);
    expect(JSON.parse(svg.match(/<metadata>(.*)<\/metadata>/)![1]!)).toEqual(data);
    expect(data).toMatchObject({
      authorizes_execution: false,
      scientificEvidence: false,
    });
  });

  it("fails closed on bad tolerances, changes to sealed fields or unverified output", () => {
    const { report, instrument } = fixture(0.1, 0.2);
    for (const n of [-1, 2.1, NaN, Infinity])
      expect(() => exploreThreshold(report, n)).toThrow();
    for (const patch of [
      { digest: "<script/>" },
      { primaryExcess: 0.3 },
      { repeatExcess: 0.4 },
      { outcome: "inconclusive" },
      { authorizes_execution: true },
      { scope: "<script/>" },
    ])
      expect(() => exploreThreshold({ ...report, ...patch } as never)).toThrow();
    expect(instrument).not.toHaveBeenCalled();
  });
});
