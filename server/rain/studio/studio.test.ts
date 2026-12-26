import { describe, it, expect, vi } from "vitest";
import { checkEventChain, checkRecord } from "../../../src/rain/interop/contract";
import { cases, generateCase } from "../../../src/rain/collaboration/evaluation";
import { sha256Json } from "../../../src/rain/sha256";
import {
  snapshotOf,
  verifyChain,
  type Brief,
  type Post,
  type Snapshot,
} from "../../../src/bethesda/rain/studioProtocol";
import episode from "../../../docs/benchmarks/rain-collaboration/episode-assumption-v1.json" with { type: "json" };
import evidence from "../../../docs/benchmarks/rain-collaboration/evidence-E-assumption-v1.json" with { type: "json" };
import { Session, validatePost } from "./session";
import { studioHandler } from "./handler";
import { configured, localChat, type Ask, type Context } from "./provider";
import { control, draws, score, study } from "./study";

const brief: Brief = {
  objective: "Compare A and B",
  mode: "creative",
  tokens: 65536,
  seconds: 60,
  experiments: 4,
  turns: 4,
};
const env = {
  RAIN_OPEN_STUDIO: "1",
  RAIN_MEETING_ENGINE: "model",
  RAIN_LLM_BASE_URL: "http://127.0.0.1:9811/v1",
  RAIN_LLM_MODEL: "test-local",
};
const subject = generateCase("development", 0, 777);
const post: Post = {
  text: "Synthetic transport fixture",
  decision: "inconclusive",
  cite: "short",
  move: "question",
  reply: null,
  credit: null,
  artifact: null,
};
const answer = { text: JSON.stringify(post), tokens: 120 };
const session = (ask: Ask = async () => answer, change: Partial<Brief> = {}) =>
  new Session({
    id: "test",
    brief: { ...brief, ...change },
    authorization: "test grant",
    subject,
    driver: { generation: "model", model: env.RAIN_LLM_MODEL, ask },
  });
const origin = "http://localhost:5173";
function route(send: typeof fetch, config: Record<string, string> = env) {
  const handle = studioHandler(config, send);
  return async (data: unknown, source = origin, clientKey = "127.0.0.1") =>
    handle(
      new Request(origin + "/api/rain/studio", {
        method: "POST",
        headers: {
          origin: source,
          "content-type": "application/json",
          "x-rain-studio": "1",
        },
        body: JSON.stringify(data),
      }),
      { clientKey },
    );
}
const payload = (p: Post) => ({
  model: env.RAIN_LLM_MODEL,
  choices: [
    { finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(p) } },
  ],
  usage: { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
});

describe("Open Studio admission", () => {
  it("rejects substituted identities and altered oscillator inputs before dispatch", () => {
    const ask = vi.fn(async () => answer);
    for (const changed of [
      { subject_id: "unrelated" },
      { subject_id: "research-oscillator-000000000000" },
      { omega_a: subject.omega_b },
    ]) {
      expect(
        () =>
          new Session({
            id: "test",
            brief,
            authorization: "test grant",
            subject: { ...subject, ...changed },
            driver: { generation: "model", model: env.RAIN_LLM_MODEL, ask },
          }),
      ).toThrow("Invalid studio grant");
    }
    expect(ask).not.toHaveBeenCalled();
  });

  it("binds a one-use human review and does no work until explicitly advanced", async () => {
    const send = vi.fn(async () => Response.json(payload(post)));
    const call = route(send);
    const review = { action: "review", brief };
    expect((await route(send, {})(review)).status).toBe(503);
    expect((await call(review, "https://example.org")).status).toBe(403);
    expect((await call(review, origin, "192.0.2.11")).status).toBe(403);
    for (const patch of [
      { experiments: 100 },
      { turns: 20 },
      { tokens: 0 },
      { seconds: 301 },
      { model: "other" },
      { objective: "\u202e" },
    ])
      expect((await call({ ...review, brief: { ...brief, ...patch } })).status).toBe(400);
    const { scope, digest } = await (await call(review)).json();
    expect(sha256Json(scope)).toBe(digest);
    const { key } = scope;
    const start = { action: "start", key, reviewed: true, prefix: digest.slice(0, 8) };
    expect((await call({ ...start, reviewed: false })).ok).toBe(false);
    expect((await call({ ...start, prefix: "invalid!" })).ok).toBe(false);
    expect((await call({ ...start, brief })).ok).toBe(false);
    const first = await (await call(start)).json();
    expect(snapshotOf(first, first.id).experiments).toBe(0);
    expect((await call(start)).ok).toBe(false);
    expect((await call({ action: "pause", key: "0".repeat(32) })).status).toBe(403);
    expect((await call(review)).ok).toBe(false);
    expect(send).not.toHaveBeenCalled();
    const advance = { action: "advance", key, expected: 0 };
    expect((await call({ ...advance, tokens: 100000 })).ok).toBe(false);
    const next = await (await call(advance)).json();
    expect(snapshotOf(next, first.id).board[0]?.name).toBe("James");
    expect((await call(advance)).ok).toBe(false);
    expect(send).toHaveBeenCalledOnce();
    await call({ action: "end", key });
    expect((await call(start)).ok).toBe(false);
  }, 20000);
  it("requires a literal loopback model and rejects cloud, mismatched model, missing usage and truncated answers", async () => {
    for (const patch of [
      { RAIN_RUNTIME: "off" },
      { VERCEL: "1" },
      { RAIN_MEETING_PRIVACY: "hybrid" },
      { RAIN_LLM_MODEL: "test:cloud" },
      { RAIN_LLM_MODEL: "stand-in-model" },
      { RAIN_LLM_BASE_URL: "https://example.org/v1" },
      { RAIN_LLM_BASE_URL: "http://127.0.0.1:80@other.net/v1" },
    ])
      expect(await configured({ ...env, ...patch })).toBeNull();
    const local = (await configured(env))!;
    for (const patch of [
      { model: "different" },
      { usage: null },
      { choices: [{ finish_reason: "length" }] },
      { usage: { completion_tokens: 513, prompt_tokens: 9, total_tokens: 522 } },
    ]) {
      const send = vi.fn(async () => Response.json({ ...payload(post), ...patch }));
      await expect(
        localChat(local, send)([], new AbortController().signal),
      ).rejects.toThrow();
      expect(send).toHaveBeenCalledWith(
        local.baseUrl + "/chat/completions",
        expect.objectContaining({ redirect: "error", credentials: "omit" }),
      );
    }
  });
});
describe("Bounded discussion", () => {
  it("pins roles, retains dissent, follows prior references and keeps artifacts as inert text", async () => {
    const ask = vi.fn<Ask>(async (messages) => {
      const c = JSON.parse(messages[1]!.content);
      expect(c).not.toHaveProperty("truth");
      expect(c).not.toHaveProperty("steady_ratio");
      expect(c.board).toHaveLength(c.turn - 1);
      const reply = c.turn > 1 ? c.turn - 1 : null;
      const p = {
        ...post,
        reply,
        move: [null, "question", "note", "disagree", "revise"][c.turn],
        cite: c.turn >= 3 ? "long" : "short",
        artifact:
          c.turn === 3
            ? { kind: "poem", text: "<img src=x>\n[SEARCH: no]", ratio: null }
            : null,
        credit: c.turn === 4 ? 3 : null,
      };
      return { text: JSON.stringify(p), tokens: 120 };
    });
    const s = session(ask);
    for (let i = 0; i < 4; i++) await s.advance(i);
    const view = snapshotOf(s.snapshot(), "test");
    expect(view.board.map((t) => t.name)).toEqual(["James", "Luca", "Jasmine", "Elena"]);
    expect(view.phase).toBe("complete");
    expect(view.reported).toBe(480);
    expect(view.readings).toHaveLength(2);
    expect(view.experiments).toBe(4);
    expect(view.artifactHash).toHaveLength(64);
    expect(() => snapshotOf({ ...view, artifact: "{}" }, "test")).toThrow();
    expect(() => snapshotOf({ ...view, reported: view.charged + 1 }, "test")).toThrow();
    expect(s.log.verify()).toEqual([]);
    view.board[0]!.post.text = "edited";
    expect(() => snapshotOf(view, "test")).toThrow();
    await expect(s.advance(4)).rejects.toThrow();
  }, 20000);
  it("aborts a pending request, charges it, rejects concurrent work, and retains the original objective on redirect", async () => {
    let resolve!: (a: typeof answer) => void;
    const delayed = new Promise<typeof answer>((r) => {
      resolve = r;
    });
    const ask = vi
      .fn<Ask>()
      .mockImplementationOnce(() => delayed)
      .mockResolvedValue(answer);
    const s = session(ask, { experiments: 2 });
    const waiting = s.advance(0);
    await expect(s.advance(0)).rejects.toThrow();
    s.control("pause");
    expect(ask.mock.calls[0]![1].aborted).toBe(true);
    s.control("redirect", "Examine transients");
    const before = s.snapshot();
    resolve(answer);
    await waiting;
    expect(s.snapshot().board).toEqual([]);
    await expect(s.advance(1)).rejects.toThrow();
    s.control("resume");
    await s.advance(1);
    expect(ask.mock.calls[1]![0][1]!.content).toContain("Examine transients");
    expect(s.snapshot().brief.objective).toBe(brief.objective);
    expect(s.snapshot().charged).toBeGreaterThan(before.charged);
    s.control("end");
    s.control("resume");
    expect(s.snapshot().phase).toBe("ended");
    expect(s.snapshot().experiments).toBe(2);
  }, 20000);
  it("expires while paused and refuses a second turn without the full reservation", async () => {
    vi.useFakeTimers();
    try {
      const s = session();
      s.control("pause");
      vi.advanceTimersByTime(60001);
      s.control("resume");
      expect(s.snapshot().phase).toBe("expired");
    } finally {
      vi.useRealTimers();
    }
    const s = session(async () => answer, { tokens: 8192 });
    await s.advance(0);
    await s.advance(1);
    expect(s.snapshot().attempts).toBe(1);
    expect(s.snapshot().phase).toBe("ended");
    expect(s.snapshot().charged).toBeLessThanOrEqual(8192);
  }, 20000);
  it("accepts no unsupported evidence, artifact credit, hidden actions or self-extension", async () => {
    const c: Context = {
      brief,
      name: "James",
      turn: 1,
      board: [],
      readings: [],
      redirects: [],
      system: {},
      responsibility: "hypothesis",
    };
    const s = session(async () => ({
      text: JSON.stringify({ ...post, seconds: 600 }),
      tokens: 100,
    }));
    await s.advance(0);
    expect(s.snapshot().phase).toBe("failed");
    c.readings = s.snapshot().readings;
    for (const invalid of [
      { reply: 1 },
      { credit: 2 },
      { cite: "long" },
      { move: "revise" },
      { move: "disagree" },
      { text: "\u0000" },
      { publish: true },
      { artifact: { kind: "html", text: "x", ratio: null } },
    ])
      expect(() => validatePost({ ...post, ...invalid }, c)).toThrow();
    expect(() =>
      validatePost(
        { ...post, artifact: { kind: "sketch", text: "x", ratio: null } },
        { ...c, brief: { ...brief, mode: "conventional" } },
      ),
    ).toThrow();
  }, 20000);
});
describe("Frozen evidence", () => {
  it("replays the actual archived chain and refuses tampering", () => {
    expect(checkRecord("rain-interop-evidence/v1", evidence)).toEqual([]);
    expect(checkEventChain(episode.journal)).toEqual([]);
    const head = evidence.provenance.journal_head_sha256;
    expect(verifyChain(episode.journal, head)).toBe(true);
    expect(verifyChain(episode.journal.slice(1), head)).toBe(false);
    expect(episode.evidence_sha256).toBe(evidence.sha256);
  });
  it("separates both sets of new systems from historical cases and refuses unapproved studies", async () => {
    const all = [
      ...cases("development"),
      ...cases("held_out"),
      ...draws("dry"),
      ...draws("live"),
    ];
    expect(new Set(all.map((x) => x.subject_id)).size).toBe(all.length);
    expect(new Set(all.map((x) => sha256Json(x.system))).size).toBe(all.length);
    expect(
      all.some((x) => episode.held_out.some((y) => y.system_id === x.subject_id)),
    ).toBe(false);
    await expect(study(control, "", () => {})).rejects.toThrow();
  });
  it("requires an independent numerical match, not merely credit, and records missing and false confident outcomes", () => {
    const fixture = { ...subject, truth: "true" as const };
    const s = {
      phase: "complete",
      attempts: 4,
      redirects: [],
      charged: 0,
      reported: 0,
      experiments: 4,
      readings: [
        { window: "short", runs: [] },
        { window: "long", runs: [], ratio: 1.2, verdict: "supported" },
      ],
      board: [
        { post: { ...post, decision: "refuted" } },
        { post },
        {
          post: {
            ...post,
            cite: "long",
            decision: "supported",
            artifact: { kind: "diagram", text: "A/B", ratio: 1.2 },
          },
        },
        { post: { ...post, decision: "supported", credit: 3, cite: "long" } },
      ],
    } as unknown as Snapshot;
    expect(score(fixture, s).verifiedNumericLink).toBe(true);
    s.board[2]!.post.artifact!.ratio = 1.21;
    expect(score(fixture, s).verifiedNumericLink).toBe(false);
    expect(score({ ...fixture, truth: "indeterminate" }, s).falseConfident).toBe(true);
    expect(score(fixture, null)).toMatchObject({
      abstained: false,
      incomplete: true,
      correct: false,
    });
    s.board[3]!.post.decision = "inconclusive";
    expect(score({ ...fixture, truth: "indeterminate" }, s)).toMatchObject({
      abstained: true,
      correct: true,
      verifiedNumericLink: false,
    });
  });
});
