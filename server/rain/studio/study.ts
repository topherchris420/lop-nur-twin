import {
  correct,
  confidentError,
  generateCase,
  caseSeeds,
  wilson,
  type Case,
} from "../../../src/rain/collaboration/evaluation.js";
import { rosterSha256 } from "../../../src/rain/collaboration/roster.js";
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import {
  modes,
  type Mode,
  type Snapshot,
} from "../../../src/bethesda/rain/studioProtocol.js";
import { Session, type Driver } from "./session.js";
import plan from "./study-v1.json" with { type: "json" };

export const protocol = sha256Json(plan);
if (protocol !== "6b37667c7e9a059ab9e60a27ec56a3f0f27f1dc586385ef1d52734d0a11a6481")
  throw new Error("Study changed. Freeze a new protocol.");

export function draws(split: "dry" | "live") {
  const prior = new Set([...caseSeeds("development"), ...caseSeeds("held_out")]);
  return Array.from({ length: plan.pairs }, (_, i) => {
    const seed = parseInt(sha256(protocol + ":" + split + ":" + i).slice(0, 8), 16);
    if (prior.has(seed)) throw new Error("Repeated case");
    prior.add(seed);
    return generateCase("held_out", i, seed);
  });
}

export const control: Driver = {
  generation: "scripted",
  model: "scripted-control",
  policy(c) {
    const r = c.readings.at(-1)!;
    const creative = c.brief.mode === "creative";
    return {
      move: "note",
      text: "Scripted control. Read the latest window criterion.",
      reply: c.turn === 1 ? null : c.turn - 1,
      decision: r.verdict,
      cite: r.window,
      artifact:
        creative && c.turn === 3
          ? { kind: "diagram", text: "A / B = " + r.ratio, ratio: r.ratio }
          : null,
      credit: creative && c.turn === 4 ? 3 : null,
    };
  },
};

export function score(subject: Case, s: Snapshot | null) {
  const turns = s?.board ?? [];
  const complete =
    s?.phase === "complete" &&
    turns.length === 4 &&
    s.attempts === 4 &&
    s.readings.length === 2 &&
    s.redirects.length === 0;
  const first = turns[0]?.post.decision;
  const final = complete ? turns[3]!.post : null;
  const third = turns[2]?.post;
  const long = s?.readings.find((r) => r.window === "long");
  const truth = subject.truth;
  const right = !!final && correct(final.decision, truth);
  const correction = right && !!first && confidentError(first, truth);
  const linked =
    correction &&
    final?.credit === 3 &&
    final.cite === "long" &&
    third?.cite === "long" &&
    third.artifact?.kind === "diagram" &&
    third.artifact.ratio !== null &&
    !!long &&
    Math.abs(long.ratio - third.artifact.ratio) <= 1e-5 &&
    long.verdict !== "inconclusive" &&
    third.decision === long.verdict &&
    final.decision === long.verdict;
  return {
    initial: first ?? null,
    final: final?.decision ?? null,
    correct: right,
    falseConfident: !!final && confidentError(final.decision, truth),
    abstained: final?.decision === "inconclusive",
    incomplete: !complete,
    correction,
    regression: !!final && !!first && correct(first, truth) && !right,
    artifacts: turns.filter((t) => t.post.artifact).length,
    credited: !!final?.credit,
    verifiedNumericLink: linked,
    attempts: s?.attempts ?? 0,
    tokensReserved: s?.charged ?? 0,
    tokensReported: s?.reported ?? 0,
    experimentsReserved: s?.experiments ?? 0,
    runs: s?.readings.flatMap((r) => r.runs).length ?? 0,
    steps: s?.readings.flatMap((r) => r.runs).reduce((n, r) => n + r.steps, 0) ?? 0,
  };
}
type Result = ReturnType<typeof score>;
function summary(rows: Result[]) {
  const count = (key: keyof Result) => rows.reduce((n, r) => n + Number(r[key]), 0);
  const n = rows.length,
    decided = n - count("incomplete") - count("abstained");
  return {
    n,
    decided,
    correct: count("correct"),
    accuracy95: wilson(count("correct"), n),
    falseConfident: count("falseConfident"),
    errorAmongDecisions95: wilson(count("falseConfident"), decided),
    abstained: count("abstained"),
    incomplete: count("incomplete"),
    corrections: count("correction"),
    regressions: count("regression"),
    artifacts: count("artifacts"),
    credited: count("credited"),
    verifiedNumericLinks: count("verifiedNumericLink"),
    attempts: count("attempts"),
    tokensReserved: count("tokensReserved"),
    tokensReported: count("tokensReported"),
    experimentsReserved: count("experimentsReserved"),
    runs: count("runs"),
    steps: count("steps"),
  };
}
export function scope(driver: Driver) {
  return {
    protocol,
    roster: rosterSha256(),
    generation: driver.generation,
    model: driver.model,
    pairs: plan.pairs,
    perMeeting: {
      seconds: plan.seconds,
      tokens: plan.tokens,
      experiments: plan.experiments,
      turns: plan.seats.length,
      objective: plan.question,
    },
    arms: modes,
  };
}
export async function study(
  driver: Driver,
  approved: string,
  emit: (row: unknown) => void,
) {
  const grant = scope(driver);
  if (approved !== sha256Json(grant)) throw new Error("Review the study scope first");
  const split = driver.generation === "model" ? "live" : "dry";
  const cases = draws(split);
  const rows: Record<Mode, Result[]> = { creative: [], conventional: [] };
  let stopped = false;
  const started = performance.now();
  const globalLimit = plan.pairs * 2 * plan.seconds * 1000;
  let wins = 0,
    losses = 0,
    paired = 0;
  emit({ scope: grant, split, approved, caseDigests: cases.map(sha256Json) });
  for (const [i, subject] of cases.entries()) {
    const order = i % 2 ? [...modes].reverse() : modes;
    for (const mode of order) {
      const start = performance.now();
      let snapshot: Snapshot | null = null;
      if (!stopped && start - started + plan.seconds * 1000 <= globalLimit) {
        const session = new Session({
          id: "studio-" + split + "-" + i + "-" + mode,
          brief: { ...grant.perMeeting, mode },
          authorization: approved,
          driver,
          subject,
        });
        for (let t = 0; t < plan.seats.length && session.active(); t++)
          await session.advance(t);
        snapshot = session.snapshot();
        if (snapshot.phase !== "complete") stopped = true;
      }
      const result = score(subject, snapshot);
      rows[mode].push(result);
      emit({ i, mode, subject, result, elapsedMs: performance.now() - start, snapshot });
    }
    const a = rows.conventional[i]!,
      b = rows.creative[i]!;
    if (!a.incomplete && !b.incomplete) {
      paired++;
      if (!a.correct && b.correct) wins++;
      if (a.correct && !b.correct) losses++;
    }
  }
  const report = {
    split,
    model: driver.model,
    paired,
    wins,
    losses,
    elapsedMs: performance.now() - started,
    conventional: summary(rows.conventional),
    creative: summary(rows.creative),
  };
  emit({ report });
  return report;
}
