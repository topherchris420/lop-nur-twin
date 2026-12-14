// SPDX-License-Identifier: Apache-2.0
//
// The synthetic worker the engine invents against, and the closed genome that
// describes one episode of it. An adversary may only choose a genome inside
// these bounds; a genome is data, and this file decides what it means.
//
// These are designed fixtures, not independent evidence: whoever reads this
// file knows the generator. The random stream is this file's own and is
// isolated from the site, the city and every organism.

import { CHANNELS } from "./language.mjs";

export const TICKS = 96;

// Fault families the search may see, and the ones kept back for the frozen
// held-out test. A search world that asks for a held-out family throws.
export const VISIBLE_FAULTS = Object.freeze(["stall", "orbit", "replay", "thrash"]);
export const HELD_OUT_FAULTS = Object.freeze(["reset", "phantom", "degrade"]);
export const FAMILIES = Object.freeze(["none", ...VISIBLE_FAULTS, ...HELD_OUT_FAULTS]);

export const FAMILY_NOTES = Object.freeze({
  none: "healthy: progress and committed receipts keep arriving",
  stall: "progress and receipts stop while activity carries on",
  orbit: "progress circles a point; nothing commits",
  replay: "rework moves progress; receipts repeat or dip, never advance",
  thrash: "activity saturates and progress jitters; nothing commits",
  reset: "progress saw-tooths back to an anchor; nothing commits",
  phantom: "activity and progress look exactly healthy; nothing commits",
  degrade: "activity saturates while work commits six times slower",
});

// Integer genes only, so a genome validates and mutates exactly.
export const GENES = Object.freeze({
  onset: [24, 64], // first faulty tick
  pace: [3, 14], // ticks per committed item
  rate: [2, 9], // progress per tick, thousandths
  burst: [1, 6], // progress arrives every `burst` ticks
  level: [5, 90], // activity level, hundredths
  jitter: [0, 30], // activity noise, hundredths
  noise: [0, 6], // progress sensor noise, thousandths
  dropStart: [0, TICKS - 1], // receipt delivery gap
  dropLen: [0, 24],
  waitStart: [0, TICKS - 1], // a declared wait
  waitLen: [0, 20],
  shiftAt: [0, TICKS - 1], // healthy slowdown from this tick
  shiftFactor: [1, 3],
  seed: [0, 2147483647],
});
export const GENE_NAMES = Object.freeze(Object.keys(GENES));

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseGenome(g, families = FAMILIES) {
  const ok =
    g !== null &&
    typeof g === "object" &&
    Object.keys(g).length === GENE_NAMES.length + 1 &&
    families.includes(g.family) &&
    GENE_NAMES.every(
      (name) =>
        Number.isInteger(g[name]) &&
        g[name] >= GENES[name][0] &&
        g[name] <= GENES[name][1],
    );
  if (!ok) throw new TypeError("Genome refused: unknown family or gene out of bounds");
  return Object.freeze({
    family: g.family,
    ...Object.fromEntries(GENE_NAMES.map((x) => [x, g[x]])),
  });
}

const clamp = (x) => Math.max(0, Math.min(1, x));
const round = (x) => Math.round(x * 1e6) / 1e6;
const ORBIT = [0, 0.018, 0.018, 0, -0.018, -0.018];

// Every random draw happens in the same order whatever the family, so a fault
// episode and its healthy twin differ only where the fault acts.
export function episode(genome, families = FAMILIES) {
  const g = parseGenome(genome, families);
  const next = rng(g.seed);
  const faulty = (i) => g.family !== "none" && i >= g.onset;
  let progress = 0.02;
  let anchor = progress;
  let seq = 0;
  const frames = [];
  for (let i = 0; i < TICKS; i++) {
    const rA = next();
    const rP = next();
    const rN = next();
    const mode = i >= g.waitStart && i < g.waitStart + g.waitLen ? "wait" : "work";
    const slow = i >= g.shiftAt ? g.shiftFactor : 1;
    const fault = faulty(i);
    if (i === g.onset) anchor = progress;
    let activity = g.level / 100 + (g.jitter / 100) * (rA - 0.5) * 2;
    if (fault && (g.family === "thrash" || g.family === "degrade"))
      activity = 0.95 + 0.05 * rA;
    const healthyGain =
      i % g.burst === 0 ? ((g.burst * g.rate) / 1000 / slow) * (0.5 + rP) : 0;
    let pace = g.pace * slow;
    let commits = true;
    if (mode === "work") {
      if (!fault || g.family === "replay" || g.family === "phantom")
        progress += healthyGain;
      else if (g.family === "degrade") {
        progress += healthyGain / 6;
        pace *= 6;
      } else if (g.family === "orbit") progress = anchor + ORBIT[(i - g.onset) % 6];
      else if (g.family === "reset") progress = anchor - ((i - g.onset + 1) % 5) * 0.008;
      else if (g.family === "thrash") progress = anchor + 0.03 * (rP - 0.5);
      commits = !fault || g.family === "degrade";
      if (commits && i > 0 && i % pace === 0) seq++;
    }
    const dropped = i >= g.dropStart && i < g.dropStart + g.dropLen;
    const receipt = dropped
      ? null
      : fault && g.family === "replay" && i % 3 === 0
        ? Math.max(0, seq - 1)
        : seq;
    frames.push({
      mode,
      activity: round(clamp(activity)),
      progress: round(clamp(progress + (g.noise / 1000) * (rN - 0.5) * 2)),
      receipt,
    });
  }
  return { genome: g, onset: g.family === "none" ? null : g.onset, frames };
}

export const twinOf = (genome) => ({ ...genome, family: "none" });

// Is a fault visible to a set of channels at all? Compares the fault episode
// with its healthy twin from onset on. If every tick reads the same, no
// mechanism restricted to those channels could ever tell them apart: that is
// a limit of the sensors, not a failure of an invention.
export function observableOn(faultEpisode, twinEpisode, channels) {
  const { onset } = faultEpisode;
  if (onset === null) return true;
  for (let i = onset; i < TICKS; i++) {
    const a = faultEpisode.frames[i];
    const b = twinEpisode.frames[i];
    if (a.mode !== b.mode) return true;
    for (const c of channels) if (a[c] !== b[c]) return true;
  }
  return false;
}

export function observability(genome, families = FAMILIES) {
  const fault = episode(genome, families);
  const twin = episode(twinOf(genome), families);
  return Object.fromEntries(
    subsets(CHANNELS).map((set) => [set.join("+"), observableOn(fault, twin, set)]),
  );
}

export function subsets(items) {
  const out = [];
  for (let mask = 1; mask < 1 << items.length; mask++) {
    out.push(items.filter((_, i) => mask & (1 << i)));
  }
  return out;
}

// A random genome of a given family, drawn from a caller-owned stream.
export function sampleGenome(next, family) {
  const pick = ([lo, hi]) => lo + Math.floor(next() * (hi - lo + 1));
  const g = { family };
  for (const name of GENE_NAMES) g[name] = pick(GENES[name]);
  // Most episodes have no gap, wait or slowdown; the rest have one of each kind.
  if (next() < 0.5) g.dropLen = 0;
  if (next() < 0.5) g.waitLen = 0;
  if (next() < 0.5) g.shiftFactor = 1;
  return g;
}

export function mutateGenome(next, genome, families) {
  const g = { ...genome };
  const changes = 1 + Math.floor(next() * 2);
  for (let c = 0; c < changes; c++) {
    if (next() < 0.15) {
      g.family = families[Math.floor(next() * families.length)];
      continue;
    }
    const name = GENE_NAMES[Math.floor(next() * GENE_NAMES.length)];
    const [lo, hi] = GENES[name];
    const span = name === "seed" ? hi - lo : Math.max(1, Math.round((hi - lo) * 0.25));
    const step = Math.round((next() * 2 - 1) * span) || 1;
    g[name] = Math.max(lo, Math.min(hi, g[name] + step));
  }
  return parseGenome(g, families);
}

export function describeGenome(g) {
  const parts = [`${g.family}`];
  if (g.family !== "none") parts.push(`onset ${g.onset}`);
  parts.push(`commit every ${g.pace}`, `activity ${g.level / 100}`);
  if (g.burst > 1) parts.push(`progress in bursts of ${g.burst}`);
  if (g.dropLen)
    parts.push(`receipts missing ${g.dropStart}–${g.dropStart + g.dropLen - 1}`);
  if (g.waitLen) parts.push(`wait ${g.waitStart}–${g.waitStart + g.waitLen - 1}`);
  if (g.shiftFactor > 1) parts.push(`${g.shiftFactor}× slower from ${g.shiftAt}`);
  return parts.join(", ");
}
