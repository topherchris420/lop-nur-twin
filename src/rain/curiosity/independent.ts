/**
 * Four first readings. The operator distributes one packet per participant,
 * in separate contexts. No participant receives the board or a peer's answer.
 * The envelopes are plain text and the custodian can read them. Neither a
 * digest nor an attribution authenticates an author or proves independence.
 */
import {
  PERSPECTIVES,
  TEAM,
  isPerspective,
  type Perspective,
} from "../meeting/perspectives.js";
import { MODEL_ID } from "../protocol.js";
import { canonicalJson, sha256Json } from "../sha256.js";
import { fields, prose, readingFor, requireValue } from "./protocol.js";

export type IndependentBrief = {
  /** Supply a fresh ID even when repeating the same question. */
  id: string;
  question: string;
  reading: string | null;
  /** Human-selected context. The journal checks the source proposal and its standing. */
  memory: { digest: string; text: string } | null;
  allowModel: boolean;
};

export type IndependentAnswer = {
  conclusion: string;
  falsifier: string;
  attribution: "human" | "model-assisted";
  model: string | null;
};

function readBrief(value: unknown): IndependentBrief {
  fields(value, ["id", "question", "reading", "memory", "allowModel"]);
  const { id, question, reading, memory, allowModel } = value;
  requireValue(
    typeof id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(id),
    "Invalid round ID",
  );
  prose(question, 800);
  if (reading !== null) prose(reading, 100);
  requireValue(typeof allowModel === "boolean");
  let prior = null;
  if (memory !== null) {
    fields(memory, ["digest", "text"]);
    const { digest, text } = memory;
    requireValue(
      typeof digest === "string" && /^[0-9a-f]{64}$/.test(digest),
      "Invalid memory reference",
    );
    prose(text, 1200);
    prior = { digest, text };
  }
  return { id, question, reading, memory: prior, allowModel };
}

export function reviewIndependent(brief: IndependentBrief) {
  return buildReview(readBrief(brief));
}
function buildReview(input: IndependentBrief) {
  const scope = {
    schema: "rain-independent/v1",
    brief: input,
    reading: structuredClone(readingFor(input.reading)),
    seats: TEAM.map(({ name, role, focus }) => ({ name, role, focus })),
    authorizes_execution: false,
  } as const;
  return { scope, digest: sha256Json(scope) };
}
type Review = ReturnType<typeof reviewIndependent>;

function packetFor(review: Review, seat: Perspective) {
  const role = review.scope.seats.find((s) => s.name === seat);
  requireValue(role, "Unknown perspective");
  const body = {
    schema: "rain-independent-seat/v1",
    round: review.digest,
    brief: review.scope.brief,
    reading: review.scope.reading,
    seat,
    role: role.role,
    focus: role.focus,
    authorizes_execution: false,
  } as const;
  return { ...body, digest: sha256Json(body) };
}
export type SeatPacket = ReturnType<typeof packetFor>;

// Count JSON member names before and after parsing. A duplicate (including
// an escaped spelling of a key) would otherwise silently erase a value.
export function parseIndependentJson(json: string): unknown {
  const maxBytes = 65536;
  requireValue(
    typeof json === "string" &&
      json.length <= maxBytes &&
      new TextEncoder().encode(json).length <= maxBytes,
    "Packet exceeds 64 KiB",
  );
  let keys = 0;
  const value: unknown = JSON.parse(json, (_key, item: unknown) => {
    if (item && typeof item === "object" && !Array.isArray(item))
      keys += Object.keys(item).length;
    return item;
  });
  for (const [token] of json.matchAll(/"(?:[^"\\]|\\.)*"\s*:?/g)) {
    if (token.endsWith(":")) keys--;
  }
  requireValue(keys === 0, "Duplicate packet field");
  return value;
}

function check<T extends { digest: string }>(
  input: unknown,
  expected: T,
  known?: string,
) {
  requireValue(
    (known === undefined || expected.digest === known) &&
      canonicalJson(input) === canonicalJson(expected),
    "Stale or altered packet. Check the round, seat and receipt.",
  );
  return expected;
}

function checkedPacket(packet: unknown, expectedDigest?: string) {
  fields(packet, [
    "schema",
    "round",
    "brief",
    "reading",
    "seat",
    "role",
    "focus",
    "authorizes_execution",
    "digest",
  ]);
  requireValue(isPerspective(packet.seat));
  const review = buildReview(readBrief(packet.brief));
  return check(packet, packetFor(review, packet.seat), expectedDigest);
}

/** Pin a digest received separately to detect even a fully replaced envelope. */
export function readSeatPacket(json: string, expectedDigest?: string): SeatPacket {
  return checkedPacket(parseIndependentJson(json), expectedDigest);
}

/** Participant-local copy only. This object never enters the operator's round. */
export function privateNotebook(packet: SeatPacket, note: string) {
  const { round, seat } = checkedPacket(packet);
  if (note !== "") prose(note, 1200);
  return { round, seat, note };
}

function response(packet: SeatPacket, input: unknown) {
  fields(input, ["conclusion", "falsifier", "attribution", "model"]);
  const { conclusion, falsifier, attribution, model } = input;
  prose(conclusion, 1200);
  prose(falsifier, 800);
  requireValue(
    (attribution === "human" && model === null) ||
      (attribution === "model-assisted" &&
        packet.brief.allowModel &&
        typeof model === "string" &&
        MODEL_ID.test(model)),
    "Use the reviewed authorship mode and identify model assistance",
  );
  const body = {
    schema: "rain-independent-reply/v1",
    round: packet.round,
    seat: packet.seat,
    packetDigest: packet.digest,
    conclusion,
    falsifier,
    attribution,
    model,
    authorizes_execution: false,
  } as const;
  return { ...body, digest: sha256Json(body) };
}
export type IndependentReply = ReturnType<typeof response>;

/** A manually transferred statement of authorship. There is no model connection. */
export function sealSeat(packet: SeatPacket, answer: IndependentAnswer): string {
  return JSON.stringify(response(checkedPacket(packet), answer));
}

/** The operator supplies the model identifier. Only prose comes from the response. */
export function sealModelReply(packet: SeatPacket, json: string, model: string) {
  const text = parseIndependentJson(json);
  fields(text, ["conclusion", "falsifier"]);
  return response(checkedPacket(packet), {
    conclusion: text.conclusion,
    falsifier: text.falsifier,
    attribution: "model-assisted",
    model,
  });
}
function verifyReply(review: Review, value: unknown, expectedDigest?: string) {
  fields(value, [
    "schema",
    "round",
    "seat",
    "packetDigest",
    "conclusion",
    "falsifier",
    "attribution",
    "model",
    "authorizes_execution",
    "digest",
  ]);
  const { seat, conclusion, falsifier, attribution, model } = value;
  requireValue(isPerspective(seat), "Unknown perspective");
  const expected = response(packetFor(review, seat), {
    conclusion,
    falsifier,
    attribution,
    model,
  });
  return check(value, expected, expectedDigest);
}

function complete(review: Review, replies: IndependentReply[]) {
  requireValue(
    replies.length === PERSPECTIVES.length &&
      PERSPECTIVES.every((s, i) => replies[i]?.seat === s),
    "Seal one answer per perspective before revealing the round",
  );
  const body = {
    schema: "rain-independent-reveal/v1",
    round: review.digest,
    brief: review.scope.brief,
    question: review.scope.brief.question,
    replies,
    authorizes_execution: false,
    scientificEvidence: false,
  } as const;
  return { ...body, digest: sha256Json(body) };
}
export type IndependentReveal = ReturnType<typeof complete>;

/** Rebuild every seat from its original scope. Import never restores approval. */
export function readIndependentReveal(
  json: string,
  expectedDigest?: string,
): IndependentReveal {
  const value = parseIndependentJson(json);
  fields(value, [
    "schema",
    "round",
    "brief",
    "question",
    "replies",
    "authorizes_execution",
    "scientificEvidence",
    "digest",
  ]);
  const review = buildReview(readBrief(value.brief));
  requireValue(
    Array.isArray(value.replies) && value.replies.length === PERSPECTIVES.length,
  );
  const replies = value.replies.map((reply: unknown) => verifyReply(review, reply));
  return check(value, complete(review, replies), expectedDigest);
}

export class IndependentRound {
  readonly #review: Review;
  readonly #replies = new Map<Perspective, IndependentReply>();
  #stopped = false;

  constructor(
    brief: IndependentBrief,
    approval: { operator: "human"; confirmed: boolean; digest: string },
  ) {
    const review = reviewIndependent(brief);
    fields(approval, ["operator", "confirmed", "digest"]);
    requireValue(
      approval.operator === "human" &&
        approval.confirmed === true &&
        approval.digest === review.digest,
      "Review and confirm this exact brief first",
    );
    this.#review = review;
  }

  status() {
    const sealed = PERSPECTIVES.filter((s) => this.#replies.has(s));
    return {
      sealed,
      ready: !this.#stopped && sealed.length === PERSPECTIVES.length,
      stopped: this.#stopped,
    };
  }

  packet(seat: Perspective): SeatPacket {
    requireValue(!this.#stopped && !this.#replies.has(seat), "Seat closed");
    return structuredClone(packetFor(this.#review, seat));
  }

  submit(seat: Perspective, answer: IndependentAnswer) {
    return this.#store(response(this.packet(seat), answer));
  }

  receive(json: string, expectedDigest?: string) {
    return this.#store(
      verifyReply(this.#review, parseIndependentJson(json), expectedDigest),
    );
  }

  #store(reply: IndependentReply) {
    requireValue(!this.#stopped && !this.#replies.has(reply.seat), "Seat closed");
    this.#replies.set(reply.seat, reply);
    return reply.digest;
  }

  reveal(): IndependentReveal {
    requireValue(!this.#stopped, "Round stopped");
    const replies = PERSPECTIVES.flatMap((seat) => this.#replies.get(seat) ?? []);
    return structuredClone(complete(this.#review, replies));
  }

  stop() {
    this.#stopped = true;
    this.#replies.clear();
  }
}
