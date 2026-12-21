/**
 * Does acquired search pay in the fly's own world? Research flies on the real
 * city map: nobody feeds them by a rule, and whatever they come to prefer they
 * learn from where food happens to lie. Each seed lives twice, as the organism
 * and with the layer; the two are the same fly until the layer's third meal.
 *
 * Every life is watched for the defect that `digital-fly/8` had: once a
 * simulated second, is the body inside a solid? The measure is the collision
 * study's own (`scripts/echo-foodless-probe.ts`, docs/ECHO_COLLISION.md): a
 * stay is 60 seconds or more inside without a break, and a life with a stay is
 * trapped. The November 2 city records hold no such measure; these do.
 *
 * A fresh research life with no store: this reaches no individual and no
 * archive. Watching reads the world only. Its queries move lookup caches that
 * change no answer, and this life is never sealed, so `untraced` is not needed;
 * `cityStudy.test.ts` steps a watched life beside an unwatched one.
 */
import { FLY_VERSION } from "../../fly/fly.js";
import { OrganismLife } from "../organism.js";
import { AcquiredLife } from "./adapter.js";
import { SITUATION } from "./search.js";
import { interval } from "./study.js";

export type CityArm = "organism" | "layer";

export interface CityPeriod {
  /** Simulated hours at the end of this period. */
  h: number;
  meals: number;
  fedJ: number;
  spentJ: number;
  maintenanceJ: number;
  recoveryBouts: number;
  flownM: number;
  /** The reserve at the end, and averaged over the period, as shares of full. */
  reserve: number;
  meanReserve: number;
  /** Only when watched (see `CollisionProbe`): simulated seconds inside a solid. */
  insideS?: number;
  /** Only when watched: stays inside a solid that began in this period. */
  stays?: number;
  /** Only when watched, layer arm only: the layer's acts so far, all kinds. */
  layerActs?: number;
}

/** A stay of 60 seconds or more inside a solid: what the collision study counts. */
export interface SolidStay {
  /** Simulated hours at its first second inside. */
  h: number;
  at: [number, number, number];
  /** The surface straight above, as the collision probe named it. */
  in: string | null;
  /** Simulated hours when it left, or null if it never did. */
  leftH: number | null;
}

/** What the probe saw over the whole life. */
export interface CityCollision {
  physics: string;
  sampledS: number;
  insideS: number;
  stays: SolidStay[];
  /** True when the life held any stay: the collision study's "trapped". */
  trapped: boolean;
  /** The longest stretch with no meal, birth and end included, in hours. */
  longestFastH: number;
  /** Hours since the last meal (or birth) when the life ended. */
  fastAtEndH: number;
}

export interface CityResult {
  seed: number;
  arm: CityArm;
  periods: CityPeriod[];
  /** The layer's arm only: what it came to think, and what it did about it. */
  counted?: number;
  lifts?: Record<string, number>;
  did?: Record<string, number>;
  /** Absent in records made before the probe existed (2026-11-02). */
  collision?: CityCollision;
  wallS: number;
}

/** The research city: the live population, not the small one the tests use. */
export const CITY_CONFIG = {
  pedestrians: 140,
  vehicles: 32,
  buses: 6,
  statisticalPopulation: 900,
} as const;

/** One simulated second, at the city's 0.1 s tick, and how long counts as a stay. */
const SECOND_TICKS = 10;
const STAY_S = 60;
const dp = (v: number) => Math.round(v * 100) / 100;

/**
 * Once a simulated second: is the body inside a solid, and has it eaten? The
 * collision study's measure, so its counts and these mean the same thing.
 */
export class CollisionProbe {
  sampledS = 0;
  insideS = 0;
  periodInsideS = 0;
  periodStays = 0;
  readonly stays: SolidStay[] = [];
  private run = 0;
  private meals = 0;
  private lastMealS = 0;
  private longestFastS = 0;
  private readonly life: OrganismLife;

  constructor(life: OrganismLife) {
    this.life = life;
    this.meals = life.cityFly.fly.state.counts.meals;
  }

  /** Read the life after a second has been lived. Reads only. */
  sample(): void {
    const fly = this.life.cityFly.fly;
    const s = fly.state;
    const t = ++this.sampledS;
    if (s.counts.meals !== this.meals) {
      this.longestFastS = Math.max(this.longestFastS, t - this.lastMealS);
      this.lastMealS = t;
      this.meals = s.counts.meals;
    }
    if (fly.world.solid(s.p)) {
      this.insideS++;
      this.periodInsideS++;
      this.run++;
      if (this.run === STAY_S) {
        const up = fly.world.raycast(s.p, [0, 1, 0], 500);
        this.stays.push({
          h: (t - STAY_S + 1) / 3600,
          at: [dp(s.p[0]), dp(s.p[1]), dp(s.p[2])],
          in: up?.id ?? null,
          leftH: null,
        });
        this.periodStays++;
      }
    } else {
      const open = this.stays.at(-1);
      if (this.run >= STAY_S && open && open.leftH === null) open.leftH = t / 3600;
      this.run = 0;
    }
  }

  /** Start a new period's counts. */
  nextPeriod(): void {
    this.periodInsideS = 0;
    this.periodStays = 0;
  }

  summary(): CityCollision {
    const fastAtEndS = this.sampledS - this.lastMealS;
    return {
      physics: FLY_VERSION,
      sampledS: this.sampledS,
      insideS: this.insideS,
      stays: this.stays,
      trapped: this.stays.length > 0,
      longestFastH: Math.max(this.longestFastS, fastAtEndS) / 3600,
      fastAtEndH: fastAtEndS / 3600,
    };
  }
}

/** The layer's acts so far, of every kind; zero for the organism. */
function layerActs(life: OrganismLife): number {
  if (!(life instanceof AcquiredLife)) return 0;
  const g = life.acquired.search.state;
  return g.keptFlying + g.movedOn + g.turnedBack + g.longFlights;
}

/**
 * Live a research life for `hours`, with one row per `everyH`. With a probe, the
 * life is read once a simulated second; ticks are lived one at a time either
 * way, so how they are grouped changes nothing.
 */
export function livePeriods(
  life: OrganismLife,
  hours: number,
  everyH = 3,
  onPeriod?: (h: number) => void,
  probe?: CollisionProbe,
): CityPeriod[] {
  const fly = life.cityFly.fly;
  const periods: CityPeriod[] = [];
  const stepTicks = 600;
  const last = { meals: 0, fedJ: 0, spentJ: 0, maintenanceJ: 0, bouts: 0, flownM: 0 };
  const steps = Math.round((everyH * 36000) / stepTicks);
  for (let h = everyH; h <= hours + 1e-9; h += everyH) {
    let sum = 0;
    for (let i = 0; i < steps; i++) {
      if (probe)
        for (let k = 0; k < stepTicks / SECOND_TICKS; k++) {
          life.advanceTicks(SECOND_TICKS);
          probe.sample();
        }
      else life.advanceTicks(stepTicks);
      sum += fly.state.reserve / fly.params.reserveJ;
    }
    const c = fly.state.counts;
    const p = life.organismStatus().physiology;
    const period: CityPeriod = {
      h,
      meals: c.meals - last.meals,
      fedJ: c.fedJ - last.fedJ,
      spentJ: c.spentJ - last.spentJ,
      maintenanceJ: p.maintenanceJ - last.maintenanceJ,
      recoveryBouts: p.recoveryBouts - last.bouts,
      flownM: c.flownM - last.flownM,
      reserve: fly.state.reserve / fly.params.reserveJ,
      meanReserve: sum / steps,
    };
    if (probe) {
      period.insideS = probe.periodInsideS;
      period.stays = probe.periodStays;
      if (life instanceof AcquiredLife) period.layerActs = layerActs(life);
      probe.nextPeriod();
    }
    periods.push(period);
    onPeriod?.(h);
    last.meals = c.meals;
    last.fedJ = c.fedJ;
    last.spentJ = c.spentJ;
    last.maintenanceJ = p.maintenanceJ;
    last.bouts = p.recoveryBouts;
    last.flownM = c.flownM;
  }
  return periods;
}

/** One research life. `watch: false` reproduces the 2026-11-02 records' shape. */
export function runCity(
  seed: number,
  arm: CityArm,
  hours: number,
  everyH = 3,
  watch = true,
): CityResult {
  const started = Date.now();
  const config = { seed, ...CITY_CONFIG };
  const life = arm === "layer" ? new AcquiredLife(config) : new OrganismLife(config);
  const probe = watch ? new CollisionProbe(life) : undefined;
  const periods = livePeriods(life, hours, everyH, undefined, probe);
  const out: CityResult = {
    seed,
    arm,
    periods,
    wallS: (Date.now() - started) / 1000,
  };
  if (probe) out.collision = probe.summary();
  if (life instanceof AcquiredLife) {
    const search = life.acquired.search;
    const g = search.state;
    out.counted = g.meals;
    out.lifts = Object.fromEntries(SITUATION.map((k, i) => [k, search.lift(i)]));
    out.did = {
      keptFlying: g.keptFlying,
      movedOn: g.movedOn,
      turnedBack: g.turnedBack,
      longFlights: g.longFlights,
    };
  }
  return out;
}

/** Layer less organism, by seed, over the periods after `fromH`. */
export function analyseCity(rows: readonly CityResult[], fromH: number) {
  const seeds = [...new Set(rows.map((r) => r.seed))].sort((a, b) => a - b);
  const pairs = seeds.flatMap((seed) => {
    const layer = rows.find((r) => r.seed === seed && r.arm === "layer");
    const organism = rows.find((r) => r.seed === seed && r.arm === "organism");
    return layer && organism ? [{ seed, layer, organism }] : [];
  });
  const total = (r: CityResult, f: (p: CityPeriod) => number) =>
    r.periods.filter((p) => p.h > fromH).reduce((sum, p) => sum + f(p), 0);
  const gain = (f: (p: CityPeriod) => number) =>
    interval(pairs.map((p) => total(p.layer, f) - total(p.organism, f)));
  const baseline = (f: (p: CityPeriod) => number) =>
    pairs.reduce((sum, p) => sum + total(p.organism, f), 0) / pairs.length;
  const meanOf = (r: CityResult, f: (p: CityPeriod) => number) => {
    const ps = r.periods.filter((p) => p.h > fromH);
    return ps.reduce((sum, p) => sum + f(p), 0) / ps.length;
  };
  const net = (p: CityPeriod) => p.fedJ - p.spentJ;
  const meals = (p: CityPeriod) => p.meals;
  const bouts = (p: CityPeriod) => p.recoveryBouts;
  return {
    seeds: pairs.map((p) => p.seed),
    fromH,
    meals: { organism: baseline(meals), gain: gain(meals) },
    netJ: { organism: baseline(net), gain: gain(net) },
    recoveryBouts: { organism: baseline(bouts), gain: gain(bouts) },
    meanReserve: {
      organism:
        pairs.reduce((sum, p) => sum + meanOf(p.organism, (x) => x.meanReserve), 0) /
        pairs.length,
      gain: interval(
        pairs.map(
          (p) =>
            meanOf(p.layer, (x) => x.meanReserve) -
            meanOf(p.organism, (x) => x.meanReserve),
        ),
      ),
    },
  };
}
