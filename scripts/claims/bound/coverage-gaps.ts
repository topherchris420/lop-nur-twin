/** Additional recoverable quantities from the initial claims coverage audit. */
import type { Binding } from "../check.js";
import {
  meanOf,
  pairedBootstrap,
  type TrialResult,
} from "../../../src/bethesda/ecology/study.js";
import { REGISTER } from "../documents.js";
import {
  at,
  list,
  num,
  only,
  readGzipText,
  readJson,
  readJsonl,
  str,
} from "../records.js";
import { median } from "../stats.js";
import { fixed, says, signed } from "../statement.js";

const adaptation = () => readJson("docs/benchmarks/echo-adaptation/summary.json");
const ACQUIRED = "docs/benchmarks/echo-acquired/2026-11-02";
const homeostasis = () =>
  readJson("docs/benchmarks/homeostasis/homeostasis-v1-heldout.json");

function journal(name: string): unknown[] {
  return readGzipText(`docs/benchmarks/echo-collision/2026-11-04/live/${name}.txt.gz`)
    .split("\n")
    .flatMap((line) => {
      const start = line.indexOf('{"schema":"bethesda-headless-life/v2"');
      return start < 0 ? [] : [JSON.parse(line.slice(start)) as unknown];
    });
}

function calibration(controller: string) {
  const seal = readJson("docs/benchmarks/fly-calibration/holdout-2026-11.json");
  const ids = new Set(list(seal, "observations").map((o) => str(o, "id")));
  const rows = list(
    readJson("docs/benchmarks/fly-calibration/report.json"),
    "comparisons",
  ).filter((r) => str(r, "subject") === controller && ids.has(str(r, "observation")));
  if (rows.length !== ids.size)
    throw new Error(`missing or repeated sealed observation for ${controller}`);
  const spread = rows.filter((r) => at(r, "published.spread") !== null);
  const errors = rows
    .filter((r) => at(r, "published.spread") === null)
    .map((r) => {
      if (at(r, "simulated.value") === null) return 1; // Seal's declared missing-response penalty.
      const observed = num(r, "published.value");
      if (observed === 0)
        throw new Error("relative error is undefined for a zero reference");
      return Math.abs(num(r, "simulated.value") - observed) / Math.abs(observed);
    });
  return {
    within: spread.filter((r) =>
      ["inside", "within-spread"].includes(str(r, "agreement")),
    ).length,
    of: spread.length,
    error: median(errors),
  };
}

export const coverageGaps: Binding[] = [
  {
    id: "1.historical-negative",
    doc: REGISTER,
    section: "1",
    statement: () => {
      const verdicts = list(adaptation(), "originals.echo.replays.sealedVerdicts");
      return says`benchmark O2 (${verdicts.filter((v) => at(v, "passed") === true).length} of ${verdicts.length} sealed replays)`;
    },
  },
  {
    id: "9.adaptation-negative",
    doc: REGISTER,
    section: "9",
    statement: () => {
      const rows = list(adaptation(), "releases");
      const result = (split: string, release: string) => {
        const r = only(
          rows,
          (r) => str(r, "split") === split && str(r, "release") === release,
          `${split}/${release}`,
        );
        if (str(r, "verdicts.B2") !== "fail") throw new Error("B2 no longer fails");
        return num(r, "measures.b2.mean");
      };
      return says`(${signed(result("dev", "baseline"), 2)} development, ${fixed(result("heldout", "baseline"), 2)} and ${fixed(result("heldout", "evidence"), 2)} held out)`;
    },
  },
  {
    id: "10.original-trials",
    doc: REGISTER,
    section: "10",
    statement: () => {
      const initial = journal("journal"),
        later = journal("journal-3");
      if (initial.length === 0 || later.length === 0)
        throw new Error("missing original observations");
      const trials = [...initial, ...later].map((r) =>
        num(r, "organism.mushroomBody.trials"),
      );
      if (new Set(trials).size !== 1)
        throw new Error("the observed circuit trial count changed");
      const meals = num(later.at(-1), "fly.meals") - num(initial[0], "fly.meals");
      return says`circuit had ${trials[0]!} trials and formed no new memory of food in the first ${meals} meals after the repair`;
    },
  },
  {
    id: "11.stay-duration",
    doc: REGISTER,
    section: "11",
    statement: () => {
      const rows = readJsonl(`${ACQUIRED}/heldout.jsonl`);
      const durations = rows.map((r) => num(r, "design.stayH"));
      if (new Set(durations).size !== 1) throw new Error("stay durations differ");
      return says`an ${durations[0]!} h stay`;
    },
  },
  {
    id: "11.long-hunger",
    doc: REGISTER,
    section: "11",
    statement: () => {
      const lives = readJsonl(`${ACQUIRED}/city.jsonl`);
      // Whole final day without a meal, using period endpoints (not an invented event time).
      const gaps = lives
        .map((r) => {
          const periods = list(r, "periods");
          const last = periods.filter((p) => num(p, "meals") > 0).at(-1);
          return num(periods.at(-1), "h") - (last ? num(last, "h") : 0);
        })
        .filter((h) => h >= 24);
      if (gaps.length === 0) throw new Error("no final-day hunger remains");
      return says`${gaps.length} of ${lives.length} lives end with ${Math.min(...gaps)}–${Math.max(...gaps)} h without a meal`;
    },
  },
  {
    id: "13.comparators",
    doc: REGISTER,
    section: "13",
    statement: () => {
      const old = calibration("circuit-informed/v1"),
        reduced = calibration("reduced-order-fsm/v1");
      if (
        old.within !== reduced.within ||
        old.of !== reduced.of ||
        old.error !== reduced.error
      )
        throw new Error("the older controllers' held-out results no longer agree");
      return says`(${old.within} of ${old.of} for v1 and the reduced-order controller); median relative error ${fixed(calibration("circuit-informed/v2").error, 2)} against ${fixed(old.error, 2)} on the other ten`;
    },
  },
  {
    id: "17.delay",
    doc: REGISTER,
    section: "17",
    statement: () =>
      says`no change outlasting ${num(readJson("src/bethesda/firstContact/protocols/recognition-v1.json"), "presentations.lateDelayS")} s`,
  },
  {
    id: "20.archived-cost",
    doc: REGISTER,
    section: "20",
    statement: () => {
      const r = readJson("docs/benchmarks/fly-vision/cost.json");
      return says`about ${fixed(num(r, "city_1201.city_with_fly_and_eye") / num(r, "city_1201.city_with_fly"), 0)} times the deployed fly's compute`;
    },
  },
  {
    id: "22.duration",
    doc: REGISTER,
    section: "22",
    statement: () =>
      says`${num(readJson("src/bethesda/ecology/protocols/homeostasis-v1.json"), "horizon_s") / 3600} hours each`,
  },
  {
    id: "22.exploratory-heat",
    doc: REGISTER,
    section: "22",
    statement: () => {
      const p = readJson("src/bethesda/ecology/protocols/homeostasis-v1.json");
      // This is the full policy versus no feedback, not the heat-only arm.
      // Reuse the declared paired-environment bootstrap; do not run new subjects.
      const i = pairedBootstrap(
        list(homeostasis(), "results") as TrialResult[],
        "full",
        "no-feedback",
        meanOf("hot_h"),
        num(p, "bootstrap.resamples"),
        num(p, "bootstrap.seed"),
      );
      return says`hours hot (${signed(i.estimate, 2)} [${signed(i.lo, 2)}, ${signed(i.hi, 2)}] over none)`;
    },
  },
  {
    id: "22.subjects-per-arm",
    doc: REGISTER,
    section: "22",
    statement: () => {
      const counts = new Map<string, number>();
      for (const r of list(homeostasis(), "results")) {
        const arm = str(r, "arm");
        counts.set(arm, (counts.get(arm) ?? 0) + 1);
      }
      if (new Set(counts.values()).size !== 1)
        throw new Error("homeostasis arms differ in size");
      return says`${[...counts.values()][0]!} flies per arm`;
    },
  },
  {
    id: "24.eva-restarts",
    doc: REGISTER,
    section: "24",
    statement: () => {
      const rows = readJsonl("docs/benchmarks/eva-plasticity/heldout/records.jsonl");
      const restarts = rows.filter(
        (r) =>
          str(r, "condition") === "restart" &&
          ["original", "shadow", "active"].includes(str(r, "arm")),
      );
      const identical = restarts.filter((r) => {
        const uninterrupted = only(
          rows,
          (b) =>
            str(b, "condition") === "autumn" &&
            str(b, "arm") === str(r, "arm") &&
            num(b, "seed") === num(r, "seed"),
          "uninterrupted Eva control",
        );
        return (
          str(r, "row_hash") === str(uninterrupted, "row_hash") &&
          str(r, "moments_hash") === str(uninterrupted, "moments_hash")
        );
      });
      return says`Eva: ${identical.length} of ${restarts.length} for the original, shadow and active arms`;
    },
  },
  {
    id: "25.duration",
    doc: REGISTER,
    section: "25",
    statement: () =>
      says`${num(readJson("docs/benchmarks/echo-metrology/plasticity-locomotor-v1/heldout/protocol.json"), "durationS") / 3600}-hour runs in the individuality yard`,
  },
];
