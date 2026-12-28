/** Matched trial bridge. The model sees no assignment IDs, answers or other runs. */
import {
  assignments,
  evaluatePairs,
  type Assignment,
  type Outcome,
} from "./comparison.js";
import { type Adapter, type Brief, type Post, requireValue, review } from "./protocol.js";
import { CuriositySession, type Notebook } from "./session.js";
import { sha256Json } from "../sha256.js";

export type Limits = Pick<Brief, "turns" | "tokens" | "costMicros" | "seconds">;
export function trialBrief(a: Assignment, limits: Limits, repeat = false): Brief {
  return {
    ...limits,
    objective: a.objective,
    arm: a.arm,
    reading: null,
    direction: "objective only",
    id: sha256Json([a.id, repeat ? "repeat" : "primary"]),
  };
}
/** Read directly from a finished host session. A failure or intervention stays
 * in the assigned denominator. Only the final seat's forced choice counts. */
export function trialOutcome(
  a: Assignment,
  limits: Limits,
  session: CuriositySession,
  repeat = false,
): Outcome {
  const n = session.snapshot(),
    b = trialBrief(a, limits, repeat);
  requireValue(
    sha256Json(n.scope.brief) === sha256Json(b) &&
      n.scope.backend.kind !== "manual" &&
      n.phase !== "running" &&
      n.phase !== "paused",
    "Mismatched or unfinished assignment",
  );
  const last = n.board.at(-1)?.post;
  const complete = n.phase === "complete" && n.directions.length === 0;
  return {
    id: a.id,
    status: complete ? "complete" : n.phase === "failed" ? "failed" : "stopped",
    answer: complete && last?.move === "answer" ? last.answer! : null,
    explanation: complete ? (last?.text ?? "") : "",
    elapsedMs: n.usage.elapsedMs,
    tokens: n.usage.missingReceipts ? null : n.usage.reportedTokens,
    costMicros: n.usage.missingReceipts ? null : n.usage.reportedMicros,
  };
}

export const fixtureBackend = {
  kind: "scripted",
  provider: "fixture",
  model: "rule-v1",
  inputPerMillion: 0,
  outputPerMillion: 0,
} as const;
function fixture(posts: Post[]): Adapter {
  return {
    backend: fixtureBackend,
    open: () => ({
      async generate(request) {
        const context = JSON.parse(request.context) as { turn: number };
        return {
          json: JSON.stringify(posts[context.turn - 1]),
          inputTokens: 0,
          outputTokens: 0,
        };
      },
    }),
  };
}
export const exercise: Brief = {
  id: "paired-sensor-exercise",
  arm: "flexible",
  direction: "objective only",
  reading: null,
  objective:
    "Synthetic sensors A and B peak two samples apart. Both share a clock. Does the lag establish that A drives B?",
  turns: 8,
  seconds: 300,
  tokens: 0,
  costMicros: 0,
};
/** An explicitly scripted demonstration of notebook mechanics, never a creative example or live fallback. */
export function exerciseAdapter(): Adapter {
  return fixture([
    {
      move: "question",
      text: "Could a common input reach the sensors by paths of different lengths?",
    },
    {
      move: "proposal",
      reply: 1,
      text: "Compare the peak lag after aligning both records to their shared clock.",
    },
    {
      move: "invite",
      reply: 2,
      invite: "Elena",
      text: "Can the clock distinguish the two causal stories?",
    },
    { move: "accept", reply: 3, text: "I will check what the timing alone identifies." },
    {
      move: "proposal",
      reply: 1,
      text: "A single pulse with a two-sample delay on one path would give the same observed gap.",
    },
    {
      move: "challenge",
      reply: 5,
      text: "That path is a possible explanation. We have no measurement of its length.",
    },
    {
      move: "note",
      reply: 5,
      text: "A second path can be longer even when the clocks agree.",
    },
    {
      move: "question",
      reply: 6,
      text: "What independent intervention could separate propagation from a common source?",
    },
  ]);
}
const limits: Limits = { turns: 4, seconds: 60, tokens: 0, costMicros: 0 };
/** Negative control for the scorer. Identical, deliberately uninformative
 * policy in both arms. No reader scores or model tokens are fabricated. */
export async function calibrate(seed: number) {
  const plan = assignments(seed);
  const journals: Notebook[] = [];
  async function run(repeat: boolean) {
    const rows: Outcome[] = [];
    for (const a of plan) {
      const b = trialBrief(a, limits, repeat);
      const adapter = fixture([
        { move: "question", text: "Does the recorder retain an incorrect answer?" },
        { move: "proposal", text: "Use one constant choice for every case." },
        { move: "challenge", reply: 2, text: "This rule ignores all measurements." },
        {
          move: "answer",
          answer: "tie",
          text: "Fixed tie control. No scientific reasoning.",
        },
      ]);
      const session = new CuriositySession(
        b,
        {
          digest: review(b, adapter.backend).digest,
          confirmed: true,
          allowHosted: false,
          operator: "fixture",
        },
        adapter,
      );
      for (let i = 0; i < b.turns && session.snapshot().phase === "running"; i++)
        await session.advance();
      rows.push(trialOutcome(a, limits, session, repeat));
      journals.push(session.snapshot());
    }
    return rows;
  }
  const primary = await run(false),
    repeats = await run(true);
  return {
    generation: "scripted" as const,
    seed,
    report: evaluatePairs(seed, primary, { repeats }),
    journals,
  };
}
