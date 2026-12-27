/** Data only. The browser never loads a model, a SOUL, or the experiment runner. */
import { schemaErrors, type Schema } from "../../rain/experiments/jsonSchema.js";
import { MODEL_ID, UNSAFE_TEXT } from "../../rain/protocol.js";
import { sha256, sha256Json } from "../../rain/sha256.js";
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives.js";

export const studioPath = "/api/rain/studio";
export const version = "rain-open-studio/v1";
// The original paired study iterates modes. Never silently add a third arm.
export const modes = ["conventional", "creative"] as const;
export type Mode = (typeof modes)[number];
export type SessionMode = Mode | "salon";
export type Decision = "supported" | "refuted" | "inconclusive";
export type Brief = {
  objective: string;
  mode: SessionMode;
  turns: number;
  seconds: number;
  tokens: number;
  experiments: number;
};
export type Salon = {
  question: string | null;
  invite: Perspective | null;
  response: { turn: number; choice: "accept" | "decline" } | null;
  experiment: { test: string; falsifier: string } | null;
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
  salon?: Salon;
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
  mode: { enum: [...modes, "salon"] },
  turns: { enum: [4, 8] },
  seconds: int(300, 30),
  tokens: int(131072, 8192),
  experiments: { enum: [2, 4] },
});
const postFields = {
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
};
export const postSchema = closed(postFields);
const nullable = (schema: Schema) => ({ oneOf: [{ type: "null" }, schema] });
export const salonPostSchema = closed({
  ...postFields,
  salon: closed({
    question: nullable(prose(200)),
    invite: nullable({ enum: PERSPECTIVES }),
    response: nullable(
      closed({ turn: int(8, 1), choice: { enum: ["accept", "decline"] } }),
    ),
    experiment: nullable(closed({ test: prose(200), falsifier: prose(200) })),
  }),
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
    closed({
      turn: int(8, 1),
      name: { enum: PERSPECTIVES },
      post: { oneOf: [postSchema, salonPostSchema] },
    }),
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

const rotation: readonly Perspective[] = ["James", "Luca", "Jasmine", "Elena"];

// Only the separate paired study can change the second round. Even there an
// offer buys no extra turn, and a verification seat cannot join the pair.
export type Formation = "fixed" | "flexible";
export function focalPartner(board: Turn[]) {
  const invite = board[0]?.post.salon?.invite;
  if (invite !== "Luca" && invite !== "Jasmine") return null;
  const recipient = board[rotation.indexOf(invite)];
  const response = recipient?.post.salon?.response;
  return recipient?.name === invite &&
    response?.turn === 1 &&
    response.choice === "accept"
    ? invite
    : null;
}
export function roundOrder(board: Turn[], formation?: Formation): readonly Perspective[] {
  const lead = formation === "flexible" && board.length >= 4 && focalPartner(board);
  return lead
    ? [lead, "James", lead === "Jasmine" ? "Luca" : "Jasmine", "Elena"]
    : rotation;
}

export function salonAgenda(
  board: Turn[],
  name: Perspective,
  remaining: number,
  formation?: Formation,
) {
  const answered = new Set(board.map((t) => t.post.salon?.response?.turn));
  const order = roundOrder(board, formation);
  const peers = Array.from(
    { length: remaining },
    (_, i) => order[(board.length + 1 + i) % order.length]!,
  );
  return {
    canInvite: [...new Set(peers.filter((peer) => peer !== name))],
    invitationsToYou: board
      .filter((t) => t.post.salon?.invite === name && !answered.has(t.turn))
      .map((t) => t.turn),
    collaborations: board.flatMap(({ post, turn }) => {
      const r = post.salon?.response;
      return r?.choice === "accept" ? [{ invitation: r.turn, acceptance: turn }] : [];
    }),
    questions: board.filter((t) => t.post.salon?.question).map((t) => t.turn),
    proposals: board.filter((t) => t.post.salon?.experiment).map((t) => t.turn),
  };
}

/** Both the host and the viewer validate edges against earlier turns only. */
export function validPostLinks(
  post: Post,
  name: Perspective,
  board: Turn[],
  readings: Reading[],
  mode: SessionMode,
  remaining: number,
  formation?: Formation,
) {
  const reading = readings.find((r) => r.window === post.cite);
  const parent = post.reply && board.find((t) => t.turn === post.reply);
  if (
    !reading ||
    (post.reply !== null && !parent) ||
    (post.credit !== null &&
      !board.some((t) => t.turn === post.credit && t.post.artifact)) ||
    (mode === "conventional" && (post.artifact || post.credit)) ||
    (post.move === "disagree" && (!parent || parent.name === name)) ||
    (post.move === "revise" && !parent)
  )
    return false;
  if (mode !== "salon") return !post.salon;
  const s = post.salon;
  if (!s || (!board.length && !s.question) || remaining < 0) return false;
  const agenda = salonAgenda(board, name, remaining, formation);
  return (
    (!s.invite || agenda.canInvite.includes(s.invite)) &&
    (!s.response || agenda.invitationsToYou.includes(s.response.turn)) &&
    (post.artifact?.ratio == null ||
      (post.artifact.kind === "diagram" &&
        Math.abs(post.artifact.ratio - reading.ratio) <= 1e-5))
  );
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
  return validateSnapshot(raw, id, "model");
}

// A study snapshot is never a response accepted by the Studio client.
export function teamSnapshotOf(
  raw: unknown,
  id: string,
  generation: "model" | "scripted",
  formation: Formation,
): Snapshot {
  if (formation !== "fixed" && formation !== "flexible") throw new Error("Unknown arm");
  return validateSnapshot(raw, id, generation, formation);
}
function validateSnapshot(
  raw: unknown,
  id: string,
  generation: "model" | "scripted",
  formation?: Formation,
): Snapshot {
  const s = checked<Snapshot>(raw, snapshotSchema);
  const journal = JSON.parse(s.journal);
  if (
    s.id !== id ||
    (s.artifact === null ? null : sha256(s.artifact)) !== s.artifactHash ||
    (s.phase === "complete" &&
      (s.board.length !== s.brief.turns || (generation === "model" && !s.artifact))) ||
    (generation === "scripted" &&
      (s.model !== "scripted-control" ||
        s.charged !== 0 ||
        s.reported !== 0 ||
        s.artifact !== null)) ||
    (formation && (s.brief.mode !== "salon" || s.brief.turns !== 8)) ||
    s.reported > s.charged ||
    s.secondsLeft > s.brief.seconds ||
    s.board.length > s.attempts ||
    s.readings.length * 2 > s.experiments ||
    s.readings.some((r, i) => r.window !== (i ? "long" : "short")) ||
    s.board.some(
      (t, i) =>
        t.turn !== i + 1 ||
        t.name !== roundOrder(s.board.slice(0, i), formation)[i % rotation.length] ||
        (i < 2 && t.post.cite === "long") ||
        !validPostLinks(
          t.post,
          t.name,
          s.board.slice(0, i),
          s.readings,
          s.brief.mode,
          s.brief.turns - t.turn,
          formation,
        ),
    ) ||
    !Array.isArray(journal) ||
    !verifyChain(journal, journal.at(-1)?.sha256) ||
    s.charged > s.brief.tokens ||
    s.attempts > s.brief.turns ||
    s.experiments > s.brief.experiments ||
    journal.some((e) => e.task_id !== id) ||
    sha256Json(journal[0]?.data.brief) !== sha256Json(s.brief) ||
    journal[0]?.data.model !== s.model ||
    journal[0]?.data.generation !== generation ||
    journal[0]?.data.formation !== formation ||
    journal
      .filter((e) => e.generation === generation && e.kind !== "episode.opened")
      .some((e, i) => {
        const turn = s.board[i];
        const reading = s.readings.find((r) => r.window === turn?.post.cite);
        return (
          !turn ||
          !reading ||
          e.actor !== "rain-" + turn.name.toLowerCase() ||
          !Array.isArray(e.data.reading) ||
          sha256Json(e.data.reading) !== sha256Json(reading.runs.map((r) => r.hash))
        );
      }) ||
    (journal.at(-1)?.kind === "episode.closed"
      ? journal.at(-1).data.phase !== s.phase ||
        journal.at(-1).data.reason !== s.reason ||
        journal.at(-1).data.charged !== s.charged ||
        journal.at(-1).data.reported !== s.reported ||
        journal.at(-1).data.attempts !== s.attempts ||
        journal.at(-1).data.experiments !== s.experiments ||
        journal.at(-1).data.artifactHash !== s.artifactHash
      : !["running", "paused"].includes(s.phase)) ||
    sha256Json(
      journal
        .filter((e) => e.generation === generation && e.kind !== "episode.opened")
        .map((e) => e.data.entry),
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
