import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as ScopeModule from "./commonsScope.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import type { Snapshot } from "../../../src/bethesda/rain/studioProtocol.js";
import { supervise, type Step } from "./commonsLive.js";
import { approvedInventory, checkInventory, liveReview } from "./commonsScope.js";
import * as evaluation from "../../../src/rain/collaboration/evaluation.js";
import { readerPacket } from "./commonsReview.js";
import { decisions } from "./commonsStudy.js";

// Never enter the reserved generator, even in the success test.
vi.mock("./commonsScope.js", async (importOriginal) => ({
  ...(await importOriginal<typeof ScopeModule>()),
  approvedInventory: vi.fn(),
}));
const fixtures = [
  evaluation.generateCase("development", 901, 281410),
  evaluation.generateCase("development", 902, 281411),
];
const env = {
  RAIN_OPEN_STUDIO: "1",
  RAIN_MEETING_ENGINE: "model",
  RAIN_MEETING_PRIVACY: "local",
  RAIN_LLM_MODEL: "fixture-only",
  RAIN_LLM_BASE_URL: "http://127.0.0.1:9811/v1",
};
const manifest = {
  weights: "a".repeat(64),
  tokenizer: "b".repeat(64),
  template: "c".repeat(64),
  settings: "d".repeat(64),
  hardware: "e".repeat(64),
  runtime: "f".repeat(64),
};
const commit = "1".repeat(40);
const review = () => liveReview(env, commit, manifest);
type RequestBody = {
  model: string;
  temperature: number;
  max_tokens: number;
  messages: { role: string; content: string }[];
};
function payload(req: RequestBody) {
  const data = JSON.parse(req.messages[1]!.content);
  const post = {
    move: "note",
    text: "fixture-" + (data.agenda ? "red" : "blue"),
    cite: data.turn < 3 ? "short" : "long",
    decision: "inconclusive",
    reply: null,
    credit: null,
    artifact: null,
    ...(data.agenda && {
      salon: {
        question: data.turn === 1 ? "How does the observation window matter?" : null,
        invite: null,
        response: null,
        experiment: null,
      },
    }),
  };
  return {
    model: req.model,
    choices: [
      {
        finish_reason: "stop",
        message: { role: "assistant", content: JSON.stringify(post) },
      },
    ],
    usage: { prompt_tokens: 90, completion_tokens: 10, total_tokens: 100 },
  };
}
type Entry = {
  i: number;
  mode: string;
  snapshot: Snapshot | null;
  result: Record<string, unknown>;
  deviation: string | null;
};
async function harness() {
  const controller = new AbortController();
  const requests: RequestBody[] = [];
  const rows: Entry[] = [];
  const entries: unknown[] = [];
  const step = vi.fn(
    async (_view: Step, _signal: AbortSignal): Promise<"advance" | "redirect" | "stop"> =>
      "advance",
  );
  const send = vi.fn<typeof fetch>(async (_url, init) => {
    const body = JSON.parse(String(init!.body));
    requests.push(body);
    return Response.json(payload(body));
  });
  const op = {
    signal: controller.signal,
    review: vi.fn(review),
    send,
    step,
    emit: (entry: unknown) => {
      entries.push(entry);
      if (entry && typeof entry === "object" && "result" in entry)
        rows.push(entry as Entry);
    },
  };
  const scope = await review();
  return {
    op,
    controller,
    step,
    send,
    requests,
    entries,
    rows,
    scope,
    run: () => supervise(sha256Json(scope), op),
  };
}
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("No network");
    }),
  );
  vi.mocked(approvedInventory).mockReturnValue(checkInventory([], fixtures));
});
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
describe("supervised v2 with synthetic transports only", () => {
  it("binds every limit and refuses stale approval, absent seals and nonlocal endpoints before drawing", async () => {
    const { scope, op, send, step } = await harness();
    expect(scope.limits).toEqual({
      arms: 32,
      attempts: 256,
      seconds: 5760,
      reserved: 4194304,
      runs: 128,
    });
    expect(approvedInventory).not.toHaveBeenCalled();
    for (const url of [
      "https://remote.invalid/v1",
      "http://127.0.0.1:99000/v1",
      "http://localhost:9811/v1",
    ])
      await expect(
        liveReview({ ...env, RAIN_LLM_BASE_URL: url }, commit, manifest),
      ).rejects.toThrow();
    await expect(
      liveReview(env, commit, { ...manifest, tokenizer: "" }),
    ).rejects.toThrow();
    await expect(
      supervise(sha256Json({ ...scope, commit: "0".repeat(40) }), op),
    ).rejects.toThrow();
    expect(approvedInventory).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
    expect(step).not.toHaveBeenCalled();
  });
  it("retains the whole assignment ledger if preflight fails before any session", async () => {
    const { run, send, entries, step } = await harness();
    vi.mocked(approvedInventory).mockImplementationOnce(() => {
      throw new Error("Repeated seed or rounded system");
    });
    await expect(run()).rejects.toThrow("Repeated");
    expect(entries[0]).toMatchObject({ assigned: 32 });
    const assignments = (entries[0] as { assignments: { status: string }[] }).assignments;
    expect(assignments).toHaveLength(32);
    expect(assignments.every((r) => r.status === "incomplete")).toBe(true);
    expect(entries.at(-1)).toMatchObject({
      preflightFailure: "Repeated seed or rounded system",
    });
    expect(step).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });
  it("checks all prior and new identities and reproduces rounded answers independently", () => {
    const [a, b] = [fixtures[0]!, fixtures[1]!];
    expect(() => checkInventory([a], [{ ...b, seed: a.seed }])).toThrow("Repeated");
    expect(() => checkInventory([{ system: a.system }], [a])).toThrow("Repeated");
    expect(() => checkInventory([], [a, { ...b, system: a.system }])).toThrow("Repeated");
    expect(() =>
      checkInventory([], [{ ...a, steady_ratio: a.steady_ratio + 0.01 }]),
    ).toThrow("reproduction");
  });
  it("requires a manual step for every isolated request, matches evidence and counterbalances", async () => {
    const { step, send, requests, rows, run } = await harness();
    step.mockImplementation(async (view) => {
      expect(send).toHaveBeenCalledTimes(step.mock.calls.length - 1);
      expect(view.board).toHaveLength(view.turn - 1);
      return "advance";
    });
    const result = await run();
    expect(result).toMatchObject({
      matched: 2,
      mismatch: 0,
      stopped: null,
      humanReviews: null,
    });
    expect(rows.map((r) => r.mode)).toEqual([
      "conventional",
      "salon",
      "salon",
      "conventional",
    ]);
    expect(step).toHaveBeenCalledTimes(32);
    for (const [n, req] of requests.entries()) {
      const t = (n % 8) + 1;
      const salon = rows[Math.floor(n / 8)]!.mode === "salon";
      expect(send.mock.calls[n]![0]).toBe(env.RAIN_LLM_BASE_URL + "/chat/completions");
      expect(send.mock.calls[n]![1]).toMatchObject({
        redirect: "error",
        credentials: "omit",
      });
      expect(req).toMatchObject({
        temperature: 0,
        max_tokens: 512,
        stream: false,
        model: env.RAIN_LLM_MODEL,
      });
      expect(req.messages.map((m) => m.role)).toEqual(["system", "user"]);
      const user = JSON.parse(req.messages[1]!.content);
      expect(Object.keys(user).sort()).toEqual(
        [
          "objective",
          "turn",
          "turns",
          "oscillator",
          "readings",
          "board",
          "operatorDirections",
          ...(salon ? ["agenda"] : []),
        ].sort(),
      );
      expect(user.board).toHaveLength(t - 1);
      expect(user.readings).toHaveLength(t < 3 ? 1 : 2);
      expect(JSON.stringify(req)).not.toMatch(
        /"truth"|steady_ratio|subject_id|case_id|record_sha256|"seed"/,
      );
      expect(JSON.stringify(req)).not.toContain(salon ? "fixture-blue" : "fixture-red");
    }
    for (const arm of [result.salon, result.conventional])
      expect(arm).toMatchObject({
        assigned: 2,
        abstained: 2,
        attempts: 16,
        verifiedRuns: 8,
        missingUsage: 0,
        reported: 1600,
        falsePerDecided: null,
      });
    for (const [index, { snapshot }] of rows.entries()) {
      const reserved = requests
        .slice(index * 8, index * 8 + 8)
        .reduce(
          (sum, r) => sum + Buffer.byteLength(JSON.stringify(r.messages)) + 1024,
          0,
        );
      expect(snapshot!.charged).toBe(reserved);
      expect(snapshot!.brief).toMatchObject({
        seconds: 180,
        tokens: 131072,
        turns: 8,
        experiments: 4,
      });
      expect(snapshot!.readings[0]!.seconds).toBe(10);
      const { system, omega_a, omega_b } = fixtures[Math.floor(index / 2)]!;
      expect(snapshot!.readings[1]!.seconds).toBeCloseTo(
        Math.max(
          (16 * system.mass) / system.damping,
          (40 * Math.PI) / Math.min(omega_a, omega_b),
        ),
        10,
      );
      expect(snapshot!.board.map((t) => t.name)).toEqual(
        Array(2).fill(["James", "Luca", "Jasmine", "Elena"]).flat(),
      );
    }
  }, 30000);
  it.each(["redirect", "stop"] as const)(
    "retains partial work on %s and marks every remaining assignment",
    async (action) => {
      const { step, send, rows, run } = await harness();
      step.mockResolvedValueOnce("advance").mockResolvedValueOnce(action);
      const report = await run();
      expect(send).toHaveBeenCalledOnce();
      expect(rows).toHaveLength(4);
      expect(rows[0]!.result).toMatchObject({
        incomplete: true,
        posts: 1,
        reported: 100,
        abstained: false,
      });
      expect(rows.slice(1).every((r) => r.snapshot === null)).toBe(true);
      expect(report.matched).toBe(0);
    },
  );
  it("does not dispatch after a seal change", async () => {
    const { op, step, send, rows, run, scope } = await harness();
    step.mockImplementationOnce(async () => {
      op.review.mockResolvedValue({ ...scope, commit: "2".repeat(40) });
      return "advance";
    });
    await run();
    expect(send).not.toHaveBeenCalled();
    expect(rows[0]?.deviation).toBe("Changed settings");
  });
  it("stops before dispatch if a verification run fails", async () => {
    const { run, rows, send } = await harness();
    vi.spyOn(evaluation, "compare").mockReturnValueOnce({ refused: "synthetic refusal" });
    await run();
    expect(send).not.toHaveBeenCalled();
    expect(rows[0]!.result).toMatchObject({
      incomplete: true,
      verifiedRuns: 0,
      experiments: 2,
      attempts: 0,
    });
    expect(rows.slice(1).every((r) => r.snapshot === null)).toBe(true);
  });
  it("keeps interrupted reservations and unknown usage", async () => {
    const { controller, send, rows, run } = await harness();
    send.mockImplementationOnce(async () => {
      controller.abort();
      throw new Error("aborted");
    });
    await run();
    expect(rows[0]!.result).toMatchObject({
      missingUsage: 1,
      attempts: 1,
      incomplete: true,
      experiments: 2,
    });
    expect(rows[0]!.snapshot!.charged).toBeGreaterThan(1024);
    expect(send).toHaveBeenCalledOnce();
  });
  it.each(["refusal", "invalid", "overrun", "wrong-model", "no-usage", "redirect"])(
    "fails closed on %s without retry",
    async (kind) => {
      const { send, rows, run } = await harness();
      send.mockImplementationOnce(async (_url, init) => {
        const body = payload(JSON.parse(String(init!.body)));
        if (kind === "redirect") return new Response(null, { status: 302 });
        if (kind === "refusal")
          Object.assign(body.choices[0]!.message, { refusal: "declined" });
        if (kind === "invalid") body.choices[0]!.message.content = "{}";
        if (kind === "overrun")
          body.usage = { prompt_tokens: 90, completion_tokens: 513, total_tokens: 603 };
        if (kind === "wrong-model") body.model = "other";
        return Response.json(kind === "no-usage" ? { ...body, usage: null } : body);
      });
      const report = await run();
      expect(send).toHaveBeenCalledOnce();
      expect(rows[0]!.result).toMatchObject({
        providerTokens:
          kind === "overrun" ? 603 : ["no-usage", "redirect"].includes(kind) ? 0 : 100,
        incomplete: true,
        posts: 0,
      });
      expect(report.salon).toMatchObject({ assigned: 2, incomplete: 2 });
    },
  );
  it("does not dispatch after the manual deadline", async () => {
    const { step, send, rows, run } = await harness();
    step.mockImplementationOnce(async () => {
      vi.spyOn(performance, "now").mockReturnValue(performance.now() + 181000);
      return "advance";
    });
    await run();
    expect(rows[0]?.deviation).toBe("Expired");
    expect(send).not.toHaveBeenCalled();
  });
  it("excludes a mismatch in numerical evidence and stops the next pair", async () => {
    const { run, send } = await harness();
    const original = evaluation.compare;
    let n = 0;
    vi.spyOn(evaluation, "compare").mockImplementation((...args) => {
      const r = original(...args);
      if (++n === 4 && "rms_ratio" in r && r.rms_ratio !== null) r.rms_ratio += 0.01;
      return r;
    });
    const result = await run();
    expect(result).toMatchObject({
      matched: 0,
      mismatch: 1,
      stopped: "Evidence mismatch",
    });
    expect(send).toHaveBeenCalledTimes(16);
  }, 30000);
  it("masks both explanations, credited artifacts and partial posts without imputing reviews", async () => {
    const { rows, run, step } = await harness();
    step.mockImplementation(async () =>
      step.mock.calls.length === 18 ? "stop" : "advance",
    );
    const report = await run();
    expect(report.humanReviews).toBeNull();
    const work = rows.flatMap((r) =>
      r.snapshot ? [{ subject: fixtures[r.i]!, snapshot: r.snapshot }] : [],
    );
    const board = work[1]!.snapshot.board;
    board[6]!.post.artifact = { kind: "poem", text: "James sees a curve.", ratio: null };
    board[7]!.post.credit = 7;
    const a = readerPacket(work, "first"),
      b = readerPacket(work, "second");
    expect(a.packet.items).toHaveLength(3);
    expect(a.packet.items.filter((x) => x.form.explanation)).toHaveLength(2);
    expect(
      a.packet.items.find((x) => x.form.artifacts.length)?.form.explanation,
    ).toMatchObject({ credited: 7, fidelity: null });
    expect(
      a.packet.items.find((x) => x.turns.length === 1)?.form.audits[0],
    ).toMatchObject({ reviewed: null });
    expect(JSON.stringify(a.packet.items)).not.toMatch(
      /James|Elena|Luca|Jasmine|commons-live|salon|conventional|fixture-only|truth|steady_ratio|seed|journal|model|authorization/,
    );
    expect(a.key).not.toEqual(b.key);
    expect(Object.values(a.key).sort()).toEqual(Object.values(b.key).sort());
    expect(board[6]!.post.artifact.text).toContain("James");
  }, 30000);
  it("keeps false directional posts and regressions even on negative examples", async () => {
    const { rows, run, step } = await harness();
    step.mockImplementation(async () =>
      step.mock.calls.length === 9 ? "stop" : "advance",
    );
    await run();
    const posts = rows[0]!.snapshot!.board.map((t) => t.post);
    posts[0]!.decision = "refuted";
    posts[7]!.decision = "supported";
    expect(decisions("true", posts, "supported")).toMatchObject({
      correction: true,
      falsePosts: 1,
    });
    expect(decisions("false", posts, "supported")).toMatchObject({
      regression: true,
      falseFinal: true,
      correction: false,
    });
    expect(decisions("indeterminate", posts, null)).toMatchObject({
      incomplete: true,
      falsePosts: 2,
      abstained: false,
    });
  });
});
