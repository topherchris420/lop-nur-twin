import { describe, expect, it } from "vitest";
import { PERSPECTIVES, TEAM } from "../meeting/perspectives.js";
import { sha256Json } from "../sha256.js";
import {
  IndependentRound,
  privateNotebook,
  readIndependentReveal,
  readSeatPacket,
  reviewIndependent,
  sealSeat,
  type IndependentAnswer,
  type IndependentBrief,
} from "./independent.js";

const brief = (): IndependentBrief => ({
  id: "first-round",
  question: "Can a lead establish cause?",
  reading: "validation",
  memory: { digest: "a".repeat(64), text: "A shared driver can affect both signals." },
  allowModel: false,
});
const answer = (conclusion = "Timing alone is insufficient."): IndependentAnswer => ({
  conclusion,
  falsifier: "Try a shared driver with two unequal delays.",
  attribution: "human",
  model: null,
});
const confirm = (b: IndependentBrief) => ({
  operator: "human" as const,
  confirmed: true,
  digest: reviewIndependent(b).digest,
});
function begin(b = brief()) {
  return new IndependentRound(b, confirm(b));
}
function reveal() {
  const round = begin();
  for (const seat of PERSPECTIVES) round.submit(seat, answer());
  return round.reveal();
}

describe("independent first readings", () => {
  it("binds a human decision to the exact brief, prior and authorship mode", () => {
    const b = brief(),
      grant = confirm(b);
    for (const updates of [
      { operator: "fixture" },
      { digest: "0".repeat(64) },
      { confirmed: false },
      { run: true },
    ])
      expect(() => new IndependentRound(b, { ...grant, ...updates } as never)).toThrow();
    for (const changes of [
      { id: "second" },
      { question: "Revised?" },
      { reading: "prop" },
      { memory: null },
      { memory: { ...b.memory!, digest: "b".repeat(64) } },
      { memory: { ...b.memory!, text: "Edited prior" } },
      { allowModel: true },
    ])
      expect(() => new IndependentRound({ ...b, ...changes }, grant)).toThrow();
    for (const changes of [
      { id: "" },
      { question: "   " },
      { question: "x".repeat(801) },
      { reading: "unknown" },
      { memory: { ...b.memory!, digest: "invalid" } },
      { memory: { ...b.memory!, text: "x".repeat(1201) } },
      { allowModel: 1 },
      { commands: ["execute"] },
    ])
      expect(() => reviewIndependent({ ...b, ...changes } as never)).toThrow();
  });

  it("isolates one role per packet and keeps private notes off the board", () => {
    const b = brief(),
      round = begin(b),
      packets = PERSPECTIVES.map((s) => round.packet(s));
    b.memory!.text = "post-approval mutation";
    expect(new Set(packets.map((p) => p.digest)).size).toBe(4);
    expect(JSON.stringify(round)).toBe("{}");
    for (const [i, seat] of PERSPECTIVES.entries()) {
      expect(() => round.reveal()).toThrow();
      const packet = round.packet(seat);
      expect(packet).toEqual(packets[i]);
      expect(packet.focus).toBe(TEAM[i]!.focus);
      expect(packet.reading!.excerpts.length).toBeGreaterThan(0);
      expect(packet.brief.memory).toEqual(brief().memory);
      expect(packet.authorizes_execution).toBe(false);
      const json = JSON.stringify(packet, null, 2);
      for (const other of TEAM.filter((t) => t.name !== seat))
        expect(json).not.toContain(other.focus);
      const incoming = readSeatPacket(json, packet.digest);
      const notebook = privateNotebook(incoming, "private-" + seat);
      expect(notebook).toEqual({ seat, round: packet.round, note: "private-" + seat });
      expect(() => privateNotebook(incoming, "a".repeat(1201))).toThrow();
      const reply = sealSeat(incoming, answer("first answer " + seat));
      expect(reply).not.toContain(notebook.note);
      expect(() => round.receive(JSON.stringify(notebook))).toThrow();
      const receipt = round.receive(reply);
      expect(receipt).toEqual(JSON.parse(reply).digest);
      expect(JSON.stringify(round.status())).not.toContain("first answer");
      expect(() => round.receive(reply)).toThrow();
      expect(() => round.submit(seat, answer())).toThrow();
      expect(() => round.packet(seat)).toThrow();
    }
    expect(round.status()).toEqual({ sealed: PERSPECTIVES, ready: true, stopped: false });
    const report = round.reveal();
    expect(report.replies.map((r) => r.conclusion)).toEqual(
      PERSPECTIVES.map((s) => "first answer " + s),
    );
    expect(report.scientificEvidence).toBe(false);
    expect(report.authorizes_execution).toBe(false);
    expect(JSON.stringify(report)).not.toContain("private-");
    report.replies[0]!.conclusion = "changed";
    expect(round.reveal().replies[0]!.conclusion).toBe("first answer James");
  });

  it("normalizes collection order, never overwrites and never reopens a stopped round", () => {
    const r = begin();
    const a = answer();
    for (const s of [...PERSPECTIVES].reverse()) r.submit(s, a);
    a.conclusion = "rewritten";
    expect(r.reveal()).toEqual(reveal());
    r.stop();
    expect(r.status()).toEqual({ sealed: [], ready: false, stopped: true });
    expect(() => r.reveal()).toThrow();
    expect(() => r.submit("Elena", answer())).toThrow();
    expect(() => r.receive(sealSeat(begin().packet("Elena"), a))).toThrow();
  });

  it("limits text, role IDs and source declarations", () => {
    const round = begin();
    const assisted = {
      ...answer(),
      attribution: "model-assisted",
      model: "example/model",
    } as const;
    for (const edits of [
      { conclusion: "x".repeat(1201) },
      { falsifier: "x".repeat(801) },
      { conclusion: "\u202e" },
      { falsifier: " " },
      { attribution: "unknown" },
      { model: "fiction" },
      { note: "private" },
      assisted,
    ])
      expect(() => round.submit("Luca", { ...answer(), ...edits } as never)).toThrow();
    expect(() => round.submit("visitor" as never, answer())).toThrow();
    expect(round.status().sealed).toEqual([]);
    const r = begin({ ...brief(), allowModel: true, reading: null, memory: null });
    for (const model of [null, "", "https://example.org"])
      expect(() => r.submit("Luca", { ...assisted, model })).toThrow();
    r.submit("Luca", assisted);
    for (const seat of ["James", "Jasmine", "Elena"] as const) r.submit(seat, answer());
    expect(r.reveal().replies[2]).toMatchObject(assisted);
  });

  it("rejects changed packets, mixed rounds, duplicate keys and replaced receipts", () => {
    const r = begin(),
      packet = r.packet("Elena");
    packet.reading!.excerpts[0]!.quote = "edited";
    const { digest, ...body } = packet;
    expect(() =>
      readSeatPacket(JSON.stringify({ ...body, digest: sha256Json(body) })),
    ).toThrow();
    expect(() => sealSeat(packet, answer())).toThrow();
    expect(r.packet("Elena").digest).toBe(digest);
    const fresh = r.packet("Elena");
    expect(() => readSeatPacket(JSON.stringify(fresh), "f".repeat(64))).toThrow();
    const valid = sealSeat(fresh, answer('A quoted "key": a string.'));
    for (const changed of [
      valid.replace("Elena", "James"),
      valid.replace("a string.", "revised."),
      // Insert a second top-level key into an otherwise valid JSON object.
      '{"se\\u0061t":"James",' + valid.slice(1),
      sealSeat(begin({ ...brief(), id: "new" }).packet("Elena"), answer()),
      " ".repeat(65537),
      "{",
      JSON.stringify({ ...JSON.parse(valid), privateNote: "hidden" }),
    ])
      expect(() => r.receive(changed)).toThrow();
    expect(() => r.receive(valid, "c".repeat(64))).toThrow();
    expect(r.status().sealed).toEqual([]);
    expect(r.receive(valid, JSON.parse(valid).digest)).toHaveLength(64);
  });

  it("pins the complete archive and reconstructs every sealed response on import", () => {
    const report = reveal(),
      { digest, ...body } = report;
    expect(readIndependentReveal(JSON.stringify(report), digest)).toEqual(report);
    for (const change of [
      { replies: body.replies.slice(1) },
      { replies: [...body.replies].reverse() },
      { replies: body.replies.map(() => body.replies[0]) },
      { replies: body.replies.map((r) => ({ ...r, conclusion: "altered" })) },
      { brief: { ...body.brief, reading: null } },
      { scientificEvidence: true },
      { authorizes_execution: true },
      { approval: true },
    ]) {
      const altered = { ...body, ...change };
      expect(() =>
        readIndependentReveal(
          JSON.stringify({ ...altered, digest: sha256Json(altered) }),
        ),
      ).toThrow();
    }
    const r = begin();
    for (const s of PERSPECTIVES) r.submit(s, answer("another answer"));
    expect(() => readIndependentReveal(JSON.stringify(r.reveal()), digest)).toThrow();
  });
});
