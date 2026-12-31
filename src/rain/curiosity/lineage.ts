/** Private per-participant research notebooks. Each entry quotes one sealed
 * reply, never the group reveal. Untrusted files convey no permissions. */
import { isPerspective, type Perspective } from "../meeting/perspectives.js";
import { MODEL_ID } from "../protocol.js";
import { sha256Json } from "../sha256.js";
import { fields, prose, requireValue } from "./protocol.js";
import {
  parseIndependentJson,
  readSeatPacket,
  sealSeat,
  type SeatPacket,
  type IndependentReply,
} from "./independent.js";

export const positions = ["proposed", "revised", "retained", "withdrawn"] as const;
export type Position = (typeof positions)[number];
const hash = (x: unknown): x is string =>
  typeof x === "string" && /^[a-f0-9]{64}$/.test(x);

type Observation = {
  study: string;
  round: string;
  packet: string;
  question: string;
  reply: string;
  conclusion: string;
  falsifier: string;
  attribution: "human" | "model-assisted";
  model: string | null;
  topic: string;
  position: Position;
  reason: string;
  basis: string | null;
};
function checkEntry(value: unknown, seat: Perspective): asserts value is Observation {
  fields(value, [
    "study",
    "round",
    "packet",
    "question",
    "reply",
    "conclusion",
    "falsifier",
    "attribution",
    "model",
    "topic",
    "position",
    "reason",
    "basis",
  ]);
  const {
    study,
    round,
    packet,
    question,
    reply,
    conclusion,
    falsifier,
    attribution,
    model,
    topic,
    position,
    reason,
    basis,
  } = value;
  requireValue(
    typeof study === "string" &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(study) &&
      hash(round) &&
      hash(packet) &&
      hash(reply) &&
      (basis === null || hash(basis)),
  );
  requireValue(
    (attribution === "human" && model === null) ||
      (attribution === "model-assisted" &&
        typeof model === "string" &&
        MODEL_ID.test(model)),
  );
  prose(question, 800);
  prose(conclusion, 1200);
  prose(falsifier, 800);
  prose(topic, 90);
  prose(reason, 400);
  requireValue(
    positions.some((p) => p === position) &&
      topic === topic.trim() &&
      !/[\r\n\t]/.test(topic),
  );
  requireValue(
    sha256Json({
      schema: "rain-independent-reply/v1",
      round,
      seat,
      packetDigest: packet,
      conclusion,
      falsifier,
      attribution,
      model,
      authorizes_execution: false,
    }) === reply,
  );
}

function volume(seat: Perspective, entries: Observation[], previous: string | null) {
  const body = {
    schema: "rain-research-history/v1",
    seat,
    previous,
    entries,
    authorizes_execution: false,
  } as const;
  return { ...body, digest: sha256Json(body) };
}
export type History = ReturnType<typeof volume>;

export function readHistory(json: string, seat: Perspective, expected?: string): History {
  const value = parseIndependentJson(json);
  fields(value, [
    "schema",
    "seat",
    "previous",
    "entries",
    "authorizes_execution",
    "digest",
  ]);
  const { previous, entries } = value;
  requireValue(
    isPerspective(seat) &&
      value.seat === seat &&
      (previous === null || hash(previous)) &&
      Array.isArray(entries) &&
      entries.length >= 1 &&
      entries.length <= 16,
  );
  const records: Observation[] = [];
  for (const item of entries as unknown[]) {
    checkEntry(item, seat);
    requireValue(!records.some((o) => o.round === item.round || o.study === item.study));
    records.push(item);
  }
  const book = volume(seat, records, previous);
  requireValue(
    sha256Json(book) === sha256Json(value) &&
      (expected === undefined || expected === book.digest),
  );
  return book;
}

export function recordPosition(
  packet: SeatPacket,
  reply: IndependentReply,
  annotation: { topic: string; position: Position; reason: string; basis: string | null },
  prior?: History,
) {
  fields(annotation, ["topic", "position", "reason", "basis"]);
  const p = readSeatPacket(JSON.stringify(packet));
  const { seat } = p;
  const { conclusion, falsifier, attribution, model } = reply;
  const wire = sealSeat(p, { conclusion, falsifier, attribution, model });
  requireValue(sha256Json(JSON.parse(wire)) === sha256Json(reply));
  const last = prior ? readHistory(JSON.stringify(prior), seat) : null;
  const entry = {
    study: p.brief.id,
    round: p.round,
    packet: p.digest,
    question: p.brief.question,
    reply: reply.digest,
    conclusion,
    falsifier,
    attribution,
    model,
    ...annotation,
  };
  checkEntry(entry, seat);
  requireValue(
    !last?.entries.some((o) => o.study === entry.study || o.round === entry.round),
  );
  const draft = volume(seat, [...(last?.entries ?? []), entry], last?.previous ?? null);
  // Keep every volume within the wire budget, including presentation whitespace.
  if (
    last &&
    (draft.entries.length > 16 ||
      new TextEncoder().encode(JSON.stringify(draft, null, 2)).length > 65536)
  )
    return volume(seat, [entry], last.digest);
  return draft;
}

/** Select one prior statement for the same seat. Unselected entries stay private. */
export type PriorSelection = { json: string; digest: string; reply: string };
export function personalReading(packet: SeatPacket, selection: PriorSelection) {
  fields(selection, ["json", "digest", "reply"]);
  requireValue(hash(selection.digest) && hash(selection.reply));
  const book = readHistory(selection.json, packet.seat, selection.digest);
  const item = book.entries.find((o) => o.reply === selection.reply);
  requireValue(item && item.study !== packet.brief.id && item.round !== packet.round);
  // Never resurrect an older, superseded statement from this volume as current.
  const lane = book.entries.filter(
    (o) => o.topic.toLowerCase() === item.topic.toLowerCase(),
  );
  requireValue(item === lane.at(-1));
  return {
    history: book.digest,
    entry: item,
    standing: "Reported personal history only. Retain withdrawals and test alternatives.",
  };
}
