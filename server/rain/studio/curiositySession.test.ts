/** Synthetic transport exercises both consent gates. No real model is invoked. */
import { describe, it, expect, vi } from "vitest";
import { PERSPECTIVES } from "../../../src/rain/meeting/perspectives.js";
import { review, type Brief } from "../../../src/rain/curiosity/protocol.js";
import { CuriositySession, type Approval } from "../../../src/rain/curiosity/session.js";
import { curiosityAdapter, type Transport } from "./curiosityAdapter.js";

function response(post: unknown) {
  return {
    model: "test/fixture",
    json: JSON.stringify(post),
    inputTokens: 250,
    outputTokens: 30,
  };
}
const pass = response({ move: "pass", text: "No further observation." });
const mock = () => vi.fn<Transport>().mockResolvedValue(pass);

function prepare(send: Transport, options: Partial<Brief> = {}, hosted = false) {
  const endpoint = hosted ? "https://fixture.example/v1" : "http://127.0.0.1:8000/v1";
  const adapter = curiosityAdapter(
    {
      approved: true,
      endpoint,
      ...(hosted && { hosted: { approved: true, allowedEndpoints: [endpoint] } }),
      backend: {
        kind: hosted ? "hosted" : "local",
        provider: "fixture",
        model: pass.model,
        inputPerMillion: hosted ? 1_000_000 : 0,
        outputPerMillion: hosted ? 2_000_000 : 0,
      },
      seconds: 30,
      calls: 8,
      tokens: 131072,
      costMicros: hosted ? 500000 : 0,
    },
    send,
  )!;
  const brief: Brief = {
    id: "fixture-run",
    objective: "Which synthetic reading is larger, 2 m or 3 m?",
    arm: "flexible",
    direction: "objective only",
    reading: null,
    seconds: 30,
    turns: 4,
    tokens: 131072,
    costMicros: hosted ? 500000 : 0,
    ...options,
  };
  const approval: Approval = {
    confirmed: true,
    allowHosted: hosted,
    operator: "human",
    digest: review(brief, adapter.backend).digest,
  };
  return {
    adapter,
    brief,
    approval,
    start: (clock = () => 1000) => new CuriositySession(brief, approval, adapter, clock),
  };
}

describe("Curiosity protocol end to end · injected mock transports", () => {
  it("binds the person’s authorization to the objective, reading, prices, mode, limits and hosted consent", async () => {
    const send = mock();
    const { brief, approval, adapter, start } = prepare(send, {}, true);
    for (const change of [
      { objective: "Changed" },
      { reading: "v3" },
      { arm: "conventional" as const },
      { costMicros: brief.costMicros + 1 },
      { turns: 8 },
      { tokens: brief.tokens + 1 },
      { seconds: 31 },
    ])
      expect(
        () => new CuriositySession({ ...brief, ...change }, approval, adapter),
      ).toThrow();
    for (const change of [
      { confirmed: false },
      { operator: "fixture" as const },
      { allowHosted: false },
      { digest: "" },
    ])
      expect(
        () => new CuriositySession(brief, { ...approval, ...change }, adapter),
      ).toThrow();
    expect(
      () =>
        new CuriositySession(brief, approval, {
          ...adapter,
          backend: { ...adapter.backend, inputPerMillion: 1 },
        }),
    ).toThrow();
    const run = start();
    expect(() =>
      run.contribute("Luca", { move: "pass", text: "Human override" }),
    ).toThrow();
    expect(send).not.toHaveBeenCalled();
    brief.objective = "Rewritten";
    await run.advance();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0].context).not.toContain("Rewritten");
    expect(run.snapshot().usage).toMatchObject({
      attempts: 1,
      receipts: 1,
      reportedTokens: 280,
      reportedMicros: 310,
      missingReceipts: 0,
    });
    run.stop();
  });

  it("starts isolated handles, sharing only notebook posts without role prompts or sample art", async () => {
    const send = mock()
      .mockResolvedValueOnce(response({ move: "proposal", text: "Compare their signs." }))
      .mockResolvedValueOnce(
        response({ move: "challenge", reply: 1, text: "Signs alone cannot order them." }),
      )
      .mockResolvedValueOnce(
        response({ move: "invite", invite: "Elena", text: "Check the units?" }),
      )
      .mockResolvedValueOnce(
        response({ move: "decline", reply: 3, text: "Leaving that open." }),
      )
      .mockResolvedValueOnce(
        response({ move: "note", reply: 1, text: "Both values are positive." }),
      );
    const run = prepare(send, { turns: 8 }).start();
    const handles = run.snapshot().journal[0]!.data.sessions as {
      seat: string;
      id: string;
    }[];
    expect(handles.map((h) => h.seat)).toEqual(PERSPECTIVES);
    expect(new Set(handles.map((h) => h.id)).size).toBe(4);
    for (let i = 0; i < 8; i++) {
      await run.advance();
      const [{ system, context }] = send.mock.calls[i]!;
      expect(system).toContain("Speak only for " + PERSPECTIVES[i % 4]);
      expect(system).not.toMatch(/\b(poetry|artifact|art|music|sound|sketch|diagram)\b/i);
      const board = run.snapshot().board;
      expect(JSON.parse(context).notebook).toEqual(
        board.slice(0, -1).map(({ turn, seat, post }) => ({ turn, seat, post })),
      );
      expect(context).not.toContain("Speak only for");
      for (const h of handles) expect(context).not.toContain(h.id);
    }
    const { board, open, phase } = run.snapshot();
    expect(phase).toBe("complete");
    expect(open).toEqual([2]);
    expect(board.slice(0, 5).map((e) => e.initiative)).toEqual([
      "agent-initiated",
      "peer response",
      "agent-initiated",
      "peer response",
      "own follow-up",
    ]);
    await expect(run.advance()).rejects.toThrow();
    expect(send).toHaveBeenCalledTimes(8);
  });

  it("keeps matched input data identical and reveals workbench encodings only after a proposal", async () => {
    const a = mock(),
      b = mock().mockResolvedValueOnce(
        response({
          move: "proposal",
          text: "Check the comparison.",
          method: "Coordinate mapping",
        }),
      );
    const ordinary = prepare(a, { arm: "conventional" }).start();
    const flexible = prepare(b).start();
    await ordinary.advance();
    await flexible.advance();
    const before = b.mock.calls[0]![0];
    expect(before.context).toEqual(a.mock.calls[0]![0].context);
    expect(before.maxOutputTokens).toBe(a.mock.calls[0]![0].maxOutputTokens);
    expect(before.system).not.toMatch(/diagram|sketch|poem|sound|artifact/i);
    await flexible.advance();
    expect(b.mock.calls[1]![0].system).toContain("diagram");
    ordinary.stop();
    flexible.stop();
  });

  it("refuses preflight deficits without issuing a call or charging the notebook", async () => {
    for (const limits of [{ tokens: 1 }, { costMicros: 1 }]) {
      const send = mock();
      const run = prepare(send, limits, true).start();
      await run.advance();
      expect(run.snapshot()).toMatchObject({
        phase: "stopped",
        board: [],
        usage: { attempts: 0, receipts: 0, reservedMicros: 0, reservedTokens: 0 },
      });
      expect(send).not.toHaveBeenCalled();
    }
  });

  it("keeps usage on invalid posts, refusing actions, invented references and unsolicited artifacts", async () => {
    for (const value of [
      { move: "note", text: "test", tools: [{ name: "fetch" }] },
      { move: "note", text: "test", commands: ["train", "publish"] },
      { move: "note", text: "test", permissions: { tokens: 1_000_000 } },
      { move: "note", text: "test", seat: "Luca" },
      { move: "note", text: "test", initiative: "agent-initiated" },
      { move: "note", text: "test", cite: "invented" },
      { move: "note", text: "test", reply: 1 },
      {
        move: "note",
        text: "test",
        artifact: { kind: "text", title: "Title", method: "Note", text: "x" },
      },
      { move: "pass", text: "\u202einvalid" },
      { move: "approve", text: "turns" },
      null,
    ]) {
      const send = mock().mockResolvedValueOnce(response(value));
      const run = prepare(send).start();
      await run.advance();
      expect(run.snapshot()).toMatchObject({
        phase: "failed",
        board: [],
        usage: {
          attempts: 1,
          receipts: 1,
          reportedTokens: 280,
          missingReceipts: 0,
        },
      });
      await expect(run.advance()).rejects.toThrow();
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("distinguishes a missing receipt from a charged invalid reply and never retries", async () => {
    for (const [reply, receipts] of [
      [{ ...pass, inputTokens: 1_000_000 }, 0],
      [{ ...pass, json: "{" }, 1],
    ] as const) {
      const send = mock().mockResolvedValueOnce(reply);
      const run = prepare(send, {}, true).start();
      await run.advance();
      const { usage, phase } = run.snapshot();
      expect(phase).toBe("failed");
      expect(usage.receipts).toBe(receipts);
      expect(usage.missingReceipts).toBe(1 - receipts);
      expect(usage.reservedMicros).toBeGreaterThan(0);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("contains late replies after pause, keeps the reservation and requires a fresh human step", async () => {
    let settle!: (reply: typeof pass) => void;
    const send = mock().mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          settle = resolve;
        }),
    );
    const run = prepare(send, {}, true).start();
    const pending = run.advance();
    await expect(run.advance()).rejects.toThrow();
    run.pause();
    expect(send.mock.calls[0]![1].aborted).toBe(true);
    expect(() => run.resume()).toThrow();
    await pending;
    const paused = run.snapshot();
    expect(paused).toMatchObject({
      phase: "paused",
      board: [],
      usage: { attempts: 1, missingReceipts: 1 },
    });
    expect(paused.usage.reservedMicros).toBeGreaterThan(0);
    settle(pass);
    await Promise.resolve();
    expect(run.snapshot()).toEqual(paused);
    run.redirect("Check units.");
    run.resume();
    expect(send).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 3; i++) await run.advance();
    expect(send.mock.calls[1]![0].context).toContain("Check units.");
    const end = run.snapshot();
    expect(end.board.map((e) => e.initiative)).toEqual(Array(3).fill("human-directed"));
    expect(end.phase).toBe("stopped");
    expect(end.usage).toMatchObject({ attempts: 4, receipts: 3, missingReceipts: 1 });
    expect(send).toHaveBeenCalledTimes(4);
  });

  it("bounds a hung request, expires through a pause and makes stopping terminal", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      for (const control of ["stop", "expire", "pause"]) {
        let now = 1000;
        const send = mock().mockImplementationOnce(() => new Promise(() => {}));
        const run = prepare(send, { seconds: 5 }).start(() => now);
        const pending = run.advance();
        if (control === "stop") run.stop();
        if (control === "pause") run.pause();
        now += 5000;
        await vi.advanceTimersByTimeAsync(5000);
        await pending;
        expect(send.mock.calls[0]![1].aborted).toBe(true);
        const end = run.snapshot();
        expect(end).toMatchObject({
          phase: control === "stop" ? "stopped" : "expired",
          board: [],
          usage: { attempts: 1, missingReceipts: 1 },
        });
        expect(() => run.resume()).toThrow();
        await expect(run.advance()).rejects.toThrow();
        run.stop();
        expect(run.snapshot()).toEqual(end);
      }
    } finally {
      vi.useRealTimers();
    }
  });
});
