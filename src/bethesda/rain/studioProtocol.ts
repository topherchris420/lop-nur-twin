/** Data only. The browser never loads a model, a SOUL, or the experiment runner. */
import { schemaErrors, type Schema } from "../../rain/experiments/jsonSchema.js";
import { MODEL_ID, UNSAFE_TEXT } from "../../rain/protocol.js";
import { sha256, sha256Json } from "../../rain/sha256.js";
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives.js";

export const studioPath = "/api/rain/studio";
export const version = "rain-open-studio/v1";
export const modes = ["conventional", "creative"] as const;
export type Mode = (typeof modes)[number];
export type Decision = "supported" | "refuted" | "inconclusive";
export type Brief = {
  objective: string;
  mode: Mode;
  turns: number;
  seconds: number;
  tokens: number;
  experiments: number;
};
export type Post = {
  move: "note" | "question" | "disagree" | "revise";
  text: string;
  reply: number | null;
  cite: "short" | "long";
  decision: Decision;
  artifact: {
    kind: "diagram" | "sketch" | "poem" | "analogy";
    text: string;
    ratio: number | null;
  } | null;
  credit: number | null;
};
export type Turn = { turn: number; name: Perspective; post: Post };
export type Reading = {
  window: "short" | "long";
  seconds: number;
  ratio: number;
  verdict: Decision;
  runs: {
    id: string;
    hash: string;
    rms: number;
    steps: number;
    error: number;
    omega: number;
  }[];
};
export type Phase = "running" | "paused" | "ended" | "complete" | "expired" | "failed";
export type Snapshot = {
  schema: typeof version;
  id: string;
  model: string;
  brief: Brief;
  phase: Phase;
  reason: string;
  attempts: number;
  charged: number;
  reported: number;
  secondsLeft: number;
  experiments: number;
  board: Turn[];
  readings: Reading[];
  redirects: string[];
  journal: string;
  artifactHash: string | null;
  artifact: string | null;
};
export const closed = (properties: Record<string, Schema>): Schema => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
const prose = (maxLength: number) => ({
  type: "string",
  minLength: 1,
  maxLength,
  pattern: "\\S",
});
const int = (maximum: number, minimum = 0) => ({ type: "integer", minimum, maximum });
const ref = { oneOf: [{ type: "null" }, int(8, 1)] };
const decision = { enum: ["supported", "refuted", "inconclusive"] };
const cite = { enum: ["short", "long"] };
const hash = { type: "string", pattern: "^[0-9a-f]{64}$" };
const number = { type: "number", minimum: 0, maximum: 1e9 };
const list = (items: Schema, maxItems: number) => ({ type: "array", items, maxItems });
export const briefSchema = closed({
  objective: prose(400),
  mode: { enum: modes },
  turns: { enum: [4, 8] },
  seconds: int(300, 30),
  tokens: int(131072, 8192),
  experiments: { enum: [2, 4] },
});
export const postSchema = closed({
  move: { enum: ["note", "question", "disagree", "revise"] },
  text: prose(800),
  reply: ref,
  cite,
  decision,
  artifact: {
    oneOf: [
      { type: "null" },
      closed({
        kind: { enum: ["diagram", "sketch", "poem", "analogy"] },
        text: prose(600),
        ratio: { oneOf: [{ type: "null" }, number] },
      }),
    ],
  },
  credit: ref,
});
const reading = closed({
  window: cite,
  seconds: number,
  ratio: number,
  verdict: decision,
  runs: {
    ...list(
      closed({
        id: prose(96),
        hash,
        rms: number,
        steps: int(500000),
        error: number,
        omega: number,
      }),
      2,
    ),
    minItems: 2,
  },
});
export const snapshotSchema = closed({
  schema: { const: version },
  id: prose(64),
  model: { type: "string", pattern: MODEL_ID.source },
  brief: briefSchema,
  phase: { enum: ["running", "paused", "ended", "complete", "expired", "failed"] },
  reason: { type: "string", maxLength: 200 },
  attempts: int(8),
  charged: int(131072),
  reported: int(131072),
  secondsLeft: int(300),
  experiments: int(4),
  board: list(
    closed({ turn: int(8, 1), name: { enum: PERSPECTIVES }, post: postSchema }),
    8,
  ),
  readings: list(reading, 2),
  redirects: list(prose(280), 8),
  journal: prose(96000),
  artifact: { oneOf: [{ type: "null" }, prose(192000)] },
  artifactHash: { oneOf: [{ type: "null" }, hash] },
});
export function checked<T>(raw: unknown, schema: Schema): T {
  if (schemaErrors(raw, schema).length) throw new Error("Invalid studio record");
  // JSON escapes control characters. Check every decoded string too.
  const safe = (x: unknown): boolean =>
    typeof x === "string"
      ? !UNSAFE_TEXT.test(x)
      : !x || typeof x !== "object" || Object.values(x).every(safe);
  if (!safe(raw)) throw new Error("Unsafe studio text");
  return raw as T;
}
export function verifyChain(events: unknown, head: string) {
  if (!Array.isArray(events) || !events.length || events.length > 80) return false;
  let previous: string | null = null;
  for (const [index, event] of events.entries()) {
    if (!event || typeof event !== "object") return false;
    const { sha256, ...body } = event;
    if (
      body.schema !== "agent-event/v1" ||
      body.system !== "rain-lab" ||
      body.seq !== index + 1 ||
      body.prev !== previous ||
      sha256Json(body) !== sha256
    )
      return false;
    previous = sha256;
  }
  return previous === head;
}
export function snapshotOf(raw: unknown, id: string): Snapshot {
  const s = checked<Snapshot>(raw, snapshotSchema);
  const journal = JSON.parse(s.journal);
  if (
    s.id !== id ||
    (s.artifact === null ? null : sha256(s.artifact)) !== s.artifactHash ||
    (s.phase === "complete" && (s.board.length !== s.brief.turns || !s.artifact)) ||
    s.reported > s.charged ||
    s.secondsLeft > s.brief.seconds ||
    s.board.some(
      (t, i) =>
        t.turn !== i + 1 ||
        t.name !== ["James", "Luca", "Jasmine", "Elena"][i % 4] ||
        !s.readings.some((r) => r.window === t.post.cite) ||
        (t.post.reply !== null && t.post.reply >= t.turn) ||
        (t.post.credit !== null &&
          (t.post.credit >= t.turn || !s.board[t.post.credit - 1]?.post.artifact)),
    ) ||
    !Array.isArray(journal) ||
    !verifyChain(journal, journal.at(-1)?.sha256) ||
    s.charged > s.brief.tokens ||
    s.attempts > s.brief.turns ||
    s.experiments > s.brief.experiments ||
    journal.some((e) => e.task_id !== id) ||
    sha256Json(journal[0]?.data.brief) !== sha256Json(s.brief) ||
    journal[0]?.data.model !== s.model ||
    journal[0]?.data.generation !== "model" ||
    journal
      .filter((e) => e.generation === "model")
      .some((e, i) => e.actor !== "rain-" + s.board[i]?.name.toLowerCase()) ||
    (journal.at(-1)?.kind === "episode.closed"
      ? journal.at(-1).data.phase !== s.phase ||
        journal.at(-1).data.artifactHash !== s.artifactHash
      : !["running", "paused"].includes(s.phase)) ||
    sha256Json(
      journal.filter((e) => e.generation === "model").map((e) => e.data.entry),
    ) !== sha256Json(s.board) ||
    sha256Json(
      journal.filter((e) => e.kind === "run.recorded").map((e) => e.data.reading),
    ) !== sha256Json(s.readings) ||
    sha256Json(journal.filter((e) => e.data.redirect).map((e) => e.data.redirect)) !==
      sha256Json(s.redirects)
  )
    throw new Error("Studio journal mismatch");
  return s;
}
