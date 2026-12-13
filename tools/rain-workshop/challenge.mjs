// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { parseProposal, replay } from "./instrument.mjs";

const ticks = 56;
const cases = [
  { split: "development", kind: "stall", start: 100 },
  { split: "development", kind: "bursts", start: 200 },
  { split: "development", kind: "wait", start: 300 },
  { split: "challenge", kind: "orbit", start: 7100 },
  { split: "challenge", kind: "reset", start: 7200 },
  { split: "challenge", kind: "bursts", start: 7300 },
  { split: "challenge", kind: "wait", start: 7400 },
  { split: "challenge", kind: "slow", start: 7500 },
  { split: "challenge", kind: "quiet", start: 7600 },
];
const at = (value) => Math.max(0, Math.min(1, value));
function generator(seed) {
  let state = seed;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}

function episode({ split, kind }, seed) {
  const next = generator(seed * 65537);
  const pivot = 12 + Math.floor(next() * 14);
  const waitLength = 6 + Math.floor(next() * 12);
  const cadence = 3 + Math.floor(next() * 5);
  const fault = ["stall", "orbit", "reset"].includes(kind);
  let progress = 0.02;
  let anchor = progress;
  const frames = Array.from({ length: ticks }, (_, i) => {
    const activity = kind === "quiet" ? 0.05 + 0.08 * next() : 0.36 + 0.55 * next();
    const mode =
      kind === "wait" && i >= pivot && i < pivot + waitLength ? "wait" : "work";
    if (i === pivot) anchor = progress;
    if (mode === "work") {
      if (fault && i >= pivot) {
        if (kind === "orbit")
          progress = anchor + [0, 0.018, 0.018, 0, -0.018, -0.018][(i - pivot) % 6];
        if (kind === "reset") progress = anchor - ((i - pivot + 1) % cadence) * 0.008;
        if (kind === "stall") progress = anchor;
      } else if (kind === "bursts") {
        progress += i % cadence === 0 ? cadence * 0.011 : 0;
      } else {
        progress += kind === "slow" ? 0.004 + next() * 0.009 : 0.012 + next() * 0.01;
      }
    }
    const sensed = progress + (next() - 0.5) * 0.004;
    return { mode, activity: at(activity), progress: at(sensed) };
  });
  return { split, kind, seed, onset: fault ? pivot : null, frames };
}

export const trials = () =>
  cases.flatMap((c) => Array.from({ length: 16 }, (_, i) => episode(c, c.start + i)));
const card = (mechanism, patience, minGain) =>
  parseProposal({
    schema: 1,
    id: `${mechanism}-${patience}-${Math.round(minGain * 1000)}`,
    mechanism,
    patience,
    minGain,
  });
export const baseline = card("idle", 5, 0.01);
export const bench = [
  baseline,
  ...["flatline", "debt"].flatMap((m) =>
    [4, 6, 8].flatMap((n) => [0.01, 0.02].map((gain) => card(m, n, gain))),
  ),
];

const mean = (x) =>
  x.length ? Math.round((1000 * x.reduce((a, b) => a + b, 0)) / x.length) / 1000 : null;

export function assess(proposal, episodes) {
  const observed = episodes.map(({ split, kind, seed, onset, frames }) => {
    const reports = replay(proposal, frames);
    const firstAlert = reports.find((frame) => frame.alert)?.tick ?? null;
    const early = firstAlert !== null && (onset === null || firstAlert < onset);
    // A premature alert is not retroactively counted as a useful detection.
    const delay =
      !early && firstAlert !== null && onset !== null ? firstAlert - onset : null;
    return {
      split,
      kind,
      seed,
      onset,
      firstAlert,
      early,
      delay,
      measurementSlots: 2 * frames.length,
    };
  });
  function summarize(rows) {
    return {
      episodes: rows.length,
      faults: rows.filter((r) => r.onset !== null).length,
      detections: rows.filter((r) => r.delay !== null).length,
      prematureOrFalseAlerts: rows.filter((r) => r.early).length,
      meanDelayTicks: mean(rows.flatMap((r) => (r.delay === null ? [] : [r.delay]))),
      measurementSlots: rows.reduce((sum, r) => sum + r.measurementSlots, 0),
    };
  }
  return {
    ...summarize(observed),
    byCase: Object.fromEntries(
      [...new Set(observed.map((r) => r.kind))].map((kind) => [
        kind,
        summarize(observed.filter((r) => r.kind === kind)),
      ]),
    ),
    observed,
  };
}

const digest = (x) => createHash("sha256").update(JSON.stringify(x)).digest("hex");

export function runWorkshop() {
  const fixtures = trials();
  const dev = fixtures.filter((t) => t.split === "development");
  const challenge = fixtures.filter((t) => t.split === "challenge");
  const prototypes = bench.map((p) => ({ proposal: p, development: assess(p, dev) }));
  const selected = prototypes
    .slice(1)
    .sort(
      (a, b) =>
        a.development.prematureOrFalseAlerts - b.development.prematureOrFalseAlerts ||
        b.development.detections - a.development.detections ||
        (a.development.meanDelayTicks ?? Infinity) -
          (b.development.meanDelayTicks ?? Infinity) ||
        (a.proposal.id < b.proposal.id ? -1 : 1),
    )[0].proposal;
  return {
    schema: 1,
    scope: "synthetic offline pilot; not an independent validation or release decision",
    developmentDigest: digest(dev),
    challengeDigest: digest(challenge),
    proposalDigest: digest(bench),
    selectedOnDevelopment: selected.id,
    humanReviewRequired: true,
    results: prototypes.map(({ proposal, development }) => ({
      proposal,
      development,
      challenge: assess(proposal, challenge),
    })),
  };
}
