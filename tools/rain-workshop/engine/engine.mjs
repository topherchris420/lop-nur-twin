// SPDX-License-Identifier: Apache-2.0
//
// The invention engine: quality-diversity search over the mechanism language,
// against a red team that searches the world's genome for episodes that break
// whatever the engine currently does best.
//
//   prior art + random cards ─▶ archive of elites, one per niche
//        ▲                          │ (niche = sensors used × reaction speed)
//        │ mutate, recombine        ▼
//        └──────────── training set = development episodes + red team's finds
//                                   ▲
//        red team mutates genomes ──┘ keeps only observable faults that fool
//                                     the current champions
//
// Selection uses training episodes only. The held-out families are generated
// by a different stream, after the search has been sealed by digest, and the
// search's world refuses to generate them at all.

import {
  CHANNELS,
  LIMITS,
  OPERATORS,
  cardFor,
  explain,
  firstAlarm,
  measure,
  parseExpr,
  sha256,
  LANGUAGE_VERSIONS,
} from "./language.mjs";
import { PRIOR_ART } from "./prior-art.mjs";
import { STRESSES, STRESS_NAMES, stressedSet } from "./stress.mjs";
import {
  FAMILIES,
  HELD_OUT_FAULTS,
  TICKS,
  VISIBLE_FAULTS,
  describeGenome,
  episode,
  mutateGenome,
  observability,
  observableOn,
  rng,
  sampleGenome,
  subsets,
  twinOf,
} from "./world.mjs";

export const DEFAULTS = Object.freeze({
  seed: 3,
  replicates: 3,
  generations: 60,
  batch: 24,
  randomStart: 64,
  adversaryEvery: 5,
  adversaryBatch: 32,
  hallOfFame: 48,
  champions: 6,
});

// The streams that fix the episodes. They do not depend on the search seed, so
// two searches are judged on the same development and held-out episodes.
const DEV_STREAM = 20261214;
const HELD_OUT_STREAM = 7700003;
// Round two's held-out stream, fixed before round two first ran. Round one's
// held-out results motivated round two, so it is judged on episodes nobody
// has looked at.
const ROUND_TWO_STREAM = 9900017;
// Round three's, fixed before round three first ran, after round two's results.
const ROUND_THREE_STREAM = 13300031;
export const ROUND_TWO_STRESS = "progress noise ×4";
const SEARCH_FAMILIES = Object.freeze(["none", ...VISIBLE_FAULTS]);

// Fitness weights, fixed before any held-out episode was generated.
export const WEIGHTS = Object.freeze({
  falseAlarm: 2,
  delay: 0.25,
  size: 0.002,
  delayScale: 32,
});

const round = (x, places = 3) =>
  x === null ? null : Math.round(x * 10 ** places) / 10 ** places;

// ---------------------------------------------------------------- episodes

// Every scored fault episode carries which sensor sets could see it at all
// (compared with its healthy twin). A fault no channel can see is not scored.
const SENSOR_SETS = subsets(CHANNELS);
function scored(genome, families, ledger) {
  const ep = episode(genome, families);
  if (ep.onset === null) return { ...ep, visible: null };
  const twin = episode(twinOf(genome), families);
  if (!observableOn(ep, twin, CHANNELS)) {
    ledger.unobservable.push(genome);
    return null;
  }
  const visible = Object.fromEntries(
    SENSOR_SETS.map((set) => [set.join("+"), observableOn(ep, twin, set)]),
  );
  return { ...ep, visible };
}

export function developmentSet() {
  const next = rng(DEV_STREAM);
  const ledger = { unobservable: [] };
  const episodes = [];
  for (const family of VISIBLE_FAULTS) {
    for (let i = 0; i < 16; i++) {
      const ep = scored(sampleGenome(next, family), SEARCH_FAMILIES, ledger);
      if (ep) episodes.push(ep);
    }
  }
  for (let i = 0; i < 64; i++)
    episodes.push(scored(sampleGenome(next, "none"), SEARCH_FAMILIES, ledger));
  return { episodes, unobservable: ledger.unobservable };
}

// Only `heldOut()` may ask the world for a held-out family.
export function heldOutSet(stream = HELD_OUT_STREAM) {
  const next = rng(stream);
  const ledger = { unobservable: [] };
  const episodes = [];
  const plan = [
    ...HELD_OUT_FAULTS.map((family) => [family, 24]),
    ...VISIBLE_FAULTS.map((family) => [family, 8]),
    ["none", 104],
  ];
  for (const [family, count] of plan) {
    for (let i = 0; i < count; i++) {
      const ep = scored(sampleGenome(next, family), FAMILIES, ledger);
      if (ep) episodes.push(ep);
    }
  }
  return { episodes, unobservable: ledger.unobservable };
}

// ---------------------------------------------------------------- scoring

// Scores a card's first alarms. `faults` are the faults the card's own sensors
// could see; a fault they could not is `blind`, and an alarm after its onset is
// `lucky`, never a catch. An alarm before onset (or on a healthy control) is
// false or early whatever the sensors, and never later counts as a catch.
export function evaluate(card, episodes) {
  const sensors = measure(card.expr).channels.join("+");
  const alarms = new Array(episodes.length);
  const total = {
    episodes: 0,
    faults: 0,
    detections: 0,
    falseOrEarly: 0,
    delaySum: 0,
    blind: 0,
    lucky: 0,
  };
  const byFamily = {};
  for (let i = 0; i < episodes.length; i++) {
    const { genome, onset, frames, visible } = episodes[i];
    const first = firstAlarm(card, frames);
    alarms[i] = first;
    const f = (byFamily[genome.family] ??= {
      episodes: 0,
      faults: 0,
      detections: 0,
      falseOrEarly: 0,
      delaySum: 0,
      blind: 0,
      lucky: 0,
    });
    const seen = onset === null || visible[sensors];
    for (const x of [total, f]) {
      x.episodes++;
      if (onset !== null) x[seen ? "faults" : "blind"]++;
      if (first === null) continue;
      if (onset === null || first < onset) x.falseOrEarly++;
      else if (!seen) x.lucky++;
      else {
        x.detections++;
        x.delaySum += first - onset;
      }
    }
  }
  const finish = (x) => ({
    episodes: x.episodes,
    faults: x.faults,
    detections: x.detections,
    falseOrEarly: x.falseOrEarly,
    meanDelay: x.detections ? round(x.delaySum / x.detections) : null,
    blind: x.blind,
    lucky: x.lucky,
  });
  return {
    ...finish(total),
    byFamily: Object.fromEntries(
      Object.keys(byFamily)
        .sort()
        .map((family) => [family, finish(byFamily[family])]),
    ),
    alarms,
  };
}

export function fitness(result, nodes) {
  const det = result.faults ? result.detections / result.faults : 0;
  const fa = result.falseOrEarly / result.episodes;
  const delay =
    result.meanDelay === null ? 1 : Math.min(1, result.meanDelay / WEIGHTS.delayScale);
  return round(
    det - WEIGHTS.falseAlarm * fa - WEIGHTS.delay * delay - WEIGHTS.size * nodes,
    9,
  );
}

export const SPEEDS = Object.freeze(["fast", "prompt", "patient", "slow", "silent"]);
function speed(result) {
  if (!result.detections) return "silent";
  const d = result.meanDelay;
  return d <= 4 ? "fast" : d <= 8 ? "prompt" : d <= 16 ? "patient" : "slow";
}

// Which sensors a card actually depends on. A channel is inert when holding it
// at its first reading for the whole episode leaves every first alarm where it
// was: `(x >= 16) and seen(activity)` reads activity but needs nothing from it.
// The niche uses these, so decorating a card with a sensor it ignores cannot
// buy it a place.
const frozenCache = new WeakMap();
function frozen(episodes, channel) {
  let byChannel = frozenCache.get(episodes);
  if (!byChannel) frozenCache.set(episodes, (byChannel = {}));
  return (byChannel[channel] ??= episodes.map(({ frames }) =>
    frames.map((f) => ({ ...f, [channel]: frames[0][channel] })),
  ));
}

export function effectiveChannels(card, episodes, baseline) {
  return measure(card.expr).channels.filter((channel) => {
    const held = frozen(episodes, channel);
    for (let i = 0; i < held.length; i++) {
      if (firstAlarm(card, held[i]) !== baseline[i]) return true;
    }
    return false;
  });
}

// ---------------------------------------------------------------- variation

const CONSTANTS = [
  0, 0.01, 0.02, 0.05, 0.1, 0.15, 0.3, 0.5, 1, 2, 3, 4, 6, 8, 12, 16, 24,
];
// The operators the running search may draw, in drawing order. Set by
// invent() for its language version and restored afterwards: version 1 is
// exactly the original list, so earlier rounds draw exactly as they did.
let OPS = LANGUAGE_VERSIONS[1];
const pick = (next, list) => list[Math.floor(next() * list.length)];
const clone = (x) => JSON.parse(JSON.stringify(x));

function constantFor(next, bound) {
  if (!bound) return { k: pick(next, CONSTANTS) };
  if (bound.integer)
    return { k: bound.min + Math.floor(next() * (bound.max - bound.min + 1)) };
  return { k: round(bound.min + next() * (bound.max - bound.min)) };
}

function grow(next, depth) {
  if (depth <= 1 || next() < 0.3) {
    return next() < 0.6 ? { ch: pick(next, CHANNELS) } : constantFor(next);
  }
  const op = pick(next, OPS);
  const spec = OPERATORS[op];
  const args = Array.from({ length: spec.arity }, (_, i) =>
    spec.params[i] ? constantFor(next, spec.params[i]) : grow(next, depth - 1),
  );
  return { op, args };
}

// Every node with the slot that holds it, minus constant parameters, which
// only constant mutation may touch.
function slots(root) {
  const out = [{ get: () => root, set: null, depth: 1 }];
  const walk = (node, depth) => {
    if (!("op" in node)) return;
    const spec = OPERATORS[node.op];
    node.args.forEach((arg, i) => {
      out.push({
        get: () => node.args[i],
        set: (v) => (node.args[i] = v),
        depth: depth + 1,
        param: spec.params[i] ?? null,
      });
      walk(arg, depth + 1);
    });
  };
  walk(root, 1);
  return out;
}

function nudge(next, k, bound) {
  let v;
  if (next() < 0.5) v = k * (0.7 + 0.6 * next());
  else
    v =
      k +
      (Math.abs(k) >= 1 ? 1 + Math.floor(next() * 3) : 0.005 + next() * 0.045) *
        (next() < 0.5 ? -1 : 1);
  if (bound) {
    v = Math.max(bound.min, Math.min(bound.max, v));
    return bound.integer ? Math.round(v) : round(v);
  }
  return round(Math.max(-LIMITS.constant, Math.min(LIMITS.constant, v)));
}

const VARIATIONS = {
  constant(next, a) {
    const consts = slots(a).filter((s) => "k" in s.get());
    if (!consts.length) return null;
    const s = pick(next, consts);
    const k = nudge(next, s.get().k, s.param);
    if (s.set) s.set({ k });
    else return { k };
    return a;
  },
  point(next, a) {
    const s = pick(
      next,
      slots(a).filter((x) => !x.param),
    );
    const node = s.get();
    let replacement;
    if ("ch" in node) replacement = { ch: pick(next, CHANNELS) };
    else if ("k" in node) replacement = constantFor(next);
    else {
      const spec = OPERATORS[node.op];
      const same = OPS.filter(
        (op) =>
          OPERATORS[op].arity === spec.arity &&
          JSON.stringify(OPERATORS[op].params) === JSON.stringify(spec.params),
      );
      replacement = { op: pick(next, same), args: node.args };
    }
    if (!s.set) return replacement;
    s.set(replacement);
    return a;
  },
  regrow(next, a) {
    const s = pick(
      next,
      slots(a).filter((x) => !x.param),
    );
    const fresh = grow(next, 2 + Math.floor(next() * 3));
    if (!s.set) return fresh;
    s.set(fresh);
    return a;
  },
  crossover(next, a, b) {
    const s = pick(
      next,
      slots(a).filter((x) => !x.param),
    );
    const donor = clone(
      pick(
        next,
        slots(b).filter((x) => !x.param),
      ).get(),
    );
    if (!s.set) return donor;
    s.set(donor);
    return a;
  },
  hoist(next, a) {
    const inner = slots(a).filter((x) => !x.param && "op" in x.get() && x.depth > 1);
    return inner.length ? clone(pick(next, inner).get()) : null;
  },
  wrap(next, a) {
    const glue = pick(next, ["and", "or", "ge", "max", "min", "sub"]);
    const other = glue === "ge" ? constantFor(next) : grow(next, 3);
    return { op: glue, args: next() < 0.5 ? [a, other] : [other, a] };
  },
};
const VARIATION_NAMES = Object.keys(VARIATIONS);

function vary(next, parent, donor) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const operator = pick(next, VARIATION_NAMES);
    const child = VARIATIONS[operator](next, clone(parent.card.expr), donor.card.expr);
    if (!child) continue;
    try {
      const expr = parseExpr(child);
      if (!measure(expr).channels.length) continue;
      return {
        card: cardFor(expr),
        operator,
        parents:
          operator === "crossover" ? [parent.card.id, donor.card.id] : [parent.card.id],
      };
    } catch {
      // Out of the language's bounds: try another variation.
    }
  }
  return null;
}

// Occam's pass: replace a subtree by one of its own arguments or by a constant
// whenever no first alarm on the training episodes moves. The result behaves
// identically on everything the search has seen and says it in fewer parts.
export function prune(card, episodes) {
  const target = evaluate(card, episodes).alarms;
  const same = (expr) => {
    for (let i = 0; i < episodes.length; i++) {
      if (firstAlarm({ expr }, episodes[i].frames) !== target[i]) return false;
    }
    return true;
  };
  let expr = clone(card.expr);
  let size = measure(expr).nodes;
  let width = measure(expr).channels.length;
  for (let changed = true; changed;) {
    changed = false;
    for (const slot of slots(expr).filter((x) => !x.param)) {
      const node = slot.get();
      const options =
        "op" in node
          ? [
              ...node.args.filter((_, i) => !OPERATORS[node.op].params[i]),
              { k: 0 },
              { k: 1 },
            ]
          : "ch" in node
            ? [{ k: 0 }, { k: 1 }]
            : [];
      for (const option of options) {
        const trial = slot.set ? (slot.set(clone(option)), expr) : clone(option);
        let parsed = null;
        try {
          parsed = parseExpr(trial);
        } catch {
          parsed = null;
        }
        const shape = parsed && measure(parsed);
        const smaller =
          shape &&
          shape.channels.length > 0 &&
          (shape.nodes < size || shape.channels.length < width);
        if (smaller && same(parsed)) {
          expr = clone(parsed);
          size = shape.nodes;
          width = shape.channels.length;
          changed = true;
          break;
        }
        if (slot.set) slot.set(node);
      }
      if (changed) break;
    }
  }
  return cardFor(parseExpr(expr));
}

// ---------------------------------------------------------------- the search

function assess(card, episodes) {
  const shape = measure(card.expr);
  const training = evaluate(card, episodes);
  const effective = effectiveChannels(card, episodes, training.alarms);
  return {
    card,
    shape,
    effective,
    training,
    fitness: fitness(training, shape.nodes),
    cell: `${effective.join("+") || "none"}|${speed(training)}`,
  };
}

const better = (a, b) =>
  a.fitness !== b.fitness
    ? a.fitness > b.fitness
    : a.shape.nodes !== b.shape.nodes
      ? a.shape.nodes < b.shape.nodes
      : a.card.id < b.card.id;

// A champion is fooled by a false alarm, or by missing a fault its own sensors
// could see. Missing one they could not is the sensors' limit, not its failure.
function fooled(card, ep) {
  const first = firstAlarm(card, ep.frames);
  if (ep.onset === null) return first !== null;
  if (first !== null && first < ep.onset) return true;
  return first === null && ep.visible[measure(card.expr).channels.join("+")];
}

export function invent(options = {}) {
  const { trainingStress = null, language = 1, ...numbers } = options;
  if (!Object.hasOwn(LANGUAGE_VERSIONS, language))
    throw new RangeError("unknown language version");
  const previous = OPS;
  OPS = LANGUAGE_VERSIONS[language];
  try {
    return search(trainingStress, language, numbers);
  } finally {
    OPS = previous;
  }
}

function search(trainingStress, language, numbers) {
  if (trainingStress !== null && !STRESS_NAMES.includes(trainingStress)) {
    throw new RangeError("trainingStress must name a stress");
  }
  const config = { ...DEFAULTS, ...numbers };
  for (const [key, value] of Object.entries(config)) {
    if (!Number.isInteger(value) || value < 0 || value > 1e6) {
      throw new RangeError(`${key} must be a small non-negative integer`);
    }
  }
  const next = rng(config.seed);
  const dev = developmentSet();
  const lineage = new Map();
  const origins = new Map(
    PRIOR_ART.map((p) => [p.card.id, `prior-art:brief-${p.brief}:${p.source}`]),
  );
  let hall = [];
  // A widened contract: the development episodes again, rewritten by a stress.
  const base = trainingStress
    ? [
        ...dev.episodes,
        ...stressedSet(
          dev.episodes.map((e) => e.genome),
          trainingStress,
        ).episodes,
      ]
    : dev.episodes;
  let training = base;
  let archive = new Map();
  let evaluations = 0;
  let generation = 0;
  const redTeam = { rounds: 0, proposed: 0, unobservable: 0, admitted: 0 };

  const record = (card, entry) => {
    if (!lineage.has(card.id))
      lineage.set(card.id, { id: card.id, expr: card.expr, ...entry });
  };
  const offer = (candidate) => {
    evaluations++;
    // A card no sensor affects carries no information about the worker.
    if (!candidate.effective.length) return false;
    const current = archive.get(candidate.cell);
    if (!current || better(candidate, current)) {
      archive.set(candidate.cell, candidate);
      return true;
    }
    return false;
  };
  const rebuild = () => {
    const elites = [...archive.values()].map((e) => e.card);
    archive = new Map();
    for (const card of elites) offer(assess(card, training));
  };

  for (const p of PRIOR_ART) {
    record(p.card, {
      origin: origins.get(p.card.id),
      parents: [],
      operator: null,
      generation: 0,
    });
    offer(assess(p.card, training));
  }
  for (let i = 0; i < config.randomStart; i++) {
    const raw = { op: "ge", args: [grow(next, 4), constantFor(next)] };
    let expr;
    try {
      expr = parseExpr(raw);
    } catch {
      continue;
    }
    if (!measure(expr).channels.length) continue;
    const card = cardFor(expr);
    if (offer(assess(card, training))) {
      record(card, { origin: "random", parents: [], operator: "grow", generation: 0 });
    }
  }

  const redTeamRound = () => {
    redTeam.rounds++;
    const champions = [...archive.values()]
      .sort((a, b) => (better(a, b) ? -1 : 1))
      .slice(0, config.champions)
      .map((e) => e.card);
    const parents = [
      ...hall.map((h) => h.episode.genome),
      ...dev.episodes.map((e) => e.genome),
    ];
    const known = new Set(hall.map((h) => sha256(h.episode.genome)));
    for (let i = 0; i < config.adversaryBatch; i++) {
      const genome = mutateGenome(next, pick(next, parents), SEARCH_FAMILIES);
      redTeam.proposed++;
      const digest = sha256(genome);
      if (known.has(digest)) continue;
      const ledger = { unobservable: [] };
      const ep = scored(genome, SEARCH_FAMILIES, ledger);
      if (!ep) {
        redTeam.unobservable++;
        continue;
      }
      const fools = champions.filter((card) => fooled(card, ep)).map((card) => card.id);
      if (!fools.length) continue;
      known.add(digest);
      hall.push({
        episode: ep,
        foolRate: fools.length / champions.length,
        fools,
        generation,
        digest,
      });
    }
    hall.sort((a, b) => b.foolRate - a.foolRate || (a.digest < b.digest ? -1 : 1));
    hall = hall.slice(0, config.hallOfFame);
    redTeam.admitted = hall.length;
    training = [...base, ...hall.map((h) => h.episode)];
    rebuild();
  };

  for (generation = 1; generation <= config.generations; generation++) {
    const elites = [...archive.values()].sort((a, b) => (a.cell < b.cell ? -1 : 1));
    for (let b = 0; b < config.batch; b++) {
      const child = vary(next, pick(next, elites), pick(next, elites));
      if (!child) continue;
      const candidate = assess(child.card, training);
      if (offer(candidate)) {
        record(child.card, {
          origin: "engine",
          parents: child.parents,
          operator: child.operator,
          generation,
        });
      }
    }
    if (config.adversaryEvery && generation % config.adversaryEvery === 0) redTeamRound();
  }

  // Prune every engine-made elite before anything is sealed or selected.
  for (const elite of [...archive.values()]) {
    if (origins.has(elite.card.id)) continue;
    const simpler = prune(elite.card, training);
    if (simpler.id === elite.card.id) continue;
    record(simpler, {
      origin: "engine",
      parents: [elite.card.id],
      operator: "occam",
      generation,
    });
    const before = archive.get(elite.cell);
    if (before === elite) archive.delete(elite.cell);
    offer(assess(simpler, training));
  }

  const elites = [...archive.values()].sort((a, b) => (a.cell < b.cell ? -1 : 1));
  const engineMade = elites.filter((e) => !origins.has(e.card.id));
  const lead = [...engineMade].sort((a, b) => (better(a, b) ? -1 : 1))[0] ?? null;
  const sealed = {
    config,
    trainingStress,
    ...(language === 1 ? {} : { language }),
    weights: WEIGHTS,
    elites: elites.map((e) => e.card),
    lead: lead?.card.id ?? null,
    hall: hall.map((h) => h.episode.genome),
  };
  return {
    config,
    trainingStress,
    language,
    dev,
    training,
    elites,
    lead,
    hall,
    lineage,
    origins,
    redTeam,
    evaluations,
    searchDigest: sha256(sealed),
  };
}

// ---------------------------------------------------------------- report

// A result without its per-episode alarm ticks, for the record.
function summary(result) {
  const rest = { ...result };
  delete rest.alarms;
  return rest;
}

function novelty(alarmsA, alarmsB) {
  let differ = 0;
  for (let i = 0; i < alarmsA.length; i++) {
    const a = alarmsA[i];
    const b = alarmsB[i];
    if ((a === null) !== (b === null) || (a !== null && Math.abs(a - b) > 2)) differ++;
  }
  return round(differ / alarmsA.length);
}

// P dominates I on the held-out test when it needs no sensor I lacks, catches
// at least as much, false-alarms no more, reacts no slower, and is strictly
// better on one of them.
function dominates(p, i) {
  const subset = p.effective.every((c) => i.shape.channels.includes(c));
  const d = (x) => (x.heldOut.meanDelay === null ? Infinity : x.heldOut.meanDelay);
  const geq =
    p.heldOut.detections >= i.heldOut.detections &&
    p.heldOut.falseOrEarly <= i.heldOut.falseOrEarly &&
    d(p) <= d(i);
  const strict =
    p.heldOut.detections > i.heldOut.detections ||
    p.heldOut.falseOrEarly < i.heldOut.falseOrEarly ||
    d(p) < d(i);
  return subset && geq && strict;
}

function ancestry(id, lineage) {
  const chain = [];
  const seen = new Set();
  let cursor = id;
  while (cursor && lineage.has(cursor) && !seen.has(cursor)) {
    seen.add(cursor);
    const step = lineage.get(cursor);
    chain.push(step);
    cursor = step.parents[0] ?? null;
  }
  return chain;
}

function observabilityMap(genomes, families) {
  const sets = subsets(CHANNELS).map((s) => s.join("+"));
  const out = {};
  for (const g of genomes) {
    if (g.family === "none") continue;
    const seen = observability(g, families);
    const row = (out[g.family] ??= Object.fromEntries([
      ["faults", 0],
      ...sets.map((s) => [s, 0]),
    ]));
    row.faults++;
    for (const s of sets) if (seen[s]) row[s]++;
  }
  return Object.fromEntries(
    Object.keys(out)
      .sort()
      .map((f) => [f, out[f]]),
  );
}

// Shapes with constants abstracted, so `x >= 5.04` and `x >= 7` share one.
function shapeOf(node) {
  if ("ch" in node) return node.ch;
  if ("k" in node) return "k";
  return `${node.op}(${node.args.map(shapeOf).join(",")})`;
}

function subtreeShapes(expr, maxNodes = 5) {
  const out = new Set();
  const walk = (node) => {
    const size = measure(node).nodes;
    if (size >= 2 && size <= maxNodes && measure(node).channels.length)
      out.add(shapeOf(node));
    if ("op" in node) node.args.forEach(walk);
  };
  walk(expr);
  return out;
}

// Ideas that independent searches arrived at separately: a part (constants
// abstracted) found in useful elites of most seeds that no prior-art card has.
function convergentMotifs(runs) {
  const prior = new Set(PRIOR_ART.flatMap((p) => [...subtreeShapes(p.card.expr)]));
  const bySeed = runs.map((r) => {
    const found = new Set();
    for (const e of r.elites) {
      if (r.origins.has(e.card.id) || !e.training.detections || e.fitness <= 0) continue;
      for (const shape of subtreeShapes(e.card.expr)) found.add(shape);
    }
    return found;
  });
  const counts = new Map();
  for (const found of bySeed)
    for (const shape of found) counts.set(shape, (counts.get(shape) ?? 0) + 1);
  const quorum = Math.ceil(runs.length * 0.75);
  return [...counts]
    .filter(([shape, count]) => count >= quorum && !prior.has(shape))
    .sort((a, b) => b[1] - a[1] || a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1))
    .map(([shape, count]) => ({ shape, seeds: count, of: runs.length }));
}

// What each part of a card buys, measured on development episodes only: the
// card with one operator replaced by one of its own arguments.
function ablations(card, episodes) {
  const base = evaluate(card, episodes);
  const out = [];
  for (const slot of slots(clone(card.expr))) {
    if (slot.param || slot.depth > 3) continue;
    const node = slot.get();
    if (!("op" in node)) continue;
    node.args.forEach((arg, i) => {
      // Keep a part, drop the operator around it. Inside the card a channel may
      // replace a filter (`ema(progress, a)` → `progress`); as the whole card,
      // a bare leaf is not a mechanism.
      if (OPERATORS[node.op].params[i] || (!("op" in arg) && slot.depth === 1)) return;
      const root = clone(card.expr);
      const target = slots(root).find(
        (x) => shapeOf(x.get()) === shapeOf(node) && !x.param,
      );
      const variant = target.set ? (target.set(clone(arg)), root) : clone(arg);
      let parsed;
      try {
        parsed = parseExpr(variant);
      } catch {
        return;
      }
      if (!measure(parsed).channels.length) return;
      const r = evaluate({ expr: parsed }, episodes);
      out.push({
        replaced: explain(node),
        with: explain(arg),
        formula: explain(parsed),
        detections: r.detections - base.detections,
        falseOrEarly: r.falseOrEarly - base.falseOrEarly,
        meanDelay:
          r.meanDelay === null || base.meanDelay === null
            ? null
            : round(r.meanDelay - base.meanDelay),
      });
    });
  }
  return out;
}

function sealedSummary(run, held) {
  const lead = run.lead;
  const heldOut = lead ? summary(evaluate(lead.card, held.episodes)) : null;
  return {
    seed: run.config.seed,
    search: run.searchDigest,
    lead: lead ? explain(lead.card.expr) : null,
    leadCell: lead?.cell ?? null,
    heldOut: heldOut && {
      faults: heldOut.faults,
      detections: heldOut.detections,
      falseOrEarly: heldOut.falseOrEarly,
      meanDelay: heldOut.meanDelay,
      blind: heldOut.blind,
      lucky: heldOut.lucky,
    },
  };
}

// Prior art and inventions on the held-out genomes, rewritten by each stress.
function stressReport(rows, genomes) {
  const brief = (r) => {
    const x = summary(r);
    delete x.byFamily;
    delete x.episodes;
    return x;
  };
  return {
    note: "after sealing; each stress rewrites the held-out episodes and their healthy twins alike",
    stresses: Object.fromEntries(
      STRESS_NAMES.map((name) => {
        const set = stressedSet(genomes, name);
        return [
          name,
          {
            note: STRESSES[name].note,
            episodes: set.episodes.length,
            unobservableNotScored: set.unobservable,
            cards: Object.fromEntries(
              rows.map((r) => [r.id, brief(evaluate(r.card, set.episodes))]),
            ),
          },
        ];
      }),
    ),
  };
}

// Round two: the stress that broke round one's frontier timer joins the
// training world, searches run again under new seals, and everything is judged
// on a fresh held-out stream as generated, under that stress and at half scale.
function laterRound(options, earlier, round) {
  const runs = Array.from({ length: options.replicates + 1 }, (_, i) =>
    invent({
      ...options,
      replicates: 0,
      seed: options.seed + 1000 * i,
      trainingStress: ROUND_TWO_STRESS,
      language: round.language,
    }),
  );
  const held = heldOutSet(round.stream);
  const genomes = held.episodes.map((e) => e.genome);
  const conditions = {
    "as generated": held.episodes,
    [ROUND_TWO_STRESS]: stressedSet(genomes, ROUND_TWO_STRESS).episodes,
    "progress at half scale": stressedSet(genomes, "progress at half scale").episodes,
  };
  const contenders = new Map();
  const add = (card, role) => {
    const id = card.id;
    if (!contenders.has(id))
      contenders.set(id, { id, formula: explain(card.expr), card, roles: [] });
    contenders.get(id).roles.push(role);
  };
  for (const e of earlier) add(e.card, e.role);
  for (const p of PRIOR_ART)
    if (p.brief === "001" || p.source === "receipt-fixed-long")
      add(p.card, `prior art, brief ${p.brief}`);
  for (const r of runs)
    if (r.lead) add(r.lead.card, `${round.name} lead (seed ${r.config.seed})`);
  const brief = (x) => {
    const y = summary(x);
    delete y.byFamily;
    delete y.episodes;
    return y;
  };
  const base = (r) => r.training.slice(0, r.training.length - r.hall.length);
  const uses = (expr, op) =>
    "op" in expr && (expr.op === op || expr.args.some((arg) => uses(arg, op)));
  const record = {
    note: round.note,
    trainingStress: ROUND_TWO_STRESS,
    language: round.language,
    digests: { heldOut: sha256(genomes) },
    runs: runs.map((r) => ({
      seed: r.config.seed,
      search: r.searchDigest,
      lead: r.lead ? explain(r.lead.card.expr) : null,
      leadCell: r.lead?.cell ?? null,
      // Taken apart on the round's own training world, without the red team's finds.
      leadAblations: r.lead ? ablations(r.lead.card, base(r)) : [],
    })),
    contenders: [...contenders.values()].map((c) => ({
      id: c.id,
      formula: c.formula,
      roles: c.roles,
      results: Object.fromEntries(
        Object.entries(conditions).map(([name, eps]) => [
          name,
          brief(evaluate(c.card, eps)),
        ]),
      ),
    })),
  };
  if (round.newOperator) {
    // Did the searches take up the new operator at all, and where?
    record.newOperator = {
      operator: round.newOperator,
      elitesUsingIt: runs.flatMap((r) =>
        r.elites
          .filter(
            (e) =>
              e.fitness > 0 &&
              e.training.detections &&
              uses(e.card.expr, round.newOperator),
          )
          .map((e) => ({
            seed: r.config.seed,
            cell: e.cell,
            formula: explain(e.card.expr),
          })),
      ),
      usefulElites: runs.reduce(
        (n, r) =>
          n + r.elites.filter((e) => e.fitness > 0 && e.training.detections).length,
        0,
      ),
    };
  }
  return {
    record,
    leads: runs.flatMap((r) =>
      r.lead
        ? [{ card: r.lead.card, role: `${round.name} lead (seed ${r.config.seed})` }]
        : [],
    ),
  };
}

export function report(options = {}) {
  const run = invent(options);
  const roundOne = run.lead
    ? [{ card: run.lead.card, role: `round one lead (seed ${run.config.seed})` }]
    : [];
  const two = laterRound(run.config, roundOne, {
    name: "round two",
    stream: ROUND_TWO_STREAM,
    language: 1,
    note: "round one's stress result motivated this round; it is judged on a held-out stream generated only after its searches were sealed",
  });
  const three = laterRound(run.config, [...roundOne, ...two.leads], {
    name: "round three",
    stream: ROUND_THREE_STREAM,
    language: 2,
    newOperator: "winmed",
    note: "round two showed that patience, not a new idea, bought noise robustness; one reviewed operator (winmed) is added and the searches run again under new seals, judged on a held-out stream generated only after them",
  });
  // Independent searches: the same episodes, different seeds. Each is sealed
  // before the held-out set exists.
  const others = Array.from({ length: run.config.replicates }, (_, i) =>
    invent({ ...options, seed: run.config.seed + 1000 * (i + 1) }),
  );
  // The search is sealed above. Only now are the held-out episodes generated.
  const held = heldOutSet();
  const lineageOf = (id) => run.lineage.get(id);
  const describe = (card, origin) => {
    const shape = measure(card.expr);
    const development = evaluate(card, run.dev.episodes);
    const heldOut = evaluate(card, held.episodes);
    return {
      id: card.id,
      origin,
      formula: explain(card.expr),
      card,
      shape,
      effective: effectiveChannels(card, run.dev.episodes, development.alarms),
      development,
      heldOut,
      measurementSlotsPerEpisode: shape.channels.length * TICKS,
    };
  };
  const prior = PRIOR_ART.map((p) => ({
    brief: p.brief,
    source: p.source,
    ...describe(p.card, run.origins.get(p.card.id)),
  }));
  const inventions = run.elites.map((e) => {
    const d = describe(
      e.card,
      run.origins.get(e.card.id) ?? lineageOf(e.card.id)?.origin,
    );
    const isPrior = run.origins.has(e.card.id);
    const nearest = prior
      .map((p) => ({
        id: p.id,
        distance: novelty(d.development.alarms, p.development.alarms),
      }))
      .sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1))[0];
    return {
      ...d,
      cell: e.cell,
      trainingFitness: e.fitness,
      isPriorArt: isPrior,
      nearestPriorArt: nearest,
      kind: isPrior
        ? "prior art"
        : !e.training.detections
          ? "silent"
          : nearest.distance < 0.05
            ? "rediscovery"
            : nearest.distance < 0.2
              ? "variant"
              : "new behaviour",
      dominatedOnHeldOutBy: prior.filter((p) => dominates(p, d)).map((p) => p.id),
      dominatesOnHeldOut: isPrior
        ? []
        : prior.filter((p) => dominates(d, p)).map((p) => p.id),
    };
  });
  const strip = (x) => ({
    ...x,
    development: summary(x.development),
    heldOut: summary(x.heldOut),
  });
  const leadRow = run.lead ? inventions.find((i) => i.id === run.lead.card.id) : null;
  return {
    schema: 1,
    brief: "003",
    scope:
      "synthetic offline invention bench; designed fixtures, not independent evidence, a product or a release decision",
    humanReviewRequired: true,
    config: run.config,
    weights: WEIGHTS,
    language: {
      operators: LANGUAGE_VERSIONS[1],
      addedInVersion2: LANGUAGE_VERSIONS[2].filter(
        (op) => !LANGUAGE_VERSIONS[1].includes(op),
      ),
      channels: CHANNELS,
      limits: LIMITS,
      digest: sha256({
        operators: Object.fromEntries(
          LANGUAGE_VERSIONS[1].map((op) => [op, OPERATORS[op]]),
        ),
        channels: CHANNELS,
        limits: LIMITS,
      }),
    },
    digests: {
      development: sha256(run.dev.episodes.map((e) => e.genome)),
      heldOut: sha256(held.episodes.map((e) => e.genome)),
      search: run.searchDigest,
    },
    search: {
      evaluations: run.evaluations,
      trainingEpisodes: run.training.length,
      lineageRecords: run.lineage.size,
      redTeam: run.redTeam,
    },
    episodes: {
      development: run.dev.episodes.length,
      developmentUnobservableNotScored: run.dev.unobservable.length,
      heldOut: held.episodes.length,
      heldOutUnobservableNotScored: held.unobservable.length,
      heldOutFamilies: HELD_OUT_FAULTS,
      visibleFamilies: VISIBLE_FAULTS,
    },
    observability: {
      note: "faults whose trace differs from their healthy twin on each channel set; a zero means no mechanism on those sensors can ever see that family",
      development: observabilityMap(
        [...run.dev.episodes.map((e) => e.genome), ...run.dev.unobservable],
        SEARCH_FAMILIES,
      ),
      heldOut: observabilityMap(
        [...held.episodes.map((e) => e.genome), ...held.unobservable],
        FAMILIES,
      ),
    },
    priorArt: prior.map(strip),
    inventions: inventions.map(strip),
    lead: leadRow
      ? {
          id: leadRow.id,
          formula: leadRow.formula,
          selectedOn:
            "training fitness only, before the held-out episodes were generated",
          ancestry: ancestry(leadRow.id, run.lineage).map(({ expr, ...step }) => ({
            ...step,
            formula: explain(expr),
          })),
        }
      : null,
    leadAblations: leadRow ? ablations(leadRow.card, run.dev.episodes) : [],
    roundTwo: two.record,
    roundThree: three.record,
    stress: stressReport(
      [
        ...prior,
        ...inventions.filter(
          (i) => !i.isPriorArt && i.kind !== "silent" && i.trainingFitness > 0,
        ),
      ],
      held.episodes.map((e) => e.genome),
    ),
    replication: {
      note: "independent searches with other seeds on the same episodes; each sealed before the held-out set was generated",
      runs: [run, ...others].map((r) => sealedSummary(r, held)),
      convergentMotifs: convergentMotifs([run, ...others]),
    },
    blindSpots: run.hall.slice(0, 8).map((h) => ({
      scenario: describeGenome(h.episode.genome),
      genome: h.episode.genome,
      fooledChampions: h.fools,
      foundInGeneration: h.generation,
    })),
  };
}
