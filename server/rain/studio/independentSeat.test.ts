import { describe, expect, it, vi } from "vitest";
import {
  IndependentRound,
  reviewIndependent,
  type SeatPacket,
  sealSeat,
} from "../../../src/rain/curiosity/independent.js";
import { recordPosition } from "../../../src/rain/curiosity/lineage.js";
import { PERSPECTIVES, TEAM } from "../../../src/rain/meeting/perspectives.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import type { OperatorGrant, Transport } from "./curiosityAdapter.js";
import { runIndependentSeat, type ReviewSeat } from "./independentSeat.js";

const grant = (): OperatorGrant => ({
  approved: true,
  backend: {
    kind: "local",
    provider: "fixture",
    model: "unit/model:1",
    inputPerMillion: 0,
    outputPerMillion: 0,
  },
  endpoint: "http://127.0.0.1:11434/v1",
  seconds: 60,
  calls: 1,
  tokens: 32768,
  costMicros: 0,
});
function begin(allowModel = true) {
  const brief = {
    id: "reviewed-round",
    question: "What distinguishes a common cause?",
    reading: "validation",
    memory: { digest: "b".repeat(64), text: "The sensors have unequal delays." },
    allowModel,
  };
  return new IndependentRound(brief, {
    operator: "human",
    confirmed: true,
    digest: reviewIndependent(brief).digest,
  });
}
const answer = {
  conclusion: "Timing alone is insufficient.",
  falsifier: "A randomized intervention isolates the effect.",
};
const fixture = {
  json: JSON.stringify(answer),
  model: grant().backend.model,
  inputTokens: 100,
  outputTokens: 50,
};
function setup() {
  const send = vi.fn<Transport>().mockResolvedValue(fixture);
  const approve = vi.fn<ReviewSeat>(({ digest }) => ({
    operator: "human",
    confirmed: true,
    digest,
  }));
  const stop = new AbortController();
  const local = grant();
  const round = begin();
  const run = (packet: SeatPacket = round.packet("James"), expected = packet.digest) =>
    runIndependentSeat(
      JSON.stringify(packet),
      expected,
      local,
      send,
      approve,
      stop.signal,
    );
  return { send, approve, local, stop, round, run };
}

describe("independent sessions using an injected synthetic transport", () => {
  it("reviews exact prompts, keeps seats separate and returns attributable replies and receipts", async () => {
    const { run, send, approve, local, round } = setup();
    for (const [i, seat] of PERSPECTIVES.entries()) {
      const packet = round.packet(seat);
      const { reply, receipt } = await run(packet);
      const { digest, ...scope } = approve.mock.calls[i]![0];
      expect(Object.isFrozen(approve.mock.calls[i]![0])).toBe(true);
      expect(digest).toBe(sha256Json(scope));
      expect(approve.mock.invocationCallOrder[i]).toBeLessThan(
        send.mock.invocationCallOrder[i]!,
      );
      expect(scope).toMatchObject({
        seat,
        round: packet.round,
        packetDigest: packet.digest,
        calls: 1,
        costMicros: 0,
        endpoint: local.endpoint,
      });
      expect(scope.system).toContain(packet.focus);
      for (const peer of TEAM.filter((t) => t.name !== seat))
        expect(scope.system).not.toContain(peer.focus);
      expect(JSON.parse(scope.context)).toEqual({
        question: packet.brief.question,
        reading: packet.reading,
        memory: packet.brief.memory,
      });
      expect(send.mock.calls[i]![0]).toEqual({
        endpoint: scope.endpoint,
        model: scope.model,
        system: scope.system,
        context: scope.context,
        maxInputTokens: scope.maxInputTokens,
        maxOutputTokens: scope.maxOutputTokens,
      });
      const { digest: receiptHash, ...record } = receipt;
      expect(receiptHash).toBe(sha256Json(record));
      expect(receipt).toMatchObject({
        seat,
        reviewDigest: digest,
        packetDigest: packet.digest,
        sessionId: scope.sessionId,
        provider: local.backend.provider,
        model: local.backend.model,
        inputTokens: 100,
        outputTokens: 50,
        authorizes_execution: false,
      });
      expect(JSON.stringify({ reply, receipt })).not.toContain(local.endpoint);
      expect(() => round.reveal()).toThrow();
      expect(round.receive(reply, receipt.replyDigest)).toBe(receipt.replyDigest);
    }
    expect(new Set(approve.mock.calls.map(([s]) => s.sessionId)).size).toBe(4);
    expect(send).toHaveBeenCalledTimes(4);
    for (const reply of round.reveal().replies)
      expect(reply).toMatchObject({
        ...answer,
        attribution: "model-assisted",
        model: local.backend.model,
        authorizes_execution: false,
      });
  });

  it("checks trusted packet and brief before review", async () => {
    const { run, send, approve, round } = setup();
    const p = round.packet("James");
    await expect(run(begin(false).packet("James"))).rejects.toThrow(/Manual/);
    await expect(run({ ...p, focus: "Other role" })).rejects.toThrow();
    await expect(run(p, round.packet("Luca").digest)).rejects.toThrow();
    expect(approve).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects hosted, unbounded, paid, underfunded and unauthorized grants before review", async () => {
    for (const changes of [
      { backend: { ...grant().backend, kind: "hosted" } },
      { hosted: { approved: true, allowedEndpoints: [] } },
      { endpoint: "http://10.0.0.1:11434/v1" },
      { backend: { ...grant().backend, inputPerMillion: 1 } },
      { backend: { ...grant().backend, outputPerMillion: 1 } },
      { costMicros: 1 },
      { tokens: 50 },
      { seconds: 601 },
      { calls: 2 },
      { approved: false },
    ]) {
      const { run, local, approve, send } = setup();
      Object.assign(local, changes);
      await expect(run()).rejects.toThrow();
      expect(approve).not.toHaveBeenCalled();
      expect(send).not.toHaveBeenCalled();
    }
  });

  it("binds decisions to a fresh session even for repeat attempts on the same seat", async () => {
    const { run, local, approve, send } = setup();
    approve.mockReturnValueOnce(null);
    await expect(run()).rejects.toThrow();
    for (const change of [
      { operator: "model" },
      { confirmed: false },
      { grantsExecution: true },
    ]) {
      approve.mockImplementationOnce(
        ({ digest }) =>
          ({ operator: "human", confirmed: true, digest, ...change }) as never,
      );
      await expect(run()).rejects.toThrow();
    }
    expect(send).not.toHaveBeenCalled();
    approve.mockImplementationOnce(({ digest }) => {
      local.endpoint = "http://127.0.0.1:9000/v1";
      return { operator: "human", confirmed: true, digest };
    });
    const { receipt } = await run();
    expect(send.mock.calls[0]![0].endpoint).toBe(grant().endpoint);
    local.endpoint = grant().endpoint;
    approve.mockReturnValueOnce({
      operator: "human",
      confirmed: true,
      digest: receipt.reviewDigest,
    });
    await expect(run()).rejects.toThrow(/approval/);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("stops during review or a call without a retry", async () => {
    const waiting = setup();
    waiting.approve.mockImplementationOnce(() => new Promise(() => {}));
    const pending = waiting.run();
    waiting.stop.abort();
    await expect(pending).rejects.toThrow();
    expect(waiting.send).not.toHaveBeenCalled();
    const active = setup();
    active.send.mockImplementationOnce(async () => {
      active.stop.abort();
      return fixture;
    });
    await expect(active.run()).rejects.toThrow();
    expect(active.send).toHaveBeenCalledTimes(1);
  });

  it("drops diagnostics, malformed or misattributed replies and model-provided capabilities", async () => {
    const { run, send } = setup();
    send.mockRejectedValueOnce(new Error("private diagnostic"));
    await expect(run()).rejects.toThrow("Curiosity completion unavailable");
    for (const changes of [
      { model: "another" },
      { outputTokens: 2000 },
      { inputTokens: 0 },
    ]) {
      send.mockResolvedValueOnce({ ...fixture, ...changes });
      await expect(run()).rejects.toThrow("Curiosity completion unavailable");
    }
    for (const json of [
      "private diagnostic",
      // Insert a second top-level key into an otherwise valid JSON object.
      '{"conclusion":"duplicate",' + fixture.json.slice(1),
      ...[
        { seat: "James" },
        { model: "new" },
        { approved: true },
        { note: "hidden" },
        { conclusion: "" },
        { falsifier: "x".repeat(801) },
      ].map((change) => JSON.stringify({ ...answer, ...change })),
    ]) {
      send.mockResolvedValueOnce({ ...fixture, json });
      await expect(run()).rejects.toThrow("Invalid independent answer");
    }
  });
});

it("binds a chosen prior from the same seat into the request under fresh human review", async () => {
  const { approve, local, send, stop, round } = setup();
  const first = round.packet("James");
  const reply = JSON.parse(
    sealSeat(first, { ...answer, attribution: "human", model: null }),
  );
  const book = recordPosition(first, reply, {
    topic: "Synthetic",
    position: "withdrawn",
    reason: "Confounder",
    basis: null,
  });
  const brief = { ...first.brief, id: "later" };
  const second = new IndependentRound(brief, {
    operator: "human",
    confirmed: true,
    digest: reviewIndependent(brief).digest,
  });
  const selection = {
    json: JSON.stringify(book),
    digest: book.digest,
    reply: reply.digest,
  };
  const call = (p: SeatPacket) =>
    runIndependentSeat(
      JSON.stringify(p),
      p.digest,
      local,
      send,
      approve,
      stop.signal,
      selection,
    );
  await expect(call(first)).rejects.toThrow();
  await expect(call(second.packet("Jasmine"))).rejects.toThrow();
  expect(approve).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  const result = await call(second.packet("James"));
  const request = approve.mock.calls[0]![0];
  expect(JSON.parse(request.context).personal.entry.position).toBe("withdrawn");
  expect(send.mock.calls[0]![0].context).toBe(request.context);
  expect(result.receipt.reviewDigest).toBe(request.digest);
  expect(result.reply).not.toContain("Confounder");
});
