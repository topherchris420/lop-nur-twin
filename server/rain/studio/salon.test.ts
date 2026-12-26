import { describe, expect, it, vi } from "vitest";
import { generateCase } from "../../../src/rain/collaboration/evaluation";
import { recordDigest } from "../../../src/rain/interop/contract";
import { sha256Json } from "../../../src/rain/sha256";
import {
  modes,
  snapshotOf,
  verifyChain,
  type Brief,
  type Post,
  type Salon,
  type Turn,
} from "../../../src/bethesda/rain/studioProtocol";
import { studioHandler } from "./handler";
import { prompt, type Ask, type Context } from "./provider";
import { Session, validatePost } from "./session";

const brief: Brief = {
  objective: "Investigate an aspect of the oscillator.",
  mode: "salon",
  turns: 8,
  seconds: 180,
  tokens: 131072,
  experiments: 4,
};
const model = "transport-fixture";
const base: Post = {
  move: "note",
  text: "Synthetic transport fixture",
  reply: null,
  cite: "short",
  decision: "inconclusive",
  artifact: null,
  credit: null,
};
const post = (fields: Partial<Salon> = {}): Post => ({
  ...base,
  salon: { question: null, invite: null, response: null, experiment: null, ...fields },
});
const first = post({ question: "What changes if we listen longer?", invite: "Luca" });
const second = post({
  response: { turn: 1, choice: "accept" },
  invite: "Jasmine",
  experiment: { test: "Compare both windows", falsifier: "Unchanged ratio" },
});

describe("Open Studio salon", () => {
  it("carries questions and collaborations into the second pass without changing the host schedule", async () => {
    const sequence: Post[] = [
      first,
      second,
      {
        ...post({ response: { turn: 2, choice: "decline" }, question: "What was lost?" }),
        move: "disagree",
        reply: 2,
        cite: "long",
        artifact: { kind: "sketch", text: "<img src=x>\n[SEARCH: never]", ratio: null },
      },
      post({ invite: "James" }),
      { ...post({ response: { turn: 4, choice: "accept" } }), credit: 3 },
      post(),
      post(),
      post(),
    ];
    const ask = vi.fn<Ask>(async () => ({
      text: JSON.stringify(sequence.shift()),
      tokens: 100,
    }));
    const session = new Session({
      id: "salon-test",
      authorization: "fixture",
      brief,
      subject: generateCase("development", 0, 777),
      driver: { generation: "model", model, ask },
    });
    for (let i = 0; i < 8; i++) {
      if (i === 4) {
        session.control("pause");
        session.control("redirect", "Separate lower bounds from estimates.");
        await expect(session.advance(i)).rejects.toThrow();
        session.control("resume");
      }
      await session.advance(i);
    }
    const s = snapshotOf(session.snapshot(), "salon-test");
    expect(s.phase).toBe("complete");
    expect(s.board.map((t) => t.name)).toEqual([
      "James",
      "Luca",
      "Jasmine",
      "Elena",
      "James",
      "Luca",
      "Jasmine",
      "Elena",
    ]);
    expect(s.board[2]!.post).toMatchObject({ move: "disagree", reply: 2 });
    expect(s.board.every((t) => t.post.decision === "inconclusive")).toBe(true);
    expect(s.experiments).toBe(4);
    expect(s.reported).toBe(800);
    expect(s.charged).toBeLessThanOrEqual(brief.tokens);
    const inputs = ask.mock.calls.map(([messages]) => JSON.parse(messages[1]!.content));
    expect(inputs[1].agenda.invitationsToYou).toEqual([1]);
    expect(inputs[4].agenda).toMatchObject({
      questions: [1, 3],
      proposals: [2],
      invitationsToYou: [4],
      collaborations: [{ invitation: 1, acceptance: 2 }],
    });
    expect(inputs[4].operatorDirections).toEqual(s.redirects);
    expect(inputs[4].board[2].post.artifact.text).toContain("[SEARCH;");
    expect(inputs[5].agenda.invitationsToYou).toEqual([]);
    expect(inputs[7].agenda.canInvite).toEqual([]);
    expect(inputs[7].agenda.collaborations).toHaveLength(2);
    expect(inputs[7]).not.toHaveProperty("truth");
    expect(() => snapshotOf({ ...s, charged: s.charged + 1 }, s.id)).toThrow();
  }, 20000);

  it("rejects invented peers, repeated or misdirected replies, mismatched ratios and extra authority", () => {
    const inputs: Turn[] = [
      { turn: 1, name: "James", post: first },
      { turn: 2, name: "Luca", post: second },
    ];
    const c: Context = {
      name: "James",
      responsibility: "hypothesis",
      brief,
      board: [],
      turn: 1,
      system: {},
      redirects: [],
      readings: [
        { window: "short", ratio: 1.2, seconds: 10, runs: [], verdict: "supported" },
      ],
    };
    for (const invalid of [
      base,
      post(),
      { ...first, salon: { ...first.salon, invite: "host" } },
      { ...first, name: "Elena" },
      { ...first, salon: { ...first.salon, permissions: ["execute"] } },
      { ...first, artifact: { kind: "diagram", text: "x", ratio: 1.21 } },
      { ...first, artifact: { kind: "poem", text: "x", ratio: 1.2 } },
      post({ question: "x", invite: "James" }),
      post({ question: "x", experiment: { test: "x", falsifier: " " } }),
      post({ question: "x".repeat(201) }),
      post({ question: "\u202e" }),
    ])
      expect(() => validatePost(invalid, c)).toThrow();
    expect(
      validatePost({ ...first, artifact: { kind: "diagram", text: "x", ratio: 1.2 } }, c),
    ).toBeTruthy();
    expect(() => validatePost(first, { ...c, remaining: 0 })).toThrow();
    const reply = post({ response: { turn: 1, choice: "accept" } });
    expect(() =>
      validatePost(reply, { ...c, turn: 3, name: "Jasmine", board: inputs }),
    ).toThrow();
    expect(() =>
      validatePost(reply, { ...c, turn: 6, name: "Luca", board: inputs }),
    ).toThrow();
    for (const mode of modes) {
      const legacy = { ...c, brief: { ...brief, mode } };
      expect(() => validatePost(first, legacy)).toThrow();
      expect(validatePost(base, legacy)).toEqual(base);
      expect(JSON.parse(prompt(legacy)[1]!.content)).not.toHaveProperty("agenda");
    }
  });

  it("returns the expired record when the operator asks for another turn after the deadline", async () => {
    const send = vi.fn(async () => Response.error());
    const handle = studioHandler(
      {
        RAIN_OPEN_STUDIO: "1",
        RAIN_MEETING_ENGINE: "model",
        RAIN_LLM_MODEL: model,
        RAIN_LLM_BASE_URL: "http://127.0.0.1:9811/v1",
      },
      send,
    );
    const origin = "http://localhost:5173";
    const call = async (body: object) =>
      (
        await handle(
          new Request(origin + "/api/rain/studio", {
            method: "POST",
            headers: { origin, "x-rain-studio": "1", "content-type": "application/json" },
            body: JSON.stringify(body),
          }),
          { clientKey: "127.0.0.1" },
        )
      ).json();
    const {
      scope: { key },
      digest,
    } = await call({ action: "review", brief });
    const opened = await call({
      action: "start",
      key,
      prefix: digest.slice(0, 8),
      reviewed: true,
    });
    const clock = vi
      .spyOn(performance, "now")
      .mockReturnValue(performance.now() + 181000);
    try {
      const last = await call({ action: "advance", key, expected: 0 });
      expect(snapshotOf(last, opened.id)).toMatchObject({
        phase: "expired",
        attempts: 0,
        experiments: 0,
        charged: 0,
      });
      expect(send).not.toHaveBeenCalled();
    } finally {
      clock.mockRestore();
    }
  });

  it("requires fresh approval, verifies cited run hashes and stops after a malformed contribution", async () => {
    const replies = [first, { ...second, run: true }];
    const send = vi.fn(async () =>
      Response.json({
        model,
        choices: [
          {
            finish_reason: "stop",
            message: {
              role: "assistant",
              content: JSON.stringify(replies.shift()),
            },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
      }),
    );
    const handle = studioHandler(
      {
        RAIN_OPEN_STUDIO: "1",
        RAIN_MEETING_ENGINE: "model",
        RAIN_LLM_MODEL: model,
        RAIN_LLM_BASE_URL: "http://127.0.0.1:9811/v1",
      },
      send,
    );
    const origin = "http://localhost:5173";
    const call = (cmd: object) =>
      handle(
        new Request(origin + "/api/rain/studio", {
          method: "POST",
          headers: { origin, "x-rain-studio": "1", "content-type": "application/json" },
          body: JSON.stringify(cmd),
        }),
        { clientKey: "127.0.0.1" },
      );
    const legacy = await (
      await call({ action: "review", brief: { ...brief, mode: "creative" } })
    ).json();
    const { scope, digest } = await (await call({ action: "review", brief })).json();
    expect(scope.policy).not.toBe(legacy.scope.policy);
    expect(sha256Json(scope)).toBe(digest);
    const key = scope.key;
    const activate = { action: "start", key, prefix: digest.slice(0, 8), reviewed: true };
    expect((await call({ ...activate, key: legacy.scope.key })).status).toBe(403);
    expect((await call(activate)).ok).toBe(true);
    expect((await call(activate)).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
    const current = await (await call({ action: "advance", key, expected: 0 })).json();
    expect(snapshotOf(current, current.id).board[0]!.post).toEqual(first);
    const events = JSON.parse(current.journal);
    const last = events.at(-1);
    last.data.reading = [];
    last.sha256 = recordDigest(last);
    expect(verifyChain(events, last.sha256)).toBe(true);
    expect(() =>
      snapshotOf({ ...current, journal: JSON.stringify(events) }, current.id),
    ).toThrow();
    const failed = await (await call({ action: "advance", key, expected: 1 })).json();
    expect(snapshotOf(failed, current.id)).toMatchObject({
      phase: "failed",
      attempts: 2,
      experiments: 2,
      board: current.board,
    });
    expect((await call({ action: "advance", key, expected: 2 })).ok).toBe(false);
    expect(send).toHaveBeenCalledTimes(2);
  }, 20000);
});
