import { afterEach, describe, expect, it, vi } from "vitest";
import {
  focalPartner,
  roundOrder,
  snapshotOf,
  teamSnapshotOf,
  type Post,
  type Turn,
} from "../../../src/bethesda/rain/studioProtocol.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { checkedReport } from "../../../src/bethesda/rain/teamReport.js";
import { generateCase } from "../../../src/rain/collaboration/evaluation.js";
import { checkInventory } from "./commonsScope.js";
import { calibrationScope } from "./commonsStudy.js";
import {
  interaction,
  comparisonSlip,
  pairResults,
  runTeams,
  teamOrder,
  type TeamRow,
} from "./institutionStudy.js";
import * as study from "./institutionScope.js";
import { readingCopy, reconcile, type Copy } from "./institutionReview.js";
import { Session } from "./session.js";
import plan from "./institution-study-v3.json" with { type: "json" };

// Small development fixtures only. No reserved draws or provider.
const fixtures = [
  generateCase("development", 321, 24001),
  generateCase("development", 322, 24002),
];
const commit = "a".repeat(40);
const dry = study.scriptedScope(commit);
function fixtureInventory() {
  return vi.spyOn(study, "teamInventory").mockReturnValue(checkInventory([], fixtures));
}
async function exercise() {
  fixtureInventory();
  const rows: TeamRow[] = [];
  const report = await runTeams(
    sha256Json(dry),
    (e) => {
      if ("result" in e) rows.push(e);
    },
    { kind: "scripted", scope: dry, signal: new AbortController().signal },
  );
  return { rows, report };
}
afterEach(() => {
  vi.restoreAllMocks();
});

describe("temporary teams under a matched grant", () => {
  it("pins prior settings, balances order, and checks the grant before drawing", async () => {
    expect(sha256Json(plan)).toBe(study.protocol);
    expect(plan.commons).toBe(calibrationScope().protocol);
    expect(dry.limits).toEqual({
      arms: 48,
      attempts: 384,
      seconds: 8640,
      runs: 192,
      reserved: 6291456,
    });
    expect(teamOrder(0)).toEqual(["fixed", "flexible"]);
    expect(teamOrder(1)).toEqual(["flexible", "fixed"]);
    const changed = structuredClone(dry);
    changed.commons.brief.tokens++;
    expect(() => study.teamInventory(changed, sha256Json(changed))).toThrow("Review");
    const draw = fixtureInventory(),
      emit = vi.fn();
    await expect(
      runTeams(sha256Json(changed), emit, {
        kind: "scripted",
        scope: dry,
        signal: new AbortController().signal,
      }),
    ).rejects.toThrow("Review");
    expect(draw).not.toHaveBeenCalled();
    expect(emit).not.toHaveBeenCalled();
  });
  it("respects refusal, ignored offers, and the independence of the fourth seat", () => {
    const board = ["James", "Luca", "Jasmine", "Elena"].map((name, i) => ({
      name,
      turn: i + 1,
      post: {
        salon: {
          invite: i === 0 ? "Jasmine" : null,
          response: i === 2 ? { turn: 1, choice: "accept" } : null,
        },
      },
    })) as Turn[];
    expect(focalPartner(board)).toBe("Jasmine");
    expect(roundOrder(board, "flexible")).toEqual(["Jasmine", "James", "Luca", "Elena"]);
    expect(roundOrder(board, "fixed")).toEqual(["James", "Luca", "Jasmine", "Elena"]);
    const invitation = board[0]!.post.salon!,
      reply = board[2]!.post.salon!;
    reply.response!.choice = "decline";
    expect(roundOrder(board, "flexible")).toEqual(roundOrder(board));
    reply.response = null;
    expect(focalPartner(board)).toBeNull();
    invitation.invite = "Elena";
    board[3]!.post.salon!.response = { turn: 1, choice: "accept" };
    expect(focalPartner(board)).toBeNull();
  });
  it("runs both policies on identical receipts, preserving errors, overhead and losses", async () => {
    const { rows, report } = await exercise();
    expect(report).toMatchObject({
      matched: 2,
      mismatch: 0,
      humanReviews: null,
      stopped: null,
    });
    expect(rows.map((r) => r.mode)).toEqual(["fixed", "flexible", "flexible", "fixed"]);
    for (const { snapshot: s, result, mode } of rows) {
      expect(result).toMatchObject({
        attempts: 8,
        verifiedRuns: 4,
        reserved: 0,
        reported: 0,
        artifacts: 1,
        focalPair: true,
        reassigned: mode === "flexible",
      });
      expect(result.bytes).toBeGreaterThan(0);
      expect(s!.board.at(-1)?.name).toBe("Elena");
      expect(() => snapshotOf(s, s!.id)).toThrow();
      expect(teamSnapshotOf(s, s!.id, "scripted", mode)).toEqual(s);
      expect(() =>
        teamSnapshotOf(s, s!.id, "scripted", mode === "fixed" ? "flexible" : "fixed"),
      ).toThrow();
    }
    const [a, b] = rows;
    expect(a!.snapshot!.board.slice(0, 4)).toEqual(b!.snapshot!.board.slice(0, 4));
    const good = { ...a!.result, supported: true },
      bad = { ...b!.result, supported: false };
    expect(pairResults([good, bad], [bad, good]).outcomes.supported).toEqual({
      fixedOnly: [0],
      flexibleOnly: [1],
      ties: 0,
    });
    expect(pairResults([good], [{ ...bad, evidence: null }]).matched).toBe(0);
    const s = a!.snapshot!;
    s.board[0]!.post.decision = "refuted";
    const critic = s.board[2]!.post;
    Object.assign(critic, {
      move: "disagree",
      reply: 1,
      decision: "supported",
      cite: "long",
    });
    s.board[7]!.post.decision = "supported";
    expect(interaction("true", s, true).usefulDisagreement).toBe(true);
    expect(interaction("true", s, false).usefulDisagreement).toBe(false);
    critic.cite = "short";
    expect(interaction("true", s, true).usefulDisagreement).toBe(false);
  }, 30000);
  it("never replaces a failed assignment", async () => {
    const run = vi
      .spyOn(Session.prototype, "advance")
      .mockImplementationOnce(async function (this: Session) {
        this.control("end");
      });
    const { report, rows } = await exercise();
    expect(run).toHaveBeenCalledOnce();
    expect(report.matched).toBe(0);
    expect(rows.map((r) => r.result.phase)).toEqual(["ended", "unrun", "unrun", "unrun"]);
    expect(report.fixed).toMatchObject({ incomplete: 2, falsePerDecided: null });
  });
  it("keeps a manual gate on every live turn, masks the contrast and stops on a redirect", async () => {
    fixtureInventory();
    const review = () =>
      study.teamLiveReview(
        {
          RAIN_OPEN_STUDIO: "1",
          RAIN_MEETING_ENGINE: "model",
          RAIN_MEETING_PRIVACY: "local",
          RAIN_LLM_MODEL: "fixture-only",
          RAIN_LLM_BASE_URL: "http://127.0.0.1:9811/v1",
        },
        commit,
        Object.fromEntries(
          ["weights", "tokenizer", "template", "runtime", "settings", "hardware"].map(
            (k) => [k, "b".repeat(64)],
          ),
        ),
      );
    const messages: string[] = [];
    const send = vi.fn<typeof fetch>(async (_url, init) => {
      const body = JSON.parse(String(init!.body));
      const { turn, roundSeats } = JSON.parse(body.messages[1].content);
      messages.push(body.messages[1].content);
      const post: Post = {
        move: "note",
        text: "A reading",
        cite: turn > 2 ? "long" : "short",
        decision: "inconclusive",
        reply: null,
        credit: null,
        artifact: null,
        salon: {
          question: turn === 1 ? "What moves?" : null,
          invite: turn === 1 ? "Jasmine" : null,
          response: turn === 3 ? { turn: 1, choice: "accept" } : null,
          experiment: null,
        },
      };
      if (messages.length === 13) expect(roundSeats[0]).toBe("Jasmine");
      return Response.json({
        model: body.model,
        choices: [
          {
            finish_reason: "stop",
            message: { role: "assistant", content: JSON.stringify(post) },
          },
        ],
        usage: { prompt_tokens: 100, completion_tokens: 30, total_tokens: 130 },
      });
    });
    let steps = 0;
    const result = await runTeams(sha256Json(await review()), () => {}, {
      kind: "model",
      op: {
        signal: new AbortController().signal,
        review,
        send,
        step: async () => (++steps === 15 ? "redirect" : "advance"),
      },
    });
    expect(result.stopped).toBe("Redirect");
    expect(send).toHaveBeenCalledTimes(14);
    expect(messages.slice(0, 4)).toEqual(messages.slice(8, 12));
    expect(messages.join("")).not.toMatch(
      /\b(fixed|flexible|seed|truth|steady_ratio|formation)\b/,
    );
    expect(result.flexible).toMatchObject({ incomplete: 2, attempts: 6, reported: 780 });
  }, 30000);
});

function reviewed(copy: Copy, reader: string, credit: boolean) {
  const packet = structuredClone(copy.packet);
  for (const { form, turns } of packet.items) {
    Object.assign(form, { likelyUnmasked: false, why: "Fixture blind" });
    for (const row of form.audits) Object.assign(row, { reviewed: true });
    if (credit)
      Object.assign(form.audits[1]!, {
        items: [
          {
            quote: turns[1]!.text,
            window: "short",
            judgment: "supported",
            reason: "Fixture",
            calculation: "Fixture calculation",
          },
        ],
      });
    Object.assign(form.explanation!, {
      fidelity: 1,
      checkingProcedure: 1,
      mapping: 1,
      limitations: 0,
      reason: "Fixture rating",
    });
  }
  return { ...packet, reader };
}
it("pairs independent exact items, keeps dissent and missing ratings, refuses invalid copies", async () => {
  const { rows } = await exercise();
  const a = readingCopy(rows, "fixture", 1),
    b = readingCopy(rows, "fixture", 2);
  expect(JSON.stringify(a.packet.items)).not.toMatch(
    /James|Luca|Jasmine|Elena|flexible|fixed|teams-dry|truth|journal|seed/,
  );
  const x = reviewed(a, "Ada", true),
    y = reviewed(b, "Lin", false);
  expect(reconcile(a, x, b, y)).toMatchObject({
    fixed: { supportedDiscoveries: 0, missing: 22 },
    quality: { fixed: 3, flexible: 3 },
  });
  expect(reconcile(a, x, b, reviewed(b, "Lin", true)).discoveries.matched).toBe(2);
  const blank = { ...b.packet, reader: "Lin" };
  expect(reconcile(a, x, b, blank)).toMatchObject({
    fixed: { supportedDiscoveries: null },
    quality: { difference: null },
  });
  expect(() => reconcile(a, x, b, { ...y, reader: "ADA" })).toThrow("separate");
  expect(() => reconcile(a, x, b, x)).toThrow();
  const tampered = structuredClone(y);
  tampered.items[0]!.turns[0]!.text = "changed";
  expect(() => reconcile(a, x, b, tampered)).toThrow("Changed");
  const otherVisit = structuredClone(rows);
  otherVisit[0]!.snapshot!.board[0]!.post.text = "A different visit";
  const alternate = readingCopy(otherVisit, "fixture", 2);
  expect(() => reconcile(a, x, alternate, reviewed(alternate, "Lin", false))).toThrow(
    "Mismatched",
  );
  const partial = structuredClone(rows);
  partial[0]!.result.evidence = null;
  const c = readingCopy(partial, "fixture", 1),
    d = readingCopy(partial, "fixture", 2);
  const report = reconcile(c, reviewed(c, "Ada", true), d, reviewed(d, "Lin", true));
  expect(report.assignments[0]).toMatchObject({ discovery: null, explanation: null });
  expect(report.fixed.readers[0]).toMatchObject({
    artifactCount: 2,
    meanArtifactScore: null,
  });
  Object.assign(x.items[0]!.form.audits[1]!.items[0]!, { quote: "Invented" });
  expect(() => reconcile(a, x, b, y)).toThrow("quotation");
}, 30000);

it("projects every assignment without the key or prompt and refuses altered summaries", async () => {
  const { rows } = await exercise();
  const fixtures = Array.from({ length: plan.pairs }, (_, i) =>
    rows.slice(0, 2).map((r) => ({ ...r, i })),
  ).flat();
  expect(() => comparisonSlip(rows, dry)).toThrow();
  const safe = comparisonSlip(fixtures, dry);
  expect(safe.pairs).toHaveLength(24);
  expect(safe.pairs[0]!.matched).toBe(true);
  expect(JSON.stringify(safe)).not.toMatch(
    /James|Luca|Jasmine|Elena|truth|journal|seed|subject|sessions|approval/,
  );
  expect(checkedReport(JSON.parse(JSON.stringify(safe)))).toEqual(safe);
  const { sha256, ...body } = safe;
  expect(sha256Json(body)).toEqual(sha256);
  const changed = structuredClone(body);
  changed.pairs[1]!.fixed.bytes++;
  expect(() => checkedReport({ ...changed, sha256 })).toThrow();
  for (const edit of [
    { reassigned: true },
    { disagreements: 9 },
    { falsePosts: 9 },
    { bytes: 0 },
    { falseFinal: true, supported: false, abstained: false, falsePosts: 0 },
    { regression: true, supported: true, abstained: false },
    { supported: true, usefulDisagreement: true, disagreements: 1, falsePosts: 0 },
    { incomplete: true },
    { reserved: 1 },
    { supported: true, abstained: true },
    { extra: "text" },
  ]) {
    const lie = structuredClone(body);
    Object.assign(lie.pairs[0]!.fixed, edit);
    expect(() => checkedReport({ ...lie, sha256: sha256Json(lie) })).toThrow();
  }
  const short = { ...body, pairs: body.pairs.slice(1) };
  expect(() => checkedReport({ ...short, sha256: sha256Json(short) })).toThrow();
}, 30000);
