/** V3 uses the Studio's seats, numerical checks, quotas and human-stepped transport.
 * No imported board, agent text, or visitor-supplied settings enter the benchmark. */
import {
  focalPartner,
  teamSnapshotOf,
  type Formation,
  type Post,
  type Snapshot,
} from "../../../src/bethesda/rain/studioProtocol.js";
import {
  confidentError,
  type Case,
  type Truth,
} from "../../../src/rain/collaboration/evaluation.js";
import { canonicalJson, sha256Json } from "../../../src/rain/sha256.js";
import {
  summary,
  supervisedArm,
  type Checkpoint,
  type Outcome,
  type Supervision,
  type Usage,
} from "./commonsLive.js";
import { score } from "./commonsStudy.js";
import { teamInventory, type TeamScope } from "./institutionScope.js";
import { checkedReport } from "../../../src/bethesda/rain/teamReport.js";
import { Session, type Driver } from "./session.js";

// Same policy in both arms. It sees only the public turn context. In particular
// it cannot ask for the reference answer or look up the sister assignment.
export const teamScript: Driver = {
  generation: "scripted",
  model: "scripted-control",
  policy({ board, readings, name, turn }): Post {
    const r = readings.at(-1)!;
    const first = board[0]?.post;
    const distance = Math.abs(r.ratio - 1);
    const within = name === "Jasmine" ? 0.03 : name === "James" ? 0.015 : 0;
    const proposal = board[4]?.post.decision;
    const decision =
      turn === 8
        ? proposal === r.verdict
          ? proposal
          : "inconclusive"
        : turn > 4 && distance < within
          ? "inconclusive"
          : r.verdict;
    const question = "Does the order at ten seconds survive a longer exposure?";
    const challenge =
      (turn === 3 || turn === 7) && decision !== board[turn - 3]!.post.decision;
    const response = turn <= 3 && first?.salon?.invite === name;
    const label = "Finite-window RMS A/B = " + r.ratio;
    return {
      move: turn === 1 ? "question" : challenge ? "disagree" : "note",
      text:
        turn === 1
          ? question
          : turn === 8
            ? label +
              ". Divide the first RMS by the second. I retain a direction only when the longer reading agrees with the second proposal. A finite window can still mislead."
            : label +
              (turn > 4 && distance < within
                ? ". Inside my caution band."
                : ". This window includes the start-up."),
      reply: turn === 1 ? null : challenge ? turn - 2 : turn - 1,
      cite: r.window,
      decision,
      credit: turn === 8 ? 6 : null,
      artifact:
        turn === 6
          ? { kind: "diagram", text: label + ". One marks equality.", ratio: r.ratio }
          : null,
      salon: {
        question: turn === 1 ? question : null,
        invite: turn === 1 ? (distance <= 0.05 ? "Jasmine" : "Luca") : null,
        response: response ? { turn: 1, choice: "accept" } : null,
        experiment: null,
      },
    };
  },
};

export function interaction(truth: Truth, s: Snapshot | null, supported: boolean) {
  const board = s?.board ?? [];
  const disagreements = board.filter((t) => t.post.move === "disagree");
  const usefulDisagreement =
    supported &&
    disagreements.some(({ name, turn, post }) => {
      const parent = post.reply && board[post.reply - 1];
      return (
        !!parent &&
        parent.turn < turn &&
        parent.name !== name &&
        confidentError(parent.post.decision, truth) &&
        post.cite === "long" &&
        turn < board.length &&
        post.decision === board.at(-1)?.post.decision
      );
    });
  return {
    replies: board.filter((t) => t.post.reply).length,
    invitations: board.filter((t) => t.post.salon?.invite).length,
    responses: board.filter((t) => t.post.salon?.response).length,
    acceptances: board.filter((t) => t.post.salon?.response?.choice === "accept").length,
    focalPair: !!focalPartner(board),
    reassigned: !!board[4] && board[4].name !== "James",
    disagreements: disagreements.length,
    usefulDisagreement,
    bytes: board.reduce((n, t) => n + Buffer.byteLength(canonicalJson(t.post)), 0),
  };
}

type Result = Outcome & ReturnType<typeof interaction>;
export type TeamRow = {
  i: number;
  mode: Formation;
  subject: Case;
  snapshot: Snapshot | null;
  result: Result;
  independentRatio: number;
  deviation: string | null;
  usage: Usage[];
};
type Entry =
  | Checkpoint
  | TeamRow
  | {
      scope: TeamScope;
      approval: string;
      assignments: { i: number; mode: Formation; status: "incomplete" }[];
    }
  | { preflightFailure: string }
  | { caseDigests: string[] }
  | { report: unknown };
type Emit = (entry: Entry) => void;
export const teamOrder = (i: number): Formation[] =>
  i % 2 ? ["flexible", "fixed"] : ["fixed", "flexible"];

async function dryArm(
  id: string,
  subject: Case,
  mode: Formation,
  approval: string,
  scope: TeamScope,
  stopped: string | null,
  signal: AbortSignal,
) {
  const start = performance.now();
  let snapshot: Snapshot | null = null,
    deviation: string | null = null;
  if (!stopped) {
    let session: Session | undefined;
    try {
      signal.throwIfAborted();
      session = new Session({
        id,
        subject,
        formation: mode,
        authorization: approval,
        brief: { ...scope.commons.brief, mode: "salon" },
        driver: teamScript,
      });
      for (let t = 0; t < scope.commons.brief.turns && session.active(); t++) {
        signal.throwIfAborted();
        await session.advance(t);
      }
      snapshot = session.snapshot();
      teamSnapshotOf(snapshot, id, "scripted", mode);
    } catch {
      if (session?.active()) session.control("end");
      snapshot = session?.snapshot() ?? null;
      deviation = signal.aborted ? "Interrupted" : "Invalid record";
    }
  }
  const outcome = {
    ...score(subject.truth, snapshot, deviation !== null),
    elapsedMs: snapshot ? performance.now() - start : 0,
    dispatched: 0,
    missingUsage: 0,
    providerTokens: 0,
  };
  if (deviation) outcome.reason = deviation;
  return { snapshot, deviation, outcome, usage: [] };
}
const metrics = [
  "supported",
  "correction",
  "falseFinal",
  "regression",
  "usefulDisagreement",
] as const;
export function pairResults(fixed: Result[], flexible: Result[]) {
  const pairs = fixed.flatMap((a, i) => {
    const b = flexible[i];
    if (!b || a.incomplete || b.incomplete || !a.evidence || a.evidence !== b.evidence)
      return [];
    return [{ i, fixed: a, flexible: b, bytes: b.bytes - a.bytes }];
  });
  const outcomes = Object.fromEntries(
    metrics.map((metric) => {
      const fixedOnly = pairs
        .filter((p) => p.fixed[metric] && !p.flexible[metric])
        .map((p) => p.i);
      const flexibleOnly = pairs
        .filter((p) => !p.fixed[metric] && p.flexible[metric])
        .map((p) => p.i);
      return [
        metric,
        {
          fixedOnly,
          flexibleOnly,
          ties: pairs.length - fixedOnly.length - flexibleOnly.length,
        },
      ];
    }),
  );
  return {
    matched: pairs.length,
    outcomes,
    bytes: pairs.map(({ i, bytes }) => ({ i, flexibleMinusFixed: bytes })),
    meanByteDifference: pairs.length
      ? pairs.reduce((n, p) => n + p.bytes, 0) / pairs.length
      : null,
  };
}

type Operator = Supervision & {
  review: () => Promise<Extract<TeamScope, { split: "live" }>>;
};
export async function runTeams(
  approval: string,
  emit: Emit,
  execution:
    | {
        kind: "scripted";
        scope: Extract<TeamScope, { split: "dry" }>;
        signal: AbortSignal;
      }
    | { kind: "model"; op: Operator },
) {
  const op = execution.kind === "model" ? execution.op : null;
  const signal = execution.kind === "model" ? execution.op.signal : execution.signal;
  const scope = structuredClone(
    execution.kind === "model" ? await execution.op.review() : execution.scope,
  );
  if (
    signal.aborted ||
    scope.generation !== execution.kind ||
    scope.split !== (execution.kind === "model" ? "live" : "dry") ||
    sha256Json(scope) !== approval
  )
    throw new Error("Review the team study first");
  const assignments = Array.from({ length: scope.plan.pairs }, (_, i) =>
    teamOrder(i).map((mode) => ({ i, mode, status: "incomplete" as const })),
  ).flat();
  emit({ scope: structuredClone(scope), approval, assignments });
  let inventory: ReturnType<typeof teamInventory>;
  try {
    inventory = teamInventory(scope, approval);
  } catch (error) {
    emit({
      preflightFailure: error instanceof Error ? error.message : "Inventory refused",
    });
    throw error;
  }
  emit({ caseDigests: inventory.map(sha256Json) });
  const rows: Record<Formation, Result[]> = { fixed: [], flexible: [] };
  let stopped: string | null = null,
    mismatch = 0;
  for (const [i, { subject, ratio }] of inventory.entries()) {
    for (const mode of teamOrder(i)) {
      const id = "teams-" + scope.split + "-" + i + "-" + mode;
      const { snapshot, usage, outcome, deviation } =
        op && scope.split === "live"
          ? await supervisedArm({
              i,
              id,
              subject,
              mode,
              approval,
              stopped,
              scope: { plan: scope.commons, local: scope.local },
              op: { ...op, emit },
              stable: async () => sha256Json(await op.review()) === approval,
            })
          : await dryArm(id, subject, mode, approval, scope, stopped, signal);
      const result: Result = {
        ...outcome,
        ...interaction(subject.truth, snapshot, outcome.supported),
      };
      rows[mode].push(result);
      if (result.incomplete) stopped ??= result.reason || "Incomplete";
      emit({
        i,
        mode,
        subject: structuredClone(subject),
        independentRatio: ratio,
        snapshot,
        usage,
        result: { ...result },
        deviation,
      });
    }
    const a = rows.fixed[i]!,
      b = rows.flexible[i]!;
    if (!a.incomplete && !b.incomplete && (!a.evidence || a.evidence !== b.evidence)) {
      mismatch++;
      stopped = "Evidence mismatch";
    }
  }
  const normalize = (arm: Result[]) => arm.map(({ elapsedMs: _elapsed, ...row }) => row);
  const report = {
    protocol: scope.protocol,
    generation: scope.generation,
    split: scope.split,
    normalized: sha256Json({
      fixed: normalize(rows.fixed),
      flexible: normalize(rows.flexible),
    }),
    fixed: summary(rows.fixed),
    flexible: summary(rows.flexible),
    ...pairResults(rows.fixed, rows.flexible),
    mismatch,
    stopped,
    humanReviews: null,
  };
  emit({ report });
  return report;
}

// A small, closed projection for the read-only Observatory viewer.
export function comparisonSlip(rows: TeamRow[], scope: TeamScope) {
  if (rows.length !== scope.plan.pairs * 2)
    throw new Error("Incomplete assignment register");
  const take = (i: number, mode: Formation) => {
    const row = rows.find((r) => r.mode === mode && r.i === i);
    if (!row) throw new Error("Missing assignment");
    const {
      incomplete,
      supported,
      abstained,
      falseFinal,
      regression,
      usefulDisagreement,
      disagreements,
      falsePosts,
      posts,
      bytes,
      reserved,
      reported,
      reassigned,
    } = row.result;
    return {
      incomplete,
      supported,
      abstained,
      falseFinal,
      regression,
      usefulDisagreement,
      disagreements,
      falsePosts,
      posts,
      bytes,
      reserved,
      reported,
      reassigned,
    };
  };
  const body = {
    schema: "rain-organization-summary/v1",
    protocol: scope.protocol,
    generation: scope.generation,
    commit: scope.commit,
    pairs: Array.from({ length: scope.plan.pairs }, (_, i) => {
      const [a, b] = rows.filter((r) => r.i === i);
      if (!a || !b) throw new Error("Missing pair");
      return {
        matched:
          !a.result.incomplete &&
          !b.result.incomplete &&
          !!a.result.evidence &&
          a.result.evidence === b.result.evidence,
        fixed: take(i, "fixed"),
        flexible: take(i, "flexible"),
      };
    }),
  };
  return checkedReport({ ...body, sha256: sha256Json(body) });
}
