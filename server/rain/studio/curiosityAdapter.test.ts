import { describe, expect, it, vi } from "vitest";
import { PERSPECTIVES } from "../../../src/rain/meeting/perspectives.js";
import {
  review,
  turnRequest,
  type Request,
} from "../../../src/rain/curiosity/protocol.js";
import {
  curiosityAdapter,
  type OperatorGrant,
  type Transport,
} from "./curiosityAdapter.js";

// Entirely synthetic. Never instantiate a service or a network client.
function grant(hosted = false): OperatorGrant {
  const endpoint = hosted
    ? "https://inference.example/v2/complete"
    : "http://127.0.0.1:11434/v1";
  return {
    endpoint,
    approved: true,
    ...(hosted && { hosted: { approved: true, allowedEndpoints: [endpoint] } }),
    backend: {
      kind: hosted ? "hosted" : "local",
      model: "unit/model:1",
      provider: "fixture",
      inputPerMillion: hosted ? 1_000_000 : 0,
      outputPerMillion: hosted ? 2_000_000 : 0,
    },
    seconds: 30,
    calls: 8,
    tokens: 64000,
    costMicros: hosted ? 130000 : 0,
  };
}
const id = "a".repeat(32);
const request: Request = {
  seat: "Jasmine",
  sessionId: id,
  system: "Do nothing.",
  context: "{}",
  maxInputTokens: 256,
  maxOutputTokens: 64,
};
const reply = {
  model: "unit/model:1",
  json: '{"move":"pass","text":"Pass"}',
  inputTokens: 20,
  outputTokens: 10,
};
const signal = new AbortController().signal;
const mock = () => vi.fn<Transport>().mockResolvedValue(reply);

describe("Curiosity server boundary · mock transport only", () => {
  it("has no default transport, access or implicit permission", () => {
    const send = mock();
    expect(curiosityAdapter(null, send)).toBeNull();
    expect(() => curiosityAdapter(grant())).toThrow();
    for (const override of [
      { approved: false },
      { seconds: 601 },
      { tokens: 262145 },
      { calls: 17 },
      { costMicros: 5_000_001 },
      { calls: 1.5 },
      { tokens: NaN },
      { seconds: 0 },
      { costMicros: -1 },
    ])
      expect(() =>
        curiosityAdapter({ ...grant(), ...override } as OperatorGrant, send),
      ).toThrow();
    for (const override of [
      { model: "service:cloud" },
      { model: "stand-in" },
      { kind: "scripted" },
      { model: "https://inference.example/" },
      { provider: "name@example" },
      { inputPerMillion: Infinity },
      { outputPerMillion: 1_000_000_001 },
    ])
      expect(() =>
        curiosityAdapter(
          { ...grant(), backend: { ...grant().backend, ...override } } as OperatorGrant,
          send,
        ),
      ).toThrow();
    expect(send).not.toHaveBeenCalled();
  });

  it("requires canonical loopback for local and separately approved exact HTTPS targets for hosted", () => {
    const send = mock();
    for (const endpoint of [
      "http://localhost:11434/v1",
      "http://127.1:11434/v1",
      "http://10.0.0.2:11434/v1",
      "http://127.0.0.1:11434@untrusted.example/v1",
      "http://127.0.0.1:11434/v1#x",
      "http://127.0.0.1:11434/a/../v1",
      "http://127.0.0.1:11434/%2f",
      "not-a-url",
    ])
      expect(() => curiosityAdapter({ ...grant(), endpoint }, send)).toThrow();
    expect(
      curiosityAdapter({ ...grant(), endpoint: "http://[::1]:8080/v1" }, send),
    ).toBeTruthy();
    const hosted = grant(true);
    for (const override of [
      { hosted: undefined },
      { endpoint: hosted.endpoint + "/extra" },
      { hosted: { approved: false, allowedEndpoints: [hosted.endpoint] } },
      { backend: { ...hosted.backend, inputPerMillion: 0 } },
      { costMicros: 0 },
    ])
      expect(() =>
        curiosityAdapter({ ...hosted, ...override } as OperatorGrant, send),
      ).toThrow();
    for (const endpoint of [
      "https://127.0.0.1/v1",
      "http://inference.example/v1",
      "https://x.internal/v1",
      "https://user@inference.example/v1",
      "https://inference.example/v1?route=other",
    ])
      expect(() =>
        curiosityAdapter(
          {
            ...hosted,
            endpoint,
            hosted: { approved: true, allowedEndpoints: [endpoint] },
          },
          send,
        ),
      ).toThrow();
    expect(send).not.toHaveBeenCalled();
  });

  it("opens four disjoint seat handles without dispatch and passes only the current scoped request", async () => {
    const send = mock(),
      approval = grant(true);
    const adapter = curiosityAdapter(approval, send)!;
    const { scope } = review(
      {
        id: "test",
        objective: "Compare two readings.",
        arm: "flexible",
        direction: "objective only",
        reading: null,
        turns: 4,
        seconds: 30,
        tokens: approval.tokens,
        costMicros: approval.costMicros,
      },
      adapter.backend,
    );
    const handles = PERSPECTIVES.map((seat, i) => {
      const sessionId = String(i).repeat(32);
      return {
        seat,
        handle: adapter.open(seat, sessionId),
        call: turnRequest(scope, seat, sessionId, [], []),
      };
    });
    expect(() => adapter.open("James", id)).toThrow();
    expect(send).not.toHaveBeenCalled();
    approval.endpoint = "https://other.example/";
    approval.backend.model = "other";
    expect(Object.isFrozen(adapter.backend)).toBe(true);
    for (const { handle, call } of handles) {
      await expect(handle.generate(call, signal)).resolves.toEqual({
        json: reply.json,
        inputTokens: reply.inputTokens,
        outputTokens: reply.outputTokens,
      });
      const [sent] = send.mock.calls.at(-1)!;
      expect(sent).toEqual({
        model: reply.model,
        endpoint: grant(true).endpoint,
        system: call.system,
        context: call.context,
        maxInputTokens: call.maxInputTokens,
        maxOutputTokens: call.maxOutputTokens,
      });
      expect(Object.isFrozen(sent)).toBe(true);
    }
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("refuses cross-seat, reused, oversized, under-reserved or pre-aborted requests before dispatch", async () => {
    const send = mock(),
      adapter = curiosityAdapter(grant(), send)!;
    const session = adapter.open("Jasmine", id);
    expect(() => adapter.open("James", id)).toThrow();
    expect(() => adapter.open("James", "not-a-session")).toThrow();
    for (const change of [
      { seat: "James" },
      { sessionId: "b".repeat(32) },
      { context: "\u202e" },
      { maxInputTokens: 32769 },
      { maxOutputTokens: 1537 },
      { maxInputTokens: 0 },
      { maxOutputTokens: NaN },
      { context: "🧪".repeat(32) },
    ])
      await expect(
        session.generate({ ...request, ...change } as Request, signal),
      ).rejects.toThrow();
    await expect(session.generate(request, AbortSignal.abort())).rejects.toThrow();
    expect(send).not.toHaveBeenCalled();
  });

  it("enforces the shared envelope across seats and never refunds failed attempts", async () => {
    for (const ceiling of [{ tokens: 320 }, { calls: 1 }, { costMicros: 384 }]) {
      const send = mock().mockRejectedValueOnce(new Error("private diagnostic"));
      const adapter = curiosityAdapter({ ...grant(true), ...ceiling }, send)!;
      const first = adapter.open("Jasmine", id),
        second = adapter.open("Luca", "b".repeat(32));
      await expect(first.generate(request, signal)).rejects.toThrow(
        /^Curiosity completion unavailable$/,
      );
      await expect(
        second.generate({ ...request, seat: "Luca", sessionId: "b".repeat(32) }, signal),
      ).rejects.toThrow(/exhausted/);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("rejects malformed, misattributed and over-cap responses without exposing provider errors", async () => {
    for (const extra of [
      { model: "other" },
      { tool_calls: [] },
      { inputTokens: 257 },
      { outputTokens: 65 },
      { inputTokens: 0 },
      { outputTokens: 0.5 },
      { json: "é".repeat(8193) },
    ]) {
      const send = mock().mockResolvedValueOnce({ ...reply, ...extra });
      const handle = curiosityAdapter(grant(), send)!.open("Jasmine", id);
      await expect(handle.generate(request, signal)).rejects.toThrow(
        /^Curiosity completion unavailable$/,
      );
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("cancels a pending completion even if the mock ignores abort and prevents overlap", async () => {
    const send = mock().mockImplementationOnce(() => new Promise(() => {}));
    const controller = new AbortController();
    const handle = curiosityAdapter(grant(), send)!.open("Jasmine", id);
    const pending = handle.generate(request, controller.signal);
    await expect(handle.generate(request, signal)).rejects.toThrow();
    controller.abort();
    await expect(pending).rejects.toThrow();
    expect(send.mock.calls[0]![1].aborted).toBe(true);
    await expect(handle.generate(request, signal)).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("locks an expired grant even if a late result is otherwise valid", async () => {
    const time = vi.spyOn(performance, "now").mockReturnValue(1000);
    try {
      const send = mock().mockImplementationOnce(async () => {
        time.mockReturnValue(31000);
        return reply;
      });
      const adapter = curiosityAdapter(grant(), send)!;
      const session = adapter.open("Jasmine", id);
      await expect(session.generate(request, signal)).rejects.toThrow();
      await expect(session.generate(request, signal)).rejects.toThrow();
      expect(() => adapter.open("James", "b".repeat(32))).toThrow();
      expect(send).toHaveBeenCalledTimes(1);
    } finally {
      time.mockRestore();
    }
  });
});
