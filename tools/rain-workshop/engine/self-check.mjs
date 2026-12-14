// SPDX-License-Identifier: Apache-2.0
//
// node --test tools/rain-workshop/engine/self-check.mjs
//
// Each test is a way the engine could fool its reader: an operator that runs
// code, a transcription that drifts from the instrument it claims to be, a
// held-out family that leaks into the search, a fault no sensor could see
// counted against an invention, a decoy sensor buying a niche, a pruned card
// that behaves differently, a search that cannot be reproduced.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { bench, trials } from "../challenge.mjs";
import { replay as briefOne } from "../instrument.mjs";
import { adaptive, dataset, fixed, generous } from "../receipts/bench.mjs";
import { replay as briefTwo } from "../receipts/instrument.mjs";
import {
  developmentSet,
  effectiveChannels,
  evaluate,
  heldOutSet,
  invent,
  prune,
} from "./engine.mjs";
import { STRESSES, STRESS_NAMES, stressedSet } from "./stress.mjs";
import {
  LANGUAGE_VERSIONS,
  LIMITS,
  cardFor,
  compile,
  explain,
  parseCard,
  replay,
} from "./language.mjs";
import {
  PRIOR_ART,
  adaptiveReceiptExpr,
  debtExpr,
  flatlineExpr,
  idleExpr,
  receiptTimerExpr,
} from "./prior-art.mjs";
import {
  HELD_OUT_FAULTS,
  VISIBLE_FAULTS,
  episode,
  observability,
  observableOn,
  twinOf,
} from "./world.mjs";

const card = (expr, id = "test-card") => ({ schema: 1, id, expr });
const ch = (name) => ({ ch: name });
const k = (value) => ({ k: value });
const op = (name, ...args) => ({ op: name, args });
const alarms = (c, frames) => replay(c, frames).map((r) => r.alarm);

test("every brief 001 instrument, transcribed, alarms on exactly the same ticks", () => {
  for (const p of bench) {
    const expr =
      p.mechanism === "idle"
        ? idleExpr(p.patience)
        : p.mechanism === "flatline"
          ? flatlineExpr(p.patience, p.minGain)
          : debtExpr(p.patience, p.minGain);
    for (const t of trials()) {
      const original = briefOne(p, t.frames).map((r) => r.alert);
      const frames = t.frames.map((f) => ({ ...f, receipt: null }));
      assert.deepEqual(
        alarms(card(expr), frames),
        original,
        `${p.id} on ${t.kind}/${t.seed}`,
      );
    }
  }
});

test("every brief 002 receipt timer, transcribed, alarms on exactly the same ticks", () => {
  for (const c of [fixed, generous, adaptive]) {
    const expr =
      c.memory.kind === "fixed"
        ? receiptTimerExpr(c.memory.floor, c.alarm.grace)
        : adaptiveReceiptExpr(c.memory.floor, c.memory.ceiling, c.alarm.grace);
    for (const t of dataset()) {
      const view = t.frames.map(({ mode, activity, receipt }) => ({
        mode,
        activity,
        receipt,
      }));
      const original = briefTwo(c, view).map((r) => r.state === "inspect");
      assert.deepEqual(
        alarms(card(expr), t.frames),
        original,
        `${c.id} on ${t.kind}/${t.seed}`,
      );
    }
  }
});

test("the language refuses anything that is not a bounded expression of reviewed parts", () => {
  const good = card(receiptTimerExpr(16, 0));
  assert.doesNotThrow(() => parseCard(good));
  let deep = ch("progress");
  for (let i = 0; i < LIMITS.depth; i++) deep = op("abs", deep);
  let wide = ch("progress");
  for (let i = 0; i < LIMITS.nodes; i++) wide = op("add", wide, k(1));
  for (const bad of [
    { ...good, extra: true },
    { ...good, schema: 2 },
    { ...good, id: "../etc" },
    card(op("eval", k(1))),
    card(op("constructor", k(1))),
    card(op("__proto__", k(1))),
    card({ ch: "network" }),
    card({ ch: "progress", run: "rm -rf /" }),
    card({ k: "1" }),
    card({ k: Infinity }),
    card({ k: 65 }),
    card(op("add", k(1))),
    card(op("add", k(1), k(2), k(3))),
    card(op("ema", ch("progress"), ch("activity"))),
    card(op("ema", ch("progress"), k(2))),
    card(op("winmax", ch("progress"), k(2.5))),
    card(op("winmax", ch("progress"), k(33))),
    card(deep),
    card(wide),
    JSON.parse('{"schema":1,"id":"x","expr":{"__proto__":{"k":1}}}'),
  ]) {
    assert.throws(() => parseCard(bad), TypeError, JSON.stringify(bad));
  }
  const step = compile(good);
  for (const frame of [
    { mode: "work", activity: 2, progress: 0, receipt: 0 },
    { mode: "run", activity: 0, progress: 0, receipt: 0 },
    { mode: "work", activity: 0, progress: 0, receipt: -1 },
    { mode: "work", activity: 0, progress: 0, receipt: 1.5 },
    { mode: "work", activity: 0, progress: 0 },
  ]) {
    assert.throws(() => step(frame), TypeError);
  }
});

test("instruments are causal and leave their observations untouched", () => {
  const frames = episode(developmentSet().episodes[3].genome).frames.map(Object.freeze);
  const before = JSON.stringify(frames);
  for (const p of PRIOR_ART) {
    const full = replay(p.card, frames);
    assert.deepEqual(replay(p.card, frames.slice(0, 40)), full.slice(0, 40));
  }
  assert.equal(JSON.stringify(frames), before);
});

test("a fault and its healthy twin differ only where the fault acts", () => {
  const { genome } = developmentSet().episodes.find((e) => e.genome.family === "stall");
  const fault = episode(genome);
  const twin = episode(twinOf(genome));
  assert.deepEqual(
    fault.frames.slice(0, genome.onset),
    twin.frames.slice(0, genome.onset),
  );
  assert.ok(observableOn(fault, twin, ["progress"]));
});

test("a sensor that cannot see a fault is reported as blind, not counted as a miss", () => {
  const base = { ...developmentSet().episodes[0].genome, dropLen: 0, waitLen: 0 };
  const phantom = observability({ ...base, family: "phantom" });
  assert.equal(phantom["activity+progress"], false);
  assert.equal(phantom.receipt, true);
  // A fault with nothing to see after onset on any channel never enters a score.
  const silentWorld = {
    ...base,
    family: "phantom",
    onset: 64,
    pace: 14,
    shiftAt: 0,
    shiftFactor: 3,
    dropStart: 72,
    dropLen: 24,
  };
  assert.equal(observability(silentWorld)["activity+progress+receipt"], false);
  for (const set of [developmentSet(), heldOutSet()]) {
    for (const ep of set.episodes) {
      if (ep.onset === null) continue;
      assert.ok(
        observableOn(ep, episode(twinOf(ep.genome)), ["activity", "progress", "receipt"]),
      );
    }
  }
});

test("a stress rewrites a fault and its twin alike, and touches nothing it was given", () => {
  const genomes = heldOutSet().episodes.map((e) => e.genome);
  for (const name of STRESS_NAMES) {
    const g = genomes.find((x) => x.family === "reset" && x.onset > 30);
    const before = JSON.stringify(episode(g).frames);
    const frames = episode(g).frames.map(Object.freeze);
    const once = STRESSES[name].apply(frames, g.seed);
    assert.deepEqual(
      STRESSES[name].apply(frames, g.seed),
      once,
      `${name} is deterministic`,
    );
    assert.equal(JSON.stringify(frames), before, `${name} leaves its input alone`);
    const twin = STRESSES[name].apply(episode(twinOf(g)).frames, g.seed);
    assert.deepEqual(
      twin.slice(0, g.onset),
      once.slice(0, g.onset),
      `${name} draws alike`,
    );
    const set = stressedSet(genomes.slice(0, 40), name);
    for (const ep of set.episodes)
      assert.ok(ep.visible === null || typeof ep.visible.receipt === "boolean");
  }
});

test("the search cannot see a held-out family", () => {
  const visible = ["none", ...VISIBLE_FAULTS];
  const genome = { ...developmentSet().episodes[0].genome };
  for (const family of HELD_OUT_FAULTS) {
    assert.throws(() => episode({ ...genome, family }, visible), TypeError);
  }
  const run = invent({ generations: 5, replicates: 0 });
  for (const ep of run.training) assert.ok(visible.includes(ep.genome.family));
  assert.ok(heldOutSet().episodes.some((e) => HELD_OUT_FAULTS.includes(e.genome.family)));
});

test("a decoy sensor buys no niche, and Occam's pass removes it without moving an alarm", () => {
  const { episodes } = developmentSet();
  const decoy = cardFor(op("and", receiptTimerExpr(16, 0), op("seen", ch("activity"))));
  const result = evaluate(decoy, episodes);
  assert.deepEqual(effectiveChannels(decoy, episodes, result.alarms), ["receipt"]);
  const pruned = prune(decoy, episodes);
  assert.equal(explain(pruned.expr), "(staleness(receipt) >= 16)");
  assert.deepEqual(evaluate(pruned, episodes).alarms, result.alarms);
});

// The one operator added after a result. Each assertion is a way a rolling
// median could be quietly wrong: let a spike through, invent a value, peek
// ahead, or treat a missing reading as zero.
test("winmed passes no lone spike, reports only what it saw, and is late by half its window", () => {
  const frames = (values) =>
    values.map((progress) => ({ mode: "work", activity: 0.5, progress, receipt: null }));
  const med = (w) =>
    cardFor({ op: "winmed", args: [{ ch: "progress" }, { k: w }] }, "test");
  const values = (card, xs) => replay(card, frames(xs)).map((r) => r.value);
  for (const w of [3, 4, 5, 9, 32]) {
    // A lone spike on a flat line never reaches the output.
    const spike = Array.from({ length: 48 }, (_, i) => (i === 20 ? 1 : 0.1));
    assert.ok(
      values(med(w), spike).every((v) => v === 0.1),
      `spike leaked at w=${w}`,
    );
    // Every output is a reading it was given, from the last w readings.
    const xs = Array.from({ length: 64 }, (_, i) => ((i * 37) % 23) / 23);
    values(med(w), xs).forEach((v, i) =>
      assert.ok(xs.slice(Math.max(0, i - w + 1), i + 1).includes(v), `w=${w} tick ${i}`),
    );
    // Causal: the first 40 outputs do not depend on what comes after.
    assert.deepEqual(values(med(w), xs.slice(0, 40)), values(med(w), xs).slice(0, 40));
    // The price: a step shows floor(w/2) ticks late, never earlier.
    const step = Array.from({ length: 64 }, (_, i) => (i < 30 ? 0.1 : 0.9));
    const late = values(med(w), step).findIndex((v) => v === 0.9) - 30;
    assert.equal(late, Math.floor(w / 2), `w=${w}`);
  }
  // A missing reading is skipped, not read as zero.
  const gaps = [0.5, 0.5, null, null, 0.5, 0.5, 0.5];
  const out = values(med(3), gaps);
  assert.deepEqual(
    out.filter((v) => v !== null),
    [0.5, 0.5, 0.5, 0.5, 0.5],
  );
  // Version 1 of the language does not have it, so rounds one and two could not use it.
  assert.ok(!LANGUAGE_VERSIONS[1].includes("winmed"));
  assert.deepEqual(
    LANGUAGE_VERSIONS[2].filter((op) => !LANGUAGE_VERSIONS[1].includes(op)),
    ["winmed"],
  );
  assert.throws(() => invent({ language: 3, generations: 1 }), RangeError);
});

test("a search is reproducible from its seed, and another seed is a different search", () => {
  const a = invent({ generations: 6, replicates: 0 });
  const b = invent({ generations: 6, replicates: 0 });
  const c = invent({ generations: 6, replicates: 0, seed: 4 });
  assert.equal(a.searchDigest, b.searchDigest);
  assert.notEqual(a.searchDigest, c.searchDigest);
  for (const elite of a.elites) {
    assert.doesNotThrow(() => parseCard(elite.card));
    const back = a.lineage.get(elite.card.id);
    assert.ok(back, `${elite.card.id} has a recorded origin`);
  }
});

test("the committed results and README tables are what the default search produces", () => {
  const cli = fileURLToPath(new URL("./cli.mjs", import.meta.url));
  const run = spawnSync(process.execPath, [cli, "verify"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
});
