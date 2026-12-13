// SPDX-License-Identifier: Apache-2.0

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  adaptive,
  benchmark,
  dataset,
  fixed,
  generous,
  oldView,
  receiptView,
  witnessKit,
} from "./bench.mjs";
import { compile, replay } from "./instrument.mjs";

const row = (receipt, mode = "work") => ({ mode, activity: 0.7, receipt });
const rows = (seed) => dataset().filter((t) => t.seed === seed);
const find = (set, kind) => set.find((t) => t.kind === kind);

test("20 matched busy loops and healthy traces give byte-identical legacy telemetry", () => {
  for (const [i, seed] of Array.from({ length: 20 }, (_, j) => [j, 91001 + j])) {
    const set = rows(seed);
    const bad = find(set, i % 2 === 0 ? "stuck" : "replayed");
    const good = find(set, "slow-healthy");
    assert.equal(JSON.stringify(oldView(bad)), JSON.stringify(oldView(good)));
    assert.deepEqual(receiptView(bad).slice(0, 48), receiptView(good).slice(0, 48));
    assert.notDeepEqual(receiptView(bad), receiptView(good));
  }
});

test("even with receipts the 20 hidden-outcome pairs remain indistinguishable", () => {
  for (const seed of Array.from({ length: 20 }, (_, i) => 91001 + i)) {
    const set = rows(seed);
    const a = receiptView(find(set, "healthy-gap"));
    const b = receiptView(find(set, "fault-gap"));
    assert.deepEqual(a, b);
    assert.deepEqual(replay(generous, a), replay(generous, b));
    assert.ok(
      replay(generous, b)
        .slice(48)
        .every((x) => x.state === "unresolved"),
    );
  }
});

test("cache replays and out-of-order IDs never earn progress; missing data cannot trigger an alarm", () => {
  const step = compile(fixed);
  assert.equal(step(row(99)).state, "unresolved");
  for (let i = 0; i < 10; i++)
    assert.notEqual(step(row(98 + (i % 2))).state, "receipt-observed");
  assert.equal(step(row(99)).state, "inspect");
  assert.equal(step(row(null)).state, "unresolved");
  assert.equal(step(row(98)).state, "unresolved");
  assert.equal(step(row(100)).state, "receipt-observed");
  assert.equal(step(row(101, "wait")).state, "unresolved");
});

test("graphs are bounded, causal, and run-scoped", () => {
  for (const bad of [
    { ...fixed, sensor: "shell" },
    { ...fixed, memory: { ...fixed.memory, ceiling: 65 } },
    { ...fixed, alarm: { ...fixed.alarm, source: "eval" } },
    { ...fixed, id: "../../read" },
  ])
    assert.throws(() => compile(bad), TypeError);
  assert.throws(() => compile(fixed)(row(-1)), TypeError);
  assert.throws(() => compile(fixed)({ ...row(1), activity: 1.3 }), TypeError);
  for (const p of [fixed, generous, adaptive]) {
    const input = receiptView(rows(91001)[0]);
    assert.deepEqual(replay(p, input.slice(0, 60)), replay(p, input).slice(0, 60));
    assert.deepEqual(replay(p, input), replay(p, input));
  }
});

test("freeze evidence baselines, denominators and byte-stable fixtures", () => {
  const r = benchmark();
  assert.equal(
    r.fixtureDigest,
    "f0e83604c8092b3f9a0524c31cd3550c31254787e0f24b8cc61dff4af086d9a3",
  );
  assert.equal(
    r.policyDigest,
    "c83f82369d96ea8d74d3490e7d9d701852a2bc83077ccee5f7708088052c8f22",
  );
  assert.equal(r.humanReviewRequired, true);
  for (const [name, detected, early] of [
    ["debt-8-10", 40, 80],
    ["receipt-fixed", 20, 20],
    ["receipt-fixed-long", 20, 6],
    ["receipt-cadence", 20, 16],
  ]) {
    const { overall } = r.policies[name];
    assert.deepEqual(
      [overall.episodes, overall.faults, overall.measurementSlots],
      [120, 40, 20160],
    );
    assert.deepEqual([overall.detections, overall.falseOrEarly], [detected, early]);
  }
  assert.equal(r.policies["receipt-fixed-long"].overall.noPostBoundaryEvidence, 40);
});

test("portable verifier reproduces a kit and rejects a tampered verdict", () => {
  const kit = witnessKit();
  const script = fileURLToPath(new URL("./verify.mjs", import.meta.url));
  const run = () =>
    spawnSync(process.execPath, [script], {
      input: JSON.stringify(kit),
      encoding: "utf8",
    });
  assert.match(run().stdout, /^Replayed 4 traces/);
  kit.traces[0].expected[0].state = "inspect";
  assert.equal(run().status, 1);
});
