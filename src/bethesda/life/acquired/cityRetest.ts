/**
 * The acquired-search city study, again, on repaired physics and new seeds.
 *
 * The 2026-11-02 city runs (`cityStudy.ts`, seeds 61–72) found no detectable
 * benefit on day 2, −1.0 meals [−9.5, +6.4], on `digital-fly/8`, which could
 * trap a body inside a building. Those records hold no measure of it, so the
 * null cannot tell no benefit from one hidden by trapped lives. This is the
 * follow-up the claims register asks for (claim 11): `digital-fly/9`, seeds
 * that no acquired-search or collision study has run, every life watched for
 * a body inside a solid, and a sample sized to say something either way.
 *
 * Pure: it reads no file and runs no fly. The evaluator script reads the
 * records and calls these. See docs/ECHO_ACQUIRED_CITY_RETEST.md.
 */
import { mulberry32 } from "../../../lib/noise";
import type { CityArm, CityPeriod, CityResult } from "./cityStudy.js";
import { interval, type Interval } from "./study.js";

/**
 * How the sample is sized, fixed before the pilot below had produced a result.
 *
 * The outcome is meals per day over hours 24–96: the 96 h life of the
 * collision study, without the first day, in which the two arms are mostly
 * still the same fly. Over three days a fly's count varies far less than over
 * one (6.2 against 16.3 meals per day between the collision study's 36
 * repaired lives), which is why the outcome is not day 2 alone.
 *
 * The paired difference's spread is planned as the larger of two numbers:
 * √2 times the between-fly spread of the repaired organism lives, which is the
 * spread if the arms were uncorrelated, and the pilot's own. The 2026-11-02
 * arms were correlated (r = 0.59), but trapped lives, which ate nothing in
 * either arm, inflate that, so none of it is assumed. A pilot can only raise n.
 */
export interface CitySizing {
  deltaMealsPerDay: number;
  alpha: number;
  power: number;
  multipleOf: number;
  pilotSeeds: readonly number[];
  firstSeed: number;
  simulations: number;
  simulationSeed: number;
}

export const CITY_RETEST_SIZING: Readonly<CitySizing> = Object.freeze({
  /** The smallest change worth detecting: about a tenth of 28.9 meals a day. */
  deltaMealsPerDay: 3,
  /** Two-sided, for the 95% interval the study reports. */
  alpha: 0.05,
  /** For a benefit of δ, and for showing equivalence when there is none. */
  power: 0.8,
  /** Lives run four to a job, so n is a multiple of this. */
  multipleOf: 4,
  /** Development seeds for the pilot. Never part of the confirmatory set. */
  pilotSeeds: Object.freeze([2001, 2002, 2003, 2004, 2005, 2006]),
  /** The confirmatory seeds start here and run consecutively. */
  firstSeed: 2101,
  /** Monte Carlo check of the analytic n with the study's own interval. */
  simulations: 400,
  simulationSeed: 0x5ee1,
});

/** The study's window and outcome. */
export const CITY_RETEST_WINDOW = Object.freeze({
  hours: 96,
  everyH: 3,
  fromH: 24,
  toH: 96,
  physics: "digital-fly/9",
});

/** Meals per day over the window, for one life. */
export function mealsPerDay(r: CityResult, fromH: number, toH: number): number {
  return (windowSum(r, fromH, toH, (p) => p.meals) * 24) / (toH - fromH);
}

function windowSum(
  r: CityResult,
  fromH: number,
  toH: number,
  f: (p: CityPeriod) => number,
): number {
  return r.periods
    .filter((p) => p.h > fromH && p.h <= toH + 1e-9)
    .reduce((sum, p) => sum + f(p), 0);
}

function sampleSd(values: readonly number[]): number {
  const n = values.length;
  if (n < 2) return NaN;
  const m = values.reduce((a, b) => a + b, 0) / n;
  return Math.sqrt(values.reduce((s, v) => s + (v - m) ** 2, 0) / (n - 1));
}

/** Standard normal quantiles for the sizing's alpha (two-sided 0.05) and power (0.8, one- and two-sided). */
const Z = {
  alpha: 1.959963984540054,
  power: 0.8416212335729143,
  powerTwo: 1.2815515655446004,
};

/**
 * Analytic pairs needed, by a normal approximation: to show a benefit of δ
 * (the interval's low end above 0) and to show equivalence when there is no
 * effect (the whole interval inside ±δ).
 */
export function analyticPairs(sd: number, delta: number) {
  const superiority = ((Z.alpha + Z.power) * sd) ** 2 / delta ** 2;
  const equivalence = ((Z.alpha + Z.powerTwo) * sd) ** 2 / delta ** 2;
  return { superiority, equivalence };
}

/** A normal draw from a mulberry32 stream (Box–Muller). */
function normal(r: () => number): number {
  const u = 1 - r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/**
 * The share of simulated studies of `n` pairs, with differences drawn normal
 * with spread `sd`, whose bootstrap interval (`interval`, as the analysis uses)
 * shows a benefit when the true effect is δ, and shows equivalence when it is 0.
 */
export function simulatedPower(
  n: number,
  sd: number,
  delta: number,
  simulations: number,
  seed: number,
) {
  const r = mulberry32(seed >>> 0);
  let benefit = 0,
    equivalent = 0;
  for (let s = 0; s < simulations; s++) {
    const shifted: number[] = [];
    const none: number[] = [];
    for (let i = 0; i < n; i++) {
      shifted.push(delta + sd * normal(r));
      none.push(sd * normal(r));
    }
    if (interval(shifted, s + 1).low > 0) benefit++;
    const e = interval(none, s + 1);
    if (e.low > -delta && e.high < delta) equivalent++;
  }
  return { benefit: benefit / simulations, equivalence: equivalent / simulations };
}

export interface CitySizingInput {
  /** Meals per day over the window, one per repaired organism life (collision study). */
  repairedOrganism: readonly number[];
  /** Layer less organism, meals per day over the window, by pilot seed. */
  pilotDiffs: readonly number[];
}

/** The sample the frozen protocol needs, by the rule in `CITY_RETEST_SIZING`. */
export function planCityRetest(
  input: CitySizingInput,
  sizing: Readonly<CitySizing> = CITY_RETEST_SIZING,
) {
  const betweenSd = sampleSd(input.repairedOrganism);
  const uncorrelatedSd = Math.SQRT2 * betweenSd;
  const pilotSd = sampleSd(input.pilotDiffs);
  const plannedSd = Math.max(uncorrelatedSd, Number.isFinite(pilotSd) ? pilotSd : 0);
  const analytic = analyticPairs(plannedSd, sizing.deltaMealsPerDay);
  const step = sizing.multipleOf;
  let n = Math.ceil(Math.max(analytic.superiority, analytic.equivalence) / step) * step;
  let simulated = simulatedPower(
    n,
    plannedSd,
    sizing.deltaMealsPerDay,
    sizing.simulations,
    sizing.simulationSeed,
  );
  while (simulated.benefit < sizing.power || simulated.equivalence < sizing.power) {
    n += step;
    simulated = simulatedPower(
      n,
      plannedSd,
      sizing.deltaMealsPerDay,
      sizing.simulations,
      sizing.simulationSeed,
    );
  }
  const pilotMean = input.pilotDiffs.length
    ? input.pilotDiffs.reduce((a, b) => a + b, 0) / input.pilotDiffs.length
    : NaN;
  return {
    repairedOrganism: {
      n: input.repairedOrganism.length,
      mean:
        input.repairedOrganism.reduce((a, b) => a + b, 0) / input.repairedOrganism.length,
      sd: betweenSd,
    },
    pilot: { n: input.pilotDiffs.length, mean: pilotMean, sd: pilotSd },
    uncorrelatedSd,
    plannedSd,
    deltaMealsPerDay: sizing.deltaMealsPerDay,
    analytic,
    pairs: n,
    lives: 2 * n,
    simulated,
    seeds: { first: sizing.firstSeed, last: sizing.firstSeed + n - 1 },
  };
}

/* ------------------------------------------------------------------------- */

export type CityRetestVerdict = "benefit" | "harm" | "equivalent" | "inconclusive";

export interface CityRetestProtocol {
  id: string;
  physics: string;
  hours: number;
  everyH: number;
  fromH: number;
  toH: number;
  deltaMealsPerDay: number;
  seeds: readonly number[];
}

/**
 * Judge records against a frozen protocol. Incomplete or invalid records are
 * reported, never filled: a missing life is not replaced by another seed.
 */
export function judgeCityRetest(
  rows: readonly CityResult[],
  protocol: CityRetestProtocol,
) {
  const problems: string[] = [];
  const life = (seed: number, arm: CityArm) => {
    const found = rows.filter((r) => r.seed === seed && r.arm === arm);
    if (found.length !== 1) {
      problems.push(`seed ${seed} ${arm}: ${found.length} records`);
      return null;
    }
    const r = found[0]!;
    const c = r.collision;
    if (!c) problems.push(`seed ${seed} ${arm}: no collision measure`);
    else {
      if (c.physics !== protocol.physics)
        problems.push(`seed ${seed} ${arm}: physics ${c.physics}`);
      if (c.sampledS !== protocol.hours * 3600)
        problems.push(`seed ${seed} ${arm}: ${c.sampledS} s sampled`);
    }
    const hours = r.periods.map((p) => p.h);
    const expected = Array.from(
      { length: Math.round(protocol.hours / protocol.everyH) },
      (_, i) => (i + 1) * protocol.everyH,
    );
    if (JSON.stringify(hours) !== JSON.stringify(expected))
      problems.push(`seed ${seed} ${arm}: periods do not match the protocol`);
    return r;
  };
  const extra = rows.filter((r) => !protocol.seeds.includes(r.seed));
  if (extra.length)
    problems.push(`records for seeds outside the protocol: ${extra.map((r) => r.seed)}`);

  const pairs = protocol.seeds.flatMap((seed) => {
    const organism = life(seed, "organism");
    const layer = life(seed, "layer");
    return organism && layer ? [{ seed, organism, layer }] : [];
  });
  const { fromH, toH, deltaMealsPerDay: delta } = protocol;
  const perDay = (r: CityResult, f: (p: CityPeriod) => number) =>
    (windowSum(r, fromH, toH, f) * 24) / (toH - fromH);
  const gain = (f: (p: CityPeriod) => number, of = pairs) =>
    interval(of.map((p) => perDay(p.layer, f) - perDay(p.organism, f)));
  const baseline = (f: (p: CityPeriod) => number) =>
    pairs.reduce((s, p) => s + perDay(p.organism, f), 0) / pairs.length;
  const meals = (p: CityPeriod) => p.meals;
  const net = (p: CityPeriod) => p.fedJ - p.spentJ;
  const bouts = (p: CityPeriod) => p.recoveryBouts;

  const trapped = (arm: CityArm) =>
    pairs.filter((p) => p[arm].collision?.trapped).map((p) => p.seed);
  const insideS = (arm: CityArm) =>
    pairs.reduce((s, p) => s + (p[arm].collision?.insideS ?? 0), 0);
  const free = pairs.filter(
    (p) => !p.organism.collision?.trapped && !p.layer.collision?.trapped,
  );

  const verdict = (g: Interval): CityRetestVerdict =>
    g.low > 0
      ? "benefit"
      : g.high < 0
        ? "harm"
        : g.low > -delta && g.high < delta
          ? "equivalent"
          : "inconclusive";
  const primary = gain(meals);
  const day2 = interval(
    pairs.map(
      (p) => windowSum(p.layer, 24, 48, meals) - windowSum(p.organism, 24, 48, meals),
    ),
  );
  const firstAct = pairs.map(
    (p) => p.layer.periods.find((x) => (x.layerActs ?? 0) > 0)?.h ?? null,
  );
  const longest = (arm: CityArm) =>
    pairs.map((p) => p[arm].collision?.longestFastH ?? NaN).sort((a, b) => a - b);
  const median = (v: number[]) => v[Math.floor((v.length - 1) / 2)]!;

  return {
    protocol: protocol.id,
    complete: problems.length === 0,
    problems,
    pairs: pairs.length,
    trapped: { organism: trapped("organism"), layer: trapped("layer") },
    insideS: { organism: insideS("organism"), layer: insideS("layer") },
    primary: {
      measure: "meals per day, hours 24–96, layer less organism",
      organism: baseline(meals),
      gain: primary,
      deltaMealsPerDay: delta,
      verdict: verdict(primary),
    },
    sensitivity: {
      withoutTrapped: { pairs: free.length, gain: gain(meals, free) },
    },
    secondary: {
      day2Meals: {
        organism:
          pairs.reduce((s, p) => s + windowSum(p.organism, 24, 48, meals), 0) /
          pairs.length,
        gain: day2,
      },
      netJPerDay: { organism: baseline(net), gain: gain(net) },
      recoveryBoutsPerDay: { organism: baseline(bouts), gain: gain(bouts) },
      longestFastH: {
        organismMedian: median(longest("organism")),
        layerMedian: median(longest("layer")),
        organismMax: longest("organism").at(-1),
        layerMax: longest("layer").at(-1),
      },
      layerActed: {
        lives: firstAct.filter((h) => h !== null).length,
        firstByH: firstAct,
      },
    },
  };
}

/**
 * The frozen protocol. Its 96 pairs are what `planCityRetest` gives from the
 * collision study's repaired lives and the pilot in
 * docs/benchmarks/echo-acquired/2026-12-21-pilot/; cityRetest.test.ts recomputes
 * that. Never change it after a confirmatory life has run: new seeds, new id.
 */
export const CITY_RETEST: Readonly<CityRetestProtocol> = Object.freeze({
  id: "echo-acquired-city-retest/v1",
  physics: CITY_RETEST_WINDOW.physics,
  hours: CITY_RETEST_WINDOW.hours,
  everyH: CITY_RETEST_WINDOW.everyH,
  fromH: CITY_RETEST_WINDOW.fromH,
  toH: CITY_RETEST_WINDOW.toH,
  deltaMealsPerDay: CITY_RETEST_SIZING.deltaMealsPerDay,
  seeds: Object.freeze(
    Array.from({ length: 96 }, (_, i) => CITY_RETEST_SIZING.firstSeed + i),
  ),
});
