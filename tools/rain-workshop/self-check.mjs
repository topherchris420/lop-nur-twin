// SPDX-License-Identifier: Apache-2.0

import { execFileSync, spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { baseline, bench, runWorkshop, trials } from "./challenge.mjs";
import { buildInstrument, parseProposal, replay } from "./instrument.mjs";

const frame = (progress, mode = "work") => ({ progress, activity: 0.8, mode });
const quiet = (progress) => ({ progress, activity: 0.02, mode: "work" });
const debt = bench.find((proposal) => proposal.id === "debt-8-10");
const cli = fileURLToPath(new URL("./cli.mjs", import.meta.url));

test("instruments are causal, isolated, and don't mutate observations", () => {
  const rows = trials().at(-1).frames.map(Object.freeze);
  const snapshot = JSON.stringify(rows);
  for (const proposal of bench) {
    assert.deepEqual(
      replay(proposal, rows.slice(0, 23)),
      replay(proposal, rows).slice(0, 23),
    );
    assert.deepEqual(replay(proposal, rows), replay(proposal, rows));
  }
  assert.equal(JSON.stringify(rows), snapshot);
});

test("progress debt sees busy oscillation but does not treat a declared wait as a failure", () => {
  const run = buildInstrument(debt);
  assert.equal(run(frame(0.4)).alert, false);
  for (let i = 0; i < 15; i++) run(frame(0.4 + (i % 2) * 0.02));
  assert.equal(run(frame(0.4)).alert, true);
  for (let i = 0; i < 16; i++)
    assert.deepEqual(run(frame(0.4, "wait")), { alert: false, score: 0 });
  assert.deepEqual(run(frame(0.42)), { alert: false, score: 0 });
});

test("idle baseline registers quiet progress and misses busy flatness", () => {
  assert.equal(
    replay(
      baseline,
      Array.from({ length: 7 }, (_, i) => quiet(i * 0.02)),
    ).at(-1).alert,
    true,
  );
  assert.equal(
    replay(
      baseline,
      Array.from({ length: 10 }, () => frame(0.3)),
    ).at(-1).alert,
    false,
  );
});

test("proposal and measurement contracts reject unbounded or executable inputs", () => {
  for (const bad of [
    { ...debt, mechanism: "eval" },
    { ...debt, command: "not a field" },
    { ...debt, id: "bad/thing" },
    { ...debt, patience: 33 },
    { ...debt, minGain: NaN },
    null,
  ])
    assert.throws(() => parseProposal(bad), TypeError);
  for (const bad of [
    frame(Infinity),
    frame(-0.2),
    frame(0.3, "free"),
    { ...frame(0.2), fault: true },
  ]) {
    assert.throws(() => buildInstrument(debt)(bad), TypeError);
  }
  assert.throws(() => replay(debt, []), RangeError);
  assert.throws(() => replay(debt, Array(4097)), RangeError);
});

test("locked fixture partitions, equal sampling, and observed outcomes are reproducible", () => {
  const result = runWorkshop();
  const cases = trials();
  const dev = new Set(cases.filter((c) => c.split === "development").map((c) => c.seed));
  assert.equal(dev.size, 48);
  assert.equal(cases.length, 144);
  assert.ok(cases.filter((c) => c.split === "challenge").every((c) => !dev.has(c.seed)));
  assert.equal(
    result.developmentDigest,
    "deca71c6b8ac92e41be689c840f6341c6504376c0810005d0ce3274f53a40e96",
  );
  assert.equal(
    result.challengeDigest,
    "c97faeb9ab542a84d2bbc035639e1648860a217804e50be5f7f9fbcede138bb0",
  );
  assert.equal(result.humanReviewRequired, true);
  assert.ok(result.results.every((r) => r.challenge.measurementSlots === 10752));
  for (const [id, detection, falseAlerts] of [
    ["idle-5-10", 0, 16],
    [result.selectedOnDevelopment, 0, 9],
    [debt.id, 32, 8],
  ]) {
    const { challenge: c } = result.results.find((row) => row.proposal.id === id);
    assert.equal(c.detections, detection);
    assert.equal(c.prematureOrFalseAlerts, falseAlerts);
  }
});

test("local CLI exposes portable scores and returns a nonzero status for unknown actions", () => {
  const output = JSON.parse(
    execFileSync(process.execPath, [cli, "summary"], { encoding: "utf8" }),
  );
  assert.equal(output.results.length, 13);
  assert.ok(output.results.every((row) => !Object.hasOwn(row.challenge, "observed")));
  const demo = fileURLToPath(
    new URL("../../docs/research/the-missing-instrument/", import.meta.url),
  );
  const trace = JSON.parse(
    execFileSync(
      process.execPath,
      [cli, "read", demo + "proposal.json", demo + "trace.json"],
      { encoding: "utf8" },
    ),
  );
  assert.equal(trace.find((row) => row.alert).tick, 12);
  assert.equal(trace.at(-1).alert, false);
  assert.equal(
    spawnSync(process.execPath, [cli, "deploy"], { encoding: "utf8" }).status,
    1,
  );
});
