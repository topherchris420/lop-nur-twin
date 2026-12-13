// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { replay as previous } from "../instrument.mjs";
import { replay } from "./instrument.mjs";

const framesPerCase = 84;
const onset = 48;
const card = (id, kind, floor, ceiling, grace) => ({
  schema: 1,
  id,
  sensor: "committed-sequence",
  memory: { kind, floor, ceiling },
  alarm: { kind: "inspect-after-silence", grace },
});
export const fixed = card("receipt-fixed", "fixed", 9, 9, 0);
export const generous = card("receipt-fixed-long", "fixed", 16, 16, 0);
export const adaptive = card("receipt-cadence", "recent-cadence", 10, 16, 3);
const oldCard = {
  schema: 1,
  id: "debt-8-10",
  mechanism: "debt",
  patience: 8,
  minGain: 0.01,
};

function fixtures(seed, kind) {
  let seq = 0;
  const frames = [];
  const pace = 5 + (seed % 5);
  const phase = seed % 4;
  for (let i = 0; i < framesPerCase; i++) {
    const mode = kind === "wait" && i >= 43 && i < 67 ? "wait" : "work";
    const oldTick = i < onset || kind !== "shift";
    const currentPace = oldTick ? pace : pace + 8;
    const finished = i > 0 && (i + phase) % currentPace === 0;
    const failed = i >= onset && ["stuck", "replayed", "fault-gap"].includes(kind);
    if (finished && !failed && mode === "work") seq++;
    const blinded = i >= onset && ["fault-gap", "healthy-gap"].includes(kind);
    const receipt = blinded
      ? null
      : failed && kind === "replayed" && i % 3 === 0
        ? Math.max(0, seq - 1)
        : seq;
    // Batch worker and loop have byte-identical activity/progress, not merely similar curves.
    const activity = (((i * 37 + seed * 11) % 50) + 42) / 100;
    const progress = i < onset ? (10 + i) / 100 : (58 + (i % 3)) / 100;
    frames.push({ mode, activity, progress, receipt });
  }
  return {
    seed,
    kind,
    onset: ["stuck", "replayed", "fault-gap"].includes(kind) ? onset : null,
    frames,
  };
}

export const dataset = () =>
  Array.from({ length: 20 }, (_, i) => 91001 + i).flatMap((seed, index) =>
    [
      "slow-healthy",
      index % 2 === 0 ? "stuck" : "replayed",
      "healthy-gap",
      "fault-gap",
      "shift",
      "wait",
    ].map((kind) => fixtures(seed, kind)),
  );

export const oldView = (trial) =>
  trial.frames.map(({ mode, activity, progress }) => ({ mode, activity, progress }));
export const receiptView = (trial) =>
  trial.frames.map(({ mode, activity, receipt }) => ({ mode, activity, receipt }));

const checksum = (data) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
const trialsOf = (data, score) =>
  data.map((t) => {
    const outputs = score(t);
    const first = outputs.find((o) => o.state === "inspect")?.tick ?? null;
    const eligible = outputs.slice(t.onset ?? 48);
    return {
      seed: t.seed,
      kind: t.kind,
      onset: t.onset,
      firstAlert: first,
      delay:
        t.onset !== null && first !== null && first >= t.onset ? first - t.onset : null,
      falseOrEarly: first !== null && (t.onset === null || first < t.onset),
      noPostBoundaryEvidence:
        first === null && !eligible.some((o) => o.state === "receipt-observed"),
      unresolvedAtEnd: eligible.at(-1).state === "unresolved",
      unresolvedTicks: eligible.filter((o) => o.state === "unresolved").length,
      evaluatedTicks: eligible.length,
      measurementSlots: t.frames.length * 2,
    };
  });

function counts(rows) {
  const delays = rows.flatMap((r) => (r.delay === null ? [] : [r.delay]));
  return {
    episodes: rows.length,
    faults: rows.filter((r) => r.onset !== null).length,
    detections: delays.length,
    falseOrEarly: rows.filter((r) => r.falseOrEarly).length,
    meanDelay: delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null,
    noPostBoundaryEvidence: rows.filter((r) => r.noPostBoundaryEvidence).length,
    unresolvedAtEnd: rows.filter((r) => r.unresolvedAtEnd).length,
    unresolvedTicks: rows.reduce((a, b) => a + b.unresolvedTicks, 0),
    evaluatedTicks: rows.reduce((a, b) => a + b.evaluatedTicks, 0),
    measurementSlots: rows.reduce((a, b) => a + b.measurementSlots, 0),
  };
}

export function benchmark() {
  const fixtures = dataset();
  const policies = [
    [
      oldCard.id,
      (t) =>
        previous(oldCard, oldView(t)).map(({ tick, alert }) => ({
          tick,
          state: alert ? "inspect" : "unresolved",
        })),
    ],
    ...[fixed, generous, adaptive].map((p) => [p.id, (t) => replay(p, receiptView(t))]),
  ];
  return {
    scope: "matched synthetic instrument test; no external or live validation",
    fixtureDigest: checksum(fixtures),
    policyDigest: checksum([oldCard, fixed, generous, adaptive]),
    oldChannels: ["activity", "progress"],
    replacementChannels: ["activity", "receipt"],
    humanReviewRequired: true,
    policies: Object.fromEntries(
      policies.map(([id, score]) => {
        const rows = trialsOf(fixtures, score);
        const kinds = [...new Set(rows.map((r) => r.kind))];
        return [
          id,
          {
            overall: counts(rows),
            byCase: Object.fromEntries(
              kinds.map((kind) => [kind, counts(rows.filter((r) => r.kind === kind))]),
            ),
            rows,
          },
        ];
      }),
    ),
  };
}

export function witnessKit() {
  const data = dataset();
  const scenarios = ["slow-healthy", "stuck", "healthy-gap", "fault-gap"];
  const traces = scenarios.map((kind) => {
    const frames = receiptView(data.find((t) => t.seed === 91001 && t.kind === kind));
    return { id: kind, frames, expected: replay(generous, frames) };
  });
  return {
    schema: 1,
    scope: "synthetic transport witness; not release approval",
    assumption:
      "Only a trusted task controller increments the run-local sequence after committed work.",
    proposal: generous,
    traces,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, ...extra] = process.argv.slice(2);
  if (extra.length || !["benchmark", "kit"].includes(command)) {
    console.error("Use benchmark or kit");
    process.exitCode = 1;
  } else {
    console.log(JSON.stringify(command === "kit" ? witnessKit() : benchmark(), null, 2));
  }
}
