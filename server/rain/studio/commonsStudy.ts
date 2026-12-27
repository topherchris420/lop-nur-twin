/** Frozen pilot. Only this module's scripted instrument can run here. */
import type { Post, Snapshot } from "../../../src/bethesda/rain/studioProtocol.js";
import {
  PROTOCOL_SHA256,
  cases,
  confidentError,
  correct,
  generateCase,
  type Truth,
} from "../../../src/rain/collaboration/evaluation.js";
import { heldOutSystems } from "../../../src/rain/collaboration/episode.js";
import { rosterSha256 } from "../../../src/rain/collaboration/roster.js";
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import { draws, protocol } from "./study.js";
import { Session, type Driver } from "./session.js";
import plan from "./commons-study-v2.json" with { type: "json" };

const frozen = "e51bdbe13458f39447e4120c44d923912dcb6f74a140cd2cba38dd30931be6d9";
const arms = ["conventional", "salon"] as const;
type Arm = (typeof arms)[number];

export function calibrationScope() {
  if (
    sha256Json(plan) !== frozen ||
    PROTOCOL_SHA256 !== plan.generator ||
    protocol !== plan.studio ||
    rosterSha256() !== plan.roster
  )
    throw new Error("Study changed. Freeze a new protocol.");
  return {
    protocol: frozen,
    split: "dry",
    generation: "scripted",
    plan: structuredClone(plan),
  };
}

export function priorCases() {
  return [
    ...cases("development"),
    ...cases("held_out"),
    ...draws("dry"),
    ...draws("live"),
    generateCase("development", 0, 0x5241494e),
  ];
}

export function calibrationCases() {
  calibrationScope();
  const previous = priorCases();
  const seeds = new Set(previous.map((c) => c.seed));
  const systems = new Set(
    [...previous.map((c) => c.system), ...heldOutSystems().map((c) => c.oscillator)].map(
      sha256Json,
    ),
  );
  const seed = (split: string, i: number) =>
    parseInt(sha256(frozen + ":" + split + ":" + i).slice(0, 8), 16);
  // Reserve future seeds without generating those cases or reading their answers.
  for (let i = 0; i < plan.pairs; i++) {
    const n = seed("live", i);
    if (seeds.has(n)) throw new Error("Repeated seed");
    seeds.add(n);
  }
  return Array.from({ length: plan.pairs }, (_, i) => {
    const subject = generateCase("held_out", i, seed("dry", i));
    const digest = sha256Json(subject.system);
    if (seeds.has(subject.seed) || systems.has(digest)) throw new Error("Repeated case");
    seeds.add(subject.seed);
    systems.add(digest);
    return { i, subject, order: i % 2 ? [...arms].reverse() : [...arms] };
  });
}

const scripted: Driver = {
  generation: "scripted",
  model: "scripted-control",
  policy({ brief, turn, readings }): Post {
    const r = readings.at(-1)!;
    const salon = brief.mode === "salon";
    const question = "Does the longer observation change the ordering?";
    const label = "Observed RMS A/B = " + r.ratio;
    return {
      move: turn === 1 ? "question" : "note",
      text: turn === 1 ? question : label + ". Finite window only.",
      reply: turn === 1 ? null : turn - 1,
      cite: r.window,
      decision: r.verdict,
      artifact:
        salon && turn === 7 ? { kind: "diagram", text: label, ratio: r.ratio } : null,
      credit: salon && turn === 8 ? 7 : null,
      ...(salon && {
        salon: {
          question: turn === 1 ? question : null,
          invite: turn === 1 ? "Luca" : null,
          response: turn === 2 ? { turn: 1, choice: "accept" } : null,
          experiment: null,
        },
      }),
    };
  },
};

// Only trusted in-process Session snapshots enter the pilot. No transcript import.
export function decisions(
  truth: Truth,
  posts: Post[],
  finalWindow: Post["decision"] | null,
) {
  const first = posts[0]?.decision;
  const last = finalWindow && posts.length === plan.brief.turns ? posts.at(-1)! : null;
  const right = !!last && correct(last.decision, truth);
  const supported =
    right &&
    last?.cite === "long" &&
    last.decision !== "inconclusive" &&
    last.decision === finalWindow;
  return {
    incomplete: !last,
    correct: right,
    supported,
    correction: supported && !!first && confidentError(first, truth),
    regression: !!last && !!first && correct(first, truth) && !right,
    decided: !!last && last.decision !== "inconclusive",
    abstained: last?.decision === "inconclusive",
    falseFinal: !!last && confidentError(last.decision, truth),
    falsePosts: posts.filter((p) => confidentError(p.decision, truth)).length,
    posts: posts.length,
    artifacts: posts.filter((p) => p.artifact).length,
  };
}
export function score(truth: Truth, s: Snapshot | null, disqualified = false) {
  const board = s?.board ?? [];
  const readings =
    s?.readings.map((r) => ({
      ...r,
      runs: r.runs.map(({ omega, rms, error, steps }) => ({ omega, rms, error, steps })),
    })) ?? [];
  const runs = readings.flatMap((r) => r.runs);
  const complete =
    !disqualified &&
    s?.phase === "complete" &&
    s.attempts === plan.brief.turns &&
    !s.redirects.length &&
    readings[0]?.window === "short" &&
    readings[1]?.window === "long" &&
    runs.length === plan.brief.experiments;
  return {
    ...decisions(
      truth,
      board.map((t) => t.post),
      complete ? readings[1]!.verdict : null,
    ),
    evidence: complete ? sha256Json(readings) : null,
    transcript: s ? sha256Json(board) : null,
    attempts: s?.attempts ?? 0,
    reserved: s?.charged ?? 0,
    reported: s?.reported ?? 0,
    experiments: s?.experiments ?? 0,
    verifiedRuns: runs.length,
    steps: runs.reduce((sum, r) => sum + r.steps, 0),
    phase: s?.phase ?? "unrun",
    reason: s?.reason ?? "Previous failure",
  };
}
type Result = ReturnType<typeof score>;
export function totals(rows: Result[]) {
  const sums: Record<string, number> = {};
  for (const row of rows) {
    for (const [key, value] of Object.entries(row))
      if (typeof value === "number" || typeof value === "boolean")
        sums[key] = (sums[key] ?? 0) + Number(value);
  }
  return { assigned: rows.length, ...sums };
}

export async function calibrate(approval: string, emit: (row: unknown) => void) {
  const scope = calibrationScope();
  if (sha256Json(scope) !== approval) throw new Error("Review the scripted scope first");
  const cases = calibrationCases();
  emit({ scope, approval, caseDigests: cases.map(sha256Json) });
  const rows: Record<Arm, Result[]> = { conventional: [], salon: [] };
  let stopped = false,
    matched = 0,
    mismatch = 0,
    conventionalOnly = 0,
    salonOnly = 0;
  const start = performance.now();
  for (const { i, subject, order } of cases) {
    for (const mode of order) {
      const before = performance.now();
      let snapshot: Snapshot | null = null;
      if (!stopped) {
        const session = new Session({
          id: "commons-dry-" + i + "-" + mode,
          brief: { ...plan.brief, mode },
          subject,
          driver: scripted,
          authorization: approval,
        });
        for (let t = 0; t < plan.brief.turns && session.active(); t++)
          await session.advance(t);
        snapshot = session.snapshot();
      }
      const result = score(subject.truth, snapshot);
      if (result.incomplete) stopped = true;
      rows[mode].push(result);
      emit({
        i,
        mode,
        subject: structuredClone(subject),
        result: { ...result },
        snapshot,
        elapsedMs: performance.now() - before,
      });
    }
    const a = rows.conventional[i]!,
      b = rows.salon[i]!;
    if (a.incomplete || b.incomplete) continue;
    if (a.evidence !== b.evidence) {
      mismatch++;
      stopped = true;
      continue;
    }
    matched++;
    if (a.correction && !b.correction) conventionalOnly++;
    if (!a.correction && b.correction) salonOnly++;
  }
  const report = {
    generation: scope.generation,
    protocol: frozen,
    normalized: sha256Json(rows),
    conventional: totals(rows.conventional),
    salon: totals(rows.salon),
    matched,
    mismatch,
    conventionalOnly,
    salonOnly,
    humanReviews: null,
    elapsedMs: performance.now() - start,
  };
  emit({ report });
  return report;
}
