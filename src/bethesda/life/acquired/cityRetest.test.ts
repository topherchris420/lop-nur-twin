import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CityArm, CityPeriod, CityResult } from "./cityStudy.js";
import {
  CITY_RETEST,
  CITY_RETEST_SIZING,
  analyticPairs,
  judgeCityRetest,
  mealsPerDay,
  planCityRetest,
  type CityRetestProtocol,
} from "./cityRetest.js";

/** A 96 h record with `perPeriod` meals in each 3 h period after the first day. */
function record(
  seed: number,
  arm: CityArm,
  perPeriod: number,
  opts: { trapped?: boolean; physics?: string; drop?: number } = {},
): CityResult {
  const periods: CityPeriod[] = [];
  for (let h = 3; h <= 96; h += 3) {
    if (h === opts.drop) continue;
    periods.push({
      h,
      meals: h <= 24 ? 5 : perPeriod,
      fedJ: perPeriod * 0.1,
      spentJ: 0.2,
      maintenanceJ: 0,
      recoveryBouts: 0,
      flownM: 100,
      reserve: 0.5,
      meanReserve: 0.5,
      insideS: 0,
      stays: 0,
      ...(arm === "layer" ? { layerActs: h >= 6 ? 1 : 0 } : {}),
    });
  }
  return {
    seed,
    arm,
    periods,
    collision: {
      physics: opts.physics ?? "digital-fly/9",
      sampledS: 96 * 3600,
      insideS: opts.trapped ? 600 : 0,
      stays: opts.trapped ? [{ h: 30, at: [0, 0, 0], in: "b", leftH: null }] : [],
      trapped: !!opts.trapped,
      longestFastH: 5,
      fastAtEndH: 1,
    },
    wallS: 1,
  };
}

const protocol = (seeds: number[]): CityRetestProtocol => ({
  id: "test",
  physics: "digital-fly/9",
  hours: 96,
  everyH: 3,
  fromH: 24,
  toH: 96,
  deltaMealsPerDay: 3,
  seeds,
});

describe("the city retest's sample size", () => {
  it("follows the normal approximation", () => {
    const a = analyticPairs(8, 3);
    expect(a.superiority).toBeCloseTo(((1.959964 + 0.841621) * 8) ** 2 / 9, 3);
    expect(a.equivalence).toBeCloseTo(((1.959964 + 1.281552) * 8) ** 2 / 9, 3);
  });

  it("is a multiple of four that a pilot can raise and never lower", () => {
    // Spreads near δ keep n small, so the simulations stay within the fast tier's time.
    const repairedOrganism = [28, 29, 30, 29, 28, 30];
    const small = { simulations: 60 };
    const none = planCityRetest(
      { repairedOrganism, pilotDiffs: [] },
      { ...CITY_RETEST_SIZING, ...small },
    );
    const tight = planCityRetest(
      { repairedOrganism, pilotDiffs: [0.1, -0.1, 0.2, -0.2] },
      { ...CITY_RETEST_SIZING, ...small },
    );
    const wide = planCityRetest(
      { repairedOrganism, pilotDiffs: [-4, 3, 2, -3, 4, -2] },
      { ...CITY_RETEST_SIZING, ...small },
    );
    expect(none.pairs % 4).toBe(0);
    expect(tight.pairs).toBe(none.pairs);
    expect(wide.pairs).toBeGreaterThan(none.pairs);
    expect(wide.plannedSd).toBeCloseTo(wide.pilot.sd, 12);
    expect(none.seeds).toEqual({
      first: CITY_RETEST_SIZING.firstSeed,
      last: CITY_RETEST_SIZING.firstSeed + none.pairs - 1,
    });
    expect(
      CITY_RETEST_SIZING.pilotSeeds.every((s) => s < CITY_RETEST_SIZING.firstSeed),
    ).toBe(true);
  });
});

describe("judging the city retest", () => {
  it("counts meals per day over hours 24 to 96", () => {
    // 24 periods of 2 meals over 72 h: 16 a day.
    expect(mealsPerDay(record(1, "organism", 2), 24, 96)).toBe(16);
  });

  it("calls a benefit, a harm, equivalence or nothing from the interval", () => {
    const seeds = Array.from({ length: 12 }, (_, i) => i + 1);
    const judge = (layer: (s: number) => number) =>
      judgeCityRetest(
        seeds.flatMap((s) => [record(s, "organism", 3), record(s, "layer", layer(s))]),
        protocol(seeds),
      );
    expect(judge(() => 4).primary.verdict).toBe("benefit"); // +8 a day
    expect(judge(() => 2).primary.verdict).toBe("harm");
    expect(judge(() => 3).primary.verdict).toBe("equivalent");
    const noisy = judge((s) => (s % 2 ? 6 : 0)); // ±24 a day
    expect(noisy.primary.verdict).toBe("inconclusive");
    expect(noisy.complete).toBe(true);
    expect(noisy.secondary.layerActed.lives).toBe(12);
  });

  it("reports trapped lives, missing and invalid records, and fills nothing", () => {
    const rows = [
      record(1, "organism", 3, { trapped: true }),
      record(1, "layer", 3),
      record(2, "organism", 3, { physics: "digital-fly/8" }),
      record(2, "layer", 3, { drop: 48 }),
      record(3, "organism", 3),
      record(9, "layer", 3),
    ];
    const r = judgeCityRetest(rows, protocol([1, 2, 3]));
    expect(r.complete).toBe(false);
    expect(r.problems).toEqual([
      "records for seeds outside the protocol: 9",
      "seed 2 organism: physics digital-fly/8",
      "seed 2 layer: periods do not match the protocol",
      "seed 3 layer: 0 records",
    ]);
    expect(r.pairs).toBe(2);
    expect(r.trapped).toEqual({ organism: [1], layer: [] });
    expect(r.sensitivity.withoutTrapped.pairs).toBe(1);
  });
});

describe("the frozen protocol", () => {
  it("has the sample its rule gives from the committed records and the pilot", () => {
    const flies = "docs/benchmarks/echo-collision/2026-11-03/flies";
    const repairedOrganism = readdirSync(flies)
      .filter((f) => /^repaired-\d+\.jsonl$/.test(f))
      .sort()
      .map((f) => {
        const meals = readFileSync(`${flies}/${f}`, "utf8")
          .trim()
          .split("\n")
          .map((l) => JSON.parse(l) as { kind: string; h: number; meals: number })
          .filter((l) => l.kind === "period" && l.h > 24 && l.h <= 96)
          .reduce((s, l) => s + l.meals, 0);
        return (meals * 24) / 72;
      });
    const pilotDir = "docs/benchmarks/echo-acquired/2026-12-21-pilot";
    const pilot = readdirSync(pilotDir)
      .filter((f) => f.endsWith(".jsonl"))
      .flatMap((f) =>
        readFileSync(`${pilotDir}/${f}`, "utf8")
          .trim()
          .split("\n")
          .map((l) => JSON.parse(l) as CityResult),
      );
    const pilotDiffs = CITY_RETEST_SIZING.pilotSeeds.map((seed) => {
      const of = (arm: CityArm) => pilot.find((r) => r.seed === seed && r.arm === arm)!;
      return mealsPerDay(of("layer"), 24, 96) - mealsPerDay(of("organism"), 24, 96);
    });
    expect(repairedOrganism).toHaveLength(36);
    expect(pilot).toHaveLength(12);
    const plan = planCityRetest({ repairedOrganism, pilotDiffs });
    expect(CITY_RETEST.seeds).toEqual(
      Array.from({ length: plan.pairs }, (_, i) => plan.seeds.first + i),
    );
    expect(CITY_RETEST.seeds.some((s) => CITY_RETEST_SIZING.pilotSeeds.includes(s))).toBe(
      false,
    );
    // The pilot is development: the judge refuses it as the confirmatory record.
    expect(judgeCityRetest(pilot, CITY_RETEST).complete).toBe(false);
  }, 60_000);
});
