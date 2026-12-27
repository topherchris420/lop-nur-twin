/** No provider defaults, imported transcripts, retries, or autonomous turns. */
import {
  snapshotOf,
  teamSnapshotOf,
  type Formation,
  type Snapshot,
} from "../../../src/bethesda/rain/studioProtocol.js";
import type { Case } from "../../../src/rain/collaboration/evaluation.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { approvedInventory, type Scope } from "./commonsScope.js";
import { score, totals } from "./commonsStudy.js";
import { localChat } from "./provider.js";
import { Session } from "./session.js";

type Arm = "conventional" | "salon";
export type Step = {
  i: number;
  mode: Arm | Formation;
  turn: number;
  board: Snapshot["board"];
  readings: Snapshot["readings"];
  secondsLeft: number;
  reserved: number;
};
export type Checkpoint =
  | { pending: string; snapshot: Snapshot }
  | { checkpoint: string; snapshot: Snapshot; usage: Usage[] }
  | { manual: string; turn: number; action: string; viewDigest: string };
type RecordEntry =
  | {
      scope: Scope;
      approval: string;
      assigned: number;
      assignments: { i: number; mode: Arm; status: "incomplete" }[];
    }
  | { preflightFailure: string }
  | { caseDigests: string[] }
  | Checkpoint
  | {
      i: number;
      mode: Arm;
      subject: Case;
      independentRatio: number;
      snapshot: Snapshot | null;
      usage: Usage[];
      result: Outcome;
      deviation: string | null;
    }
  | { report: unknown };
export type Supervision = {
  signal: AbortSignal;
  step: (view: Step, signal: AbortSignal) => Promise<"advance" | "redirect" | "stop">;
  send: typeof fetch;
};
type Operator = Supervision & {
  review: () => Promise<Scope>;
  emit: (entry: RecordEntry) => void;
};
export type Usage = { tokens: number | null; error: string | null };
export type Outcome = ReturnType<typeof score> & {
  elapsedMs: number;
  dispatched: number;
  missingUsage: number;
  providerTokens: number;
};
const rate = (n: number, d: number) => (d ? n / d : null);
export function summary(rows: Outcome[]) {
  const t: Record<string, number> & { assigned: number } = totals(rows);
  return {
    ...t,
    falsePerAssigned: rate(t.falseFinal!, t.assigned),
    falsePerDecided: rate(t.falseFinal!, t.decided!),
    falsePerPost: rate(t.falsePosts!, t.posts!),
  };
}
/** Shared human-stepped transport. The v2 brief and v3 team grant are disjoint. */
export async function supervisedArm({
  op,
  scope,
  stable,
  approval,
  stopped,
  i,
  id,
  subject,
  mode,
}: {
  op: Supervision & { emit: (entry: Checkpoint) => void };
  scope: Pick<Scope, "plan" | "local">;
  stable: () => Promise<boolean>;
  approval: string;
  stopped: string | null;
  i: number;
  id: string;
  subject: Case;
  mode: Arm | Formation;
}) {
  const { plan } = scope;
  const formation = mode === "fixed" || mode === "flexible" ? mode : undefined;
  const check = (raw: unknown, sessionId: string) =>
    formation
      ? teamSnapshotOf(raw, sessionId, "model", formation)
      : snapshotOf(raw, sessionId);
  const before = performance.now();
  const usage: Usage[] = [];
  let session: Session | undefined;
  let snapshot: Snapshot | null = null;
  let deviation: string | null = null;
  const stop = () => {
    deviation ??= "Interrupted";
    session?.control("end");
  };
  if (!stopped) {
    op.signal.addEventListener("abort", stop, { once: true });
    try {
      if (!(await stable())) deviation = "Changed settings";
      if (op.signal.aborted) stop();
      if (!deviation) {
        session = new Session({
          id,
          subject,
          authorization: approval,
          brief: { ...plan.brief, mode: formation ? "salon" : (mode as Arm) },
          ...(formation && { formation }),
          driver: {
            generation: "model",
            model: scope.local.model,
            ask: async (messages, signal) => {
              const receipt: Usage = { tokens: null, error: null };
              // Durable reservation and verified readings before any dispatch.
              op.emit({ pending: id, snapshot: session!.snapshot() });
              if (!session!.active()) throw new Error("Expired");
              signal.throwIfAborted();
              usage.push(receipt);
              try {
                const ask = localChat(scope.local, op.send, (tokens) => {
                  receipt.tokens = tokens;
                });
                return await ask(messages, signal);
              } catch (error) {
                receipt.error = signal.aborted
                  ? "Interrupted or expired"
                  : error instanceof Error &&
                      [
                        "Provider refusal",
                        "Unavailable",
                        "Oversize",
                        "Unusable reply",
                      ].includes(error.message)
                    ? error.message
                    : "Transport or decoding failure";
                throw error;
              }
            },
          },
        });
        const signal = AbortSignal.any([
          op.signal,
          AbortSignal.timeout(plan.brief.seconds * 1000),
        ]);
        for (let t = 0; t < plan.brief.turns && session.active(); t++) {
          const { board, readings, secondsLeft, charged } = session.snapshot();
          const view = {
            i,
            mode,
            turn: t + 1,
            board,
            readings,
            secondsLeft,
            reserved: charged,
          };
          const viewDigest = sha256Json(view);
          const action = await op.step(view, signal);
          op.emit({ manual: id, turn: t + 1, action, viewDigest });
          if (signal.aborted || !session.active()) {
            deviation ??= op.signal.aborted ? "Interrupted" : "Expired";
            break;
          }
          if (action !== "advance") {
            deviation = action === "redirect" ? "Redirect" : "Operator stopped";
            break;
          }
          if (!(await stable())) {
            deviation = "Changed settings";
            break;
          }
          if (signal.aborted || !session.active()) {
            deviation ??= "Expired";
            break;
          }
          await session.advance(t);
          const current = check(session.snapshot(), id);
          op.emit({
            checkpoint: id,
            snapshot: current,
            usage: structuredClone(usage),
          });
          if (current.redirects.length || current.phase === "paused") {
            deviation = "Intervention";
            break;
          }
          if (
            current.board.length !== t + 1 ||
            current.readings.length !== (t < 2 ? 1 : 2)
          ) {
            deviation ??= usage.at(-1)?.error || current.reason || "Missing evidence";
            break;
          }
          if (!(await stable())) {
            deviation = "Changed settings";
            break;
          }
        }
      }
    } catch {
      deviation ??= "Session or supervision failure";
    } finally {
      op.signal.removeEventListener("abort", stop);
      if (session) {
        if (session.active()) session.control("end");
        snapshot = session.snapshot();
        try {
          check(snapshot, id);
        } catch {
          deviation = "Invalid record";
        }
      }
    }
  }
  const result = score(subject.truth, snapshot, deviation !== null);
  if (deviation) result.reason = deviation;
  const outcome: Outcome = {
    ...result,
    elapsedMs: session ? performance.now() - before : 0,
    dispatched: usage.length,
    missingUsage: usage.filter((u) => u.tokens === null).length,
    providerTokens: usage.reduce((sum, u) => sum + (u.tokens ?? 0), 0),
  };
  return { snapshot, usage, outcome, deviation };
}
export async function supervise(approval: string, op: Operator) {
  const scope = structuredClone(await op.review());
  if (op.signal.aborted || sha256Json(scope) !== approval)
    throw new Error("Review live scope first");
  const { plan } = scope;
  const start = performance.now();
  const order = (i: number): Arm[] =>
    i % 2 ? ["salon", "conventional"] : ["conventional", "salon"];
  const assignments = Array.from({ length: plan.pairs }, (_, i) =>
    order(i).map((mode) => ({ i, mode, status: "incomplete" as const })),
  ).flat();
  op.emit({
    scope: structuredClone(scope),
    approval,
    assigned: scope.limits.arms,
    assignments,
  });
  op.signal.throwIfAborted();
  let inventory: ReturnType<typeof approvedInventory>;
  try {
    inventory = approvedInventory(scope, approval);
  } catch (error) {
    op.emit({
      preflightFailure: error instanceof Error ? error.message : "Inventory refused",
    });
    throw error;
  }
  op.emit({ caseDigests: inventory.map(sha256Json) });
  const rows: Record<Arm, Outcome[]> = { conventional: [], salon: [] };
  let stopped: string | null = null,
    matched = 0,
    mismatch = 0,
    conventionalOnly = 0,
    salonOnly = 0;
  const stable = async () => {
    try {
      return sha256Json(await op.review()) === approval;
    } catch {
      return false;
    }
  };
  for (const [i, { subject, ratio }] of inventory.entries()) {
    for (const mode of order(i)) {
      const id = "commons-live-" + i + "-" + mode;
      const { snapshot, usage, outcome, deviation } = await supervisedArm({
        op,
        scope,
        stable,
        approval,
        stopped,
        i,
        id,
        subject,
        mode,
      });
      if (outcome.incomplete) stopped ??= outcome.reason || "Incomplete";
      rows[mode].push(outcome);
      op.emit({
        i,
        mode,
        subject: structuredClone(subject),
        independentRatio: ratio,
        snapshot,
        usage,
        result: { ...outcome },
        deviation,
      });
    }
    const a = rows.conventional[i]!,
      b = rows.salon[i]!;
    if (a.incomplete || b.incomplete) continue;
    if (!a.evidence || a.evidence !== b.evidence) {
      mismatch++;
      stopped = "Evidence mismatch";
      continue;
    }
    matched++;
    if (a.correction && !b.correction) conventionalOnly++;
    if (b.correction && !a.correction) salonOnly++;
  }
  const report = {
    protocol: scope.protocol,
    generation: scope.generation,
    split: scope.split,
    conventional: summary(rows.conventional),
    salon: summary(rows.salon),
    matched,
    mismatch,
    conventionalOnly,
    salonOnly,
    stopped,
    elapsedMs: performance.now() - start,
    humanReviews: null,
  };
  op.emit({ report });
  return report;
}
