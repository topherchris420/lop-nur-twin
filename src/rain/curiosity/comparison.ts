/** An offline measuring instrument. No model, session, external data or frozen cases. */
import { mulberry32 } from "../../lib/noise.js";
import { UNSAFE_TEXT } from "../protocol.js";
import { sha256, sha256Json } from "../sha256.js";

const ARMS = ["conventional", "flexible"] as const;
type Arm = (typeof ARMS)[number];
type Answer = "A" | "B" | "tie";
export interface Assignment {
  id: string;
  taskId: string;
  arm: Arm;
  objective: string;
}
export interface Outcome {
  id: string;
  status: "complete" | "failed" | "stopped";
  answer: Answer | null;
  explanation: string;
  elapsedMs: number;
  tokens: number | null;
  costMicros: number | null;
}

export interface Review {
  id: string;
  reader: "R1" | "R2";
  originality: 0 | 1 | 2;
  usefulness: 0 | 1 | 2;
  reason: string;
  likelyUnmasked: boolean;
}

type Random = () => number;
function shuffle<T>(random: Random, values: T[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j]!, values[i]!];
  }
  return values;
}

const families = ["impulse", "drift", "strata"] as const;
function task(family: (typeof families)[number], random: Random, direction: number) {
  const draw = (lo: number, hi: number) => lo + Math.floor(random() * (hi - lo + 1));
  const gap = direction * draw(1, 4);
  let question: string;
  let a: number, b: number;
  // Scoring refers to the exact integers visible in the brief. The chosen gap is
  // only for constructing balanced items, never the scoring key.
  if (family === "impulse") {
    const t = draw(2, 6),
      u = draw(2, 6),
      x = draw(12, 55),
      y = draw(4, 18),
      d = draw(1, 5);
    const a1 = x + u * d + gap,
      a2 = y,
      b1 = x,
      b2 = y + t * d;
    question = `Two rigs apply positive forces, constant for ${t} s then ${u} s. Readings in N: A [${a1}, ${a2}], B [${b1}, ${b2}]. Which transfers greater impulse over the full interval?`;
    a = t * a1 + u * a2;
    b = t * b1 + u * b2;
  } else if (family === "drift") {
    const step = draw(6, 22);
    function sensor(effect: number) {
      const first = draw(30, 85),
        ref = draw(10, 30),
        drift = draw(-6, 9);
      return [first, first + effect + drift, ref, ref + drift] as const;
    }
    const x = sensor(step + gap),
      y = sensor(step);
    question = `Each detector has its own changing additive offset shared by its sample and a stable reference. Readings in mV [sample pre, post, reference pre, post]: A [${x.join(", ")}], B [${y.join(", ")}]. Which sample increased more after drift correction?`;
    a = x[1] - x[0] - (x[3] - x[2]);
    b = y[1] - y[0] - (y[3] - y[2]);
  } else {
    const p = draw(5, 32),
      q = draw(63, 90),
      shift = draw(2, 9);
    const m = draw(2, 9),
      n = draw(2, 9);
    const x = [p + shift + gap, 100, (q - shift) * m, 100 * m] as const;
    const y = [p * n, 100 * n, q, 100] as const;
    question = `Two filters tested on clear then hazy days. Detections/trials: A [${x[0]}/${x[1]}, ${x[2]}/${x[3]}], B [${y[0]}/${y[1]}, ${y[2]}/${y[3]}]. At a site with equally frequent clear and hazy days and equal trials per day, which has higher expected detection using these rates?`;
    // Compare twice the standardized rates using an exact common denominator.
    a = x[0] * x[3] * n + x[2] * x[1] * n;
    b = y[0] * y[3] * m + y[2] * y[1] * m;
  }
  const objective = `Synthetic. ${question} Answer A, B or tie. Explain a check and a limitation.`;
  const truth: Answer = a > b ? "A" : a < b ? "B" : "tie";
  return { taskId: sha256(objective), family, objective, truth };
}

function design(seed: number, pairs: number) {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new Error("Use a uint32 seed");
  if (!Number.isInteger(pairs) || pairs < 6 || pairs > 60 || pairs % 6 !== 0)
    throw new Error("Use 6 to 60 pairs in blocks of six");
  const random = mulberry32(seed);
  const seen = new Set<string>();
  const plan = [];
  for (let i = 0; i < pairs; i += 6) {
    const block = [];
    // Each order sees one A win, one B win, one tie and each family once.
    for (const first of ARMS) {
      const directions = shuffle(random, [-1, 0, 1]);
      for (const family of families) {
        const item = task(family, random, directions.pop()!);
        if (seen.has(item.taskId)) throw new Error("Repeated task, reject design");
        seen.add(item.taskId);
        const arms = first === "conventional" ? ARMS : [...ARMS].reverse();
        block.push({
          ...item,
          arms: arms.map((arm) => ({
            id: sha256Json(["curiosity-pair-v1", seed, pairs, item.taskId, arm]),
            arm,
            taskId: item.taskId,
            objective: item.objective,
          })),
        });
      }
    }
    plan.push(...shuffle(random, block));
  }
  return plan;
}

/** Only the objective belongs in the brief. Never provide the seed, IDs or other arm. */
export function assignments(seed: number, pairs = 6): Assignment[] {
  return design(seed, pairs).flatMap((item) => item.arms);
}

const invalidText = (s: string, max: number) =>
  typeof s !== "string" ||
  s.length > max ||
  UNSAFE_TEXT.test(s) ||
  /[\ud800-\udfff]/u.test(s);

function indexOutcomes(allowed: Set<string>, outcomes: readonly Outcome[]) {
  if (outcomes.length > allowed.size) throw new Error("Excess outcomes");
  const rows = new Map<string, Outcome>();
  for (const row of outcomes) {
    if (!allowed.has(row.id) || rows.has(row.id))
      throw new Error("Unknown or duplicate assignment");
    if (
      !["complete", "failed", "stopped"].includes(row.status) ||
      ![null, "A", "B", "tie"].includes(row.answer) ||
      invalidText(row.explanation, 4096) ||
      !Number.isFinite(row.elapsedMs) ||
      row.elapsedMs < 0 ||
      row.elapsedMs > 86_400_000 ||
      [row.tokens, row.costMicros].some(
        (n) => n !== null && (!Number.isSafeInteger(n) || n < 0 || n > 1e12),
      )
    )
      throw new Error("Invalid outcome");
    rows.set(row.id, { ...row });
  }
  return rows;
}

const calibrationKey = "scripted calibration only";
function mask(assignment: Assignment, row: Outcome | null | undefined, key: string) {
  if (row?.status !== "complete" || !row.explanation.trim()) return null;
  const explanation = row.explanation.replace(
    /\b(James|Jasmine|Luca|Elena|conventional|flexible)\b/gi,
    "[masked]",
  );
  // A review of yesterday's prose must not silently attach to today's answer.
  return {
    id: sha256Json([key, assignment.id, row.answer, row.explanation]),
    objective: assignment.objective,
    answer: row.answer,
    explanation,
  };
}
function checkKey(key: string) {
  if (typeof key !== "string" || key.trim().length < 16 || key.length > 256)
    throw new Error("Invalid private review key");
}

/** Provide a separate private key for a real review. Inspect prose for residual clues. */
export function blindPackets(
  seed: number,
  outcomes: readonly Outcome[],
  pairs = 6,
  maskKey = calibrationKey,
) {
  checkKey(maskKey);
  const plan = assignments(seed, pairs);
  const indexed = indexOutcomes(new Set(plan.map((a) => a.id)), outcomes);
  const items = plan
    .map((a) => mask(a, indexed.get(a.id), maskKey))
    .filter((item) => item !== null);
  return shuffle(
    mulberry32(parseInt(sha256Json([maskKey, seed]).slice(0, 8), 16)),
    items,
  );
}

function indexReviews(ids: Set<string>, reviews: readonly Review[]) {
  if (reviews.length > ids.size * 2) throw new Error("Excess reviews");
  const groups = new Map<string, Review[]>();
  for (const review of reviews) {
    const group = groups.get(review.id) ?? [];
    if (
      !ids.has(review.id) ||
      !["R1", "R2"].includes(review.reader) ||
      group.some((r) => r.reader === review.reader) ||
      ![0, 1, 2].includes(review.originality) ||
      ![0, 1, 2].includes(review.usefulness) ||
      invalidText(review.reason, 1024) ||
      !review.reason.trim() ||
      typeof review.likelyUnmasked !== "boolean"
    )
      throw new Error("Invalid or duplicate review");
    group.push({ ...review });
    groups.set(review.id, group);
  }
  return groups;
}
const decision = (row: Outcome | null) =>
  row?.status === "complete" ? row.answer : null;
const mean = (values: number[]) =>
  values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
const difference = (f: number | null, c: number | null) =>
  f === null || c === null ? null : f - c;
function usage(rows: (Outcome | null)[]) {
  function total(key: "elapsedMs" | "tokens" | "costMicros") {
    const values = rows.map((row) => row?.[key] ?? null).filter((v) => v !== null);
    const observed = values.reduce((s, x) => s + x, 0);
    const missing = rows.length - values.length;
    return { observed, missing, total: missing ? null : observed };
  }
  const elapsed = total("elapsedMs"),
    token = total("tokens"),
    cost = total("costMicros");
  return {
    elapsedMs: elapsed.total,
    tokens: token.total,
    costMicros: cost.total,
    accounting: { elapsed, token, cost },
  };
}

interface Options {
  pairs?: number;
  repeats?: readonly Outcome[];
  reviews?: readonly Review[];
  maskKey?: string;
}

/** No selection by completion. Missing primary assignments stay in the denominator. */
export function evaluatePairs(
  seed: number,
  outcomes: readonly Outcome[],
  options: Options = {},
) {
  const { pairs = 6, repeats = [], reviews = [], maskKey = calibrationKey } = options;
  const plan = design(seed, pairs);
  const ids = new Set(plan.flatMap((item) => item.arms.map((a) => a.id)));
  const first = indexOutcomes(ids, outcomes),
    second = indexOutcomes(ids, repeats);
  const ratings = indexReviews(
    new Set(blindPackets(seed, outcomes, pairs, maskKey).map((p) => p.id)),
    reviews,
  );
  const rows = plan.flatMap(({ truth, family, arms }) =>
    arms.map((assignment) => {
      const primary = first.get(assignment.id) ?? null,
        repeat = second.get(assignment.id) ?? null;
      const answer = decision(primary),
        other = decision(repeat);
      const packet = mask(assignment, primary, maskKey);
      const readers = packet ? (ratings.get(packet.id) ?? []) : [];
      const rating = (metric: "originality" | "usefulness") =>
        readers.length === 2 ? mean(readers.map((r) => r[metric])) : null;
      return {
        ...assignment,
        family,
        truth,
        primary,
        repeat,
        readers,
        answer,
        correct: answer === truth,
        repeated: answer === null || other === null ? null : answer === other,
        originality: rating("originality"),
        usefulness: rating("usefulness"),
      };
    }),
  );
  function summarize(arm: Arm) {
    const set = rows.filter((row) => row.arm === arm);
    const correct = set.filter((row) => row.correct).length;
    const decided = set.filter((row) => row.answer !== null).length;
    const comparable = set.filter((row) => row.repeated !== null);
    const reviewed = set.filter((row) => row.originality !== null);
    return {
      assigned: pairs,
      correct,
      accuracy: correct / pairs,
      decided,
      incorrect: decided - correct,
      abstained: set.filter(
        (row) => row.primary?.status === "complete" && row.answer === null,
      ).length,
      failed: set.filter((row) => row.primary?.status === "failed").length,
      stopped: set.filter((row) => row.primary?.status === "stopped").length,
      missing: set.filter((row) => !row.primary).length,
      repeatDecisions: comparable.length,
      reproducibility: mean(comparable.map((row) => Number(row.repeated))),
      reviewed: reviewed.length,
      originality: mean(reviewed.map((row) => row.originality!)),
      usefulness: mean(reviewed.map((row) => row.usefulness!)),
      likelyUnmasked: set.filter((row) => row.readers.some((r) => r.likelyUnmasked))
        .length,
      ...usage(set.map((row) => row.primary)),
      repeatUsage: usage(set.map((row) => row.repeat)),
    };
  }
  const conventional = summarize("conventional"),
    flexible = summarize("flexible");
  const paired = plan.map(({ taskId }, index) => {
    const pair = rows.slice(2 * index, 2 * index + 2);
    const c = pair.find((r) => r.arm === "conventional")!,
      f = pair.find((r) => r.arm === "flexible")!;
    return {
      taskId,
      accuracy: Number(f.correct) - Number(c.correct),
      originality: difference(f.originality, c.originality),
      usefulness: difference(f.usefulness, c.usefulness),
      reproducibility:
        f.repeated === null || c.repeated === null
          ? null
          : Number(f.repeated) - Number(c.repeated),
    };
  });
  const pairedMean = (
    key: "accuracy" | "originality" | "usefulness" | "reproducibility",
  ) => mean(paired.map((row) => row[key]).filter((v) => v !== null));
  const delta = {
    accuracy: pairedMean("accuracy")!,
    gains: paired.filter((p) => p.accuracy > 0).length,
    losses: paired.filter((p) => p.accuracy < 0).length,
    reviewedPairs: paired.filter((p) => p.originality !== null).length,
    originality: pairedMean("originality"),
    usefulness: pairedMean("usefulness"),
    repeatedPairs: paired.filter((p) => p.reproducibility !== null).length,
    reproducibility: pairedMean("reproducibility"),
    elapsedMs: difference(flexible.elapsedMs, conventional.elapsedMs),
    tokens: difference(flexible.tokens, conventional.tokens),
    costMicros: difference(flexible.costMicros, conventional.costMicros),
  };
  return { designDigest: sha256Json(plan), conventional, flexible, delta, paired, rows };
}
