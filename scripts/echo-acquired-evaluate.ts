/**
 * The acquired-search study (src/bethesda/life/acquired/study.ts): research
 * flies only. It reads no store and touches no life.
 *
 *   run: one JSON line per fly, appended, so a stopped run keeps what it has.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts run \
 *       --seeds 21,22 --out flies.jsonl [--rules shade,sun] [--split dev]
 *   analyse: the report, from any number of those files.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts analyse a.jsonl b.jsonl
 *   persist: does a preference last, and can later life change it?
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts persist \\
 *       --seeds 81,82 --later any --out persist.jsonl   (or --later reversed)
 *   analyse-persist: the report, from any number of those files.
 *   city: the same seeds as the organism and with the layer, on the real map.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts city \
 *       --seeds 61,62 --out city.jsonl [--arms organism,layer] [--hours 48] [--every 3]
 *   analyse-city: layer against organism by seed, after --from hours.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts analyse-city a.jsonl --from 24
 *   plan-city: the repaired-physics retest's sample, by its frozen sizing rule, from
 *     the collision study's repaired lives and any pilot files given.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts plan-city pilot.jsonl
 *   jobs-city: print (never run) the Hugging Face Jobs commands for the retest's
 *     confirmatory lives: one seed a stream, both arms, four streams a job.
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts jobs-city \
 *       --commit <full sha> --repo <private dataset> --prefix <run name>
 *   judge-city: the retest's report, against its frozen protocol (--pilot: the pilot's).
 *     node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts judge-city a.jsonl b.jsonl
 */
import { appendFileSync, readFileSync, readdirSync } from "node:fs";
import {
  analyseCity,
  runCity,
  type CityArm,
  type CityResult,
} from "../src/bethesda/life/acquired/cityStudy.js";
import {
  CITY_RETEST,
  CITY_RETEST_SIZING,
  CITY_RETEST_WINDOW,
  judgeCityRetest,
  mealsPerDay,
  planCityRetest,
} from "../src/bethesda/life/acquired/cityRetest.js";
import {
  DEV_DESIGN,
  analyse,
  analysePersistence,
  runPersistence,
  runSubject,
  type LaterLife,
  type PersistenceResult,
  type StudyDesign,
  type SubjectResult,
} from "../src/bethesda/life/acquired/study.js";
import type { FoodRule, TrainingRule } from "../src/bethesda/life/acquired/yard.js";

const at = process.argv.findIndex((a) => a.endsWith("echo-acquired-evaluate.ts"));
const [mode, ...rest] = process.argv.slice(at + 1);

function option(name: string): string | undefined {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
}

if (mode === "run") {
  const out = option("out");
  const seeds = option("seeds")?.split(",").map(Number);
  if (!out || !seeds?.length || seeds.some((s) => !Number.isInteger(s)))
    throw new Error("run needs --seeds and --out");
  const rules = (option("rules") ?? "shade,sun").split(",") as TrainingRule[];
  const design: StudyDesign = {
    ...DEV_DESIGN,
    ...(option("design") ? (JSON.parse(option("design")!) as Partial<StudyDesign>) : {}),
    split: option("split") === "heldout" ? "heldout" : "dev",
  };
  for (const seed of seeds)
    for (const rule of rules) {
      const r = runSubject(seed, rule, design);
      appendFileSync(out, `${JSON.stringify(r)}\n`);
      console.log(
        `seed ${seed} ${rule}: ${r.training.counted} meals, sunlit lift ${r.training.sunlitLift.toFixed(2)}, ${Math.round(r.wallS)} s`,
      );
    }
} else if (mode === "persist") {
  const out = option("out");
  const seeds = option("seeds")?.split(",").map(Number);
  const later = option("later") as LaterLife | undefined;
  if (!out || !seeds?.length || (later !== "any" && later !== "reversed"))
    throw new Error("persist needs --seeds, --later any|reversed and --out");
  const design: StudyDesign = {
    ...DEV_DESIGN,
    ...(option("design") ? (JSON.parse(option("design")!) as Partial<StudyDesign>) : {}),
    split: option("split") === "heldout" ? "heldout" : "dev",
  };
  for (const seed of seeds)
    for (const rule of ["shade", "sun"] as FoodRule[]) {
      const r = runPersistence(seed, rule, later, design);
      appendFileSync(out, `${JSON.stringify(r)}\n`);
      console.log(`seed ${seed} ${rule} ${later}: ${Math.round(r.wallS)} s`);
    }
} else if (mode === "analyse-persist") {
  const rows = rest.flatMap((file) =>
    readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as PersistenceResult),
  );
  console.log(JSON.stringify(analysePersistence(rows), null, 2));
} else if (mode === "city") {
  const out = option("out");
  const seeds = option("seeds")?.split(",").map(Number);
  if (!out || !seeds?.length || seeds.some((s) => !Number.isInteger(s)))
    throw new Error("city needs --seeds and --out");
  const arms = (option("arms") ?? "organism,layer").split(",") as CityArm[];
  const hours = Number(option("hours") ?? 48);
  const every = Number(option("every") ?? 3);
  for (const seed of seeds)
    for (const arm of arms) {
      const r = runCity(seed, arm, hours, every);
      appendFileSync(out, `${JSON.stringify(r)}\n`);
      console.log(`seed ${seed} ${arm}: ${Math.round(r.wallS)} s`);
    }
} else if (mode === "analyse-city") {
  const files = rest.filter((a, i) => !a.startsWith("--") && rest[i - 1] !== "--from");
  const rows = files.flatMap((file) =>
    readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as CityResult),
  );
  console.log(JSON.stringify(analyseCity(rows, Number(option("from") ?? 24)), null, 2));
} else if (mode === "plan-city") {
  // The collision study's repaired organism lives: digital-fly/9, 96 h, period rows.
  const flies = "docs/benchmarks/echo-collision/2026-11-03/flies";
  const { fromH, toH } = CITY_RETEST_WINDOW;
  const repairedOrganism = readdirSync(flies)
    .filter((f) => /^repaired-\d+\.jsonl$/.test(f))
    .sort()
    .map((f) => {
      const periods = readFileSync(`${flies}/${f}`, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { kind: string; h: number; meals: number })
        .filter((l) => l.kind === "period");
      if (periods.length !== 32) throw new Error(`${f}: expected 32 periods`);
      const sum = periods
        .filter((p) => p.h > fromH && p.h <= toH)
        .reduce((s, p) => s + p.meals, 0);
      return (sum * 24) / (toH - fromH);
    });
  const pilot = rest.flatMap((file) =>
    readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as CityResult),
  );
  const seeds = [...new Set(pilot.map((r) => r.seed))].sort((a, b) => a - b);
  const pilotDiffs = seeds.flatMap((seed) => {
    const layer = pilot.find((r) => r.seed === seed && r.arm === "layer");
    const organism = pilot.find((r) => r.seed === seed && r.arm === "organism");
    return layer && organism
      ? [mealsPerDay(layer, fromH, toH) - mealsPerDay(organism, fromH, toH)]
      : [];
  });
  console.log(JSON.stringify(planCityRetest({ repairedOrganism, pilotDiffs }), null, 2));
} else if (mode === "jobs-city") {
  const commit = option("commit");
  const repo = option("repo");
  const prefix = option("prefix");
  if (!commit || !/^[0-9a-f]{40}$/.test(commit) || !repo || !prefix)
    throw new Error("jobs-city needs --commit <full sha>, --repo and --prefix");
  const quote = (v: string) => `'${v.replace(/'/g, "'\\''")}'`;
  const fetch =
    "pip install -q huggingface_hub && python -c \"import os, runpy; from huggingface_hub import hf_hub_download as d; runpy.run_path(d(os.environ['RESULTS_REPO'], os.environ['RUN_PREFIX'] + '/acquired_job.py', repo_type='dataset'), run_name='__main__')\"";
  const seeds = CITY_RETEST.seeds;
  const { hours, everyH } = CITY_RETEST;
  for (let part = 1, i = 0; i < seeds.length; part++, i += 4) {
    const streams = seeds
      .slice(i, i + 4)
      .map((seed) => [
        "node",
        "scripts/run-ts.mjs",
        "scripts/echo-acquired-evaluate.ts",
        "city",
        "--seeds",
        String(seed),
        "--arms",
        "organism,layer",
        "--hours",
        String(hours),
        "--every",
        String(everyH),
        "--out",
        "@OUT@",
      ]);
    console.log(
      [
        "hf jobs run --detach --flavor cpu-upgrade --timeout 4h --secrets HF_TOKEN",
        `-e RESULTS_REPO=${quote(repo)} -e RUN_PREFIX=${quote(prefix)} -e JOB_PART=${part}`,
        `-e COMMIT=${commit} -e STREAMS_JSON=${quote(JSON.stringify(streams))}`,
        `python:3.11 bash -c ${quote(fetch)}`,
      ].join(" \\\n  "),
    );
  }
} else if (mode === "judge-city") {
  // --pilot judges the development pilot by the same rules; it decides nothing.
  const pilot = rest.includes("--pilot");
  const rows = rest
    .filter((a) => !a.startsWith("--"))
    .flatMap((file) =>
      readFileSync(file, "utf8")
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as CityResult),
    );
  const protocol = pilot
    ? {
        ...CITY_RETEST,
        id: `${CITY_RETEST.id}/pilot`,
        seeds: CITY_RETEST_SIZING.pilotSeeds,
      }
    : CITY_RETEST;
  console.log(JSON.stringify(judgeCityRetest(rows, protocol), null, 2));
} else if (mode === "analyse") {
  const rows = rest.flatMap((file) =>
    readFileSync(file, "utf8")
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as SubjectResult),
  );
  console.log(JSON.stringify(analyse(rows, DEV_DESIGN.testS), null, 2));
} else {
  throw new Error(
    "say run, analyse, persist, analyse-persist, city, analyse-city, plan-city or judge-city",
  );
}
