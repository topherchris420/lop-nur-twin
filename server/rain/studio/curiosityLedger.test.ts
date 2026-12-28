import { describe, expect, it } from "vitest";
import { CuriositySession } from "../../../src/rain/curiosity/session.js";
import {
  manual,
  review,
  readingFor,
  type Brief,
} from "../../../src/rain/curiosity/protocol.js";
import { assignments } from "../../../src/rain/curiosity/comparison.js";
import {
  exercise,
  exerciseAdapter,
  fixtureBackend,
  calibrate,
  trialBrief,
  trialOutcome,
} from "../../../src/rain/curiosity/trial.js";
import { nodes, passage, digest } from "../../../src/bethesda/rain/evidencePilot.js";
import { verifyChain } from "../../../src/bethesda/rain/studioProtocol.js";
import { reviewLedger } from "./curiosityLedger.js";
const brief: Brief = { ...exercise, reading: "miss", direction: "directed" };
function authorize(b = brief, scripted = false) {
  return new CuriositySession(
    b,
    {
      confirmed: true,
      operator: "human",
      digest: review(b, scripted ? fixtureBackend : manual).digest,
      allowHosted: false,
    },
    scripted ? exerciseAdapter() : undefined,
  );
}
describe("Curiosity notebook and read-only collaboration ledger", () => {
  it("binds 34 graph records to their actual excerpts and keeps qualifications outside the dependency search", () => {
    for (const n of nodes) {
      const r = readingFor(n.id)!;
      expect(r.graph).toBe(digest);
      for (const q of r.excerpts) expect(q.quote).toEqual(passage(q.key).quote);
    }
    const r = readingFor("miss")!;
    expect(r.inputs).toContainEqual({ id: "protocol", hops: 2 });
    expect(r.inputs.map((i) => i.id)).not.toContain("twelve");
    expect(r.standing).toBe("Negative result");
    expect(() => readingFor("unverified")).toThrow();
  });
  it("without an adapter there are no model or fixture turns, even on resume", async () => {
    const s = authorize();
    await expect(s.advance()).rejects.toThrow();
    s.pause();
    s.redirect("Test whether a different explanation is possible.");
    s.resume();
    expect(s.snapshot().board).toEqual([]);
    expect(s.snapshot().usage.attempts).toBe(0);
    s.contribute("James", {
      move: "proposal",
      text: "Check the tolerance independently.",
      cite: "miss",
      method: "Plot",
    });
    const chart = {
      kind: "diagram",
      title: "Coordinates",
      strokes: [
        [
          [0, 0],
          [1, 1],
        ],
      ],
      labels: [[1, 1, "sample"]],
    };
    s.contribute("Luca", {
      move: "note",
      text: "Illustration only.",
      reply: 1,
      artifact: chart,
    });
    s.contribute("Jasmine", {
      move: "challenge",
      text: "What if the rounding rule changes?",
      reply: 1,
    });
    s.contribute("Elena", { move: "question", text: "Which digits were preserved?" });
    chart.labels[0]![2] = "changed";
    s.stop();
    const n = s.snapshot();
    expect(JSON.stringify(n)).not.toContain("changed");
    expect(
      n.board.every(
        (m) => m.generation === "person" && m.initiative === "human-directed",
      ),
    ).toBe(true);
    expect(n.scope.brief.objective).toBe(brief.objective);
    expect(n.open).toEqual([3, 4]);
    const result = reviewLedger(n, n.head);
    expect(result.claims[0]).toMatchObject({
      standing: "contested",
      author: "person",
      evidence: [],
    });
    expect(result.objections[0]).toMatchObject({
      resolution: "open",
      resolved_by_run: null,
    });
    expect(() => s.contribute("Elena", { move: "pass", text: "late" })).toThrow();
    expect(s.snapshot()).toEqual(n);
  });
  it("does not elevate prose, unknown citations, unauthorized methods, invented roles or self-objections", () => {
    const s = authorize({ ...brief, arm: "conventional" });
    s.contribute("James", { move: "proposal", text: "Check." });
    for (const extra of [
      { reply: 2 },
      { move: "challenge", reply: 1 },
      { resolution: "verified" },
      { cite: "oscillator" },
      { method: "unavailable" },
      { move: "note", reply: 1, artifact: {} },
      { actor: "Elena" },
      { text: "\u202etest" },
      { model: "external" },
      { generation: "model" },
      { move: "answer", answer: "none" },
      { exec: "echo" },
    ]) {
      expect(() =>
        s.contribute("James", { move: "proposal", text: "Check.", ...extra }),
      ).toThrow();
    }
    expect(s.snapshot().board).toHaveLength(1);
    s.stop();
    const n = s.snapshot();
    expect(reviewLedger(n, n.head).claims[0]!.standing).toBe("proposed");
  });
  it("only the invited seat can accept or decline once", () => {
    const s = authorize();
    s.contribute("James", { move: "invite", text: "Check units?", invite: "Elena" });
    const answer = { move: "decline", reply: 1, text: "No." };
    expect(() => s.contribute("Luca", answer)).toThrow();
    s.contribute("Elena", answer);
    expect(() => s.contribute("Elena", answer)).toThrow();
    expect(s.snapshot().open).toEqual([]);
  });
  it("retains a scripted challenge and detects changed notebook views, receipts, chain and supplied head", async () => {
    const s = authorize(exercise, true);
    for (let i = 0; i < 8; i++) await s.advance();
    const n = s.snapshot();
    expect(n.phase).toBe("complete");
    expect(n.board.every((e) => e.generation === "scripted" && !e.post.artifact)).toBe(
      true,
    );
    expect(verifyChain(n.journal, n.head)).toBe(true);
    expect(reviewLedger(n, n.head).open).toEqual([1, 6, 8]);
    const head = n.head;
    for (const change of [
      () => {
        n.board[0]!.post.text = "tampered";
      },
      () => {
        n.usage.reportedTokens++;
      },
      () => {
        n.open.pop();
      },
      () => {
        n.journal[1]!.data.seat = "Elena";
      },
    ]) {
      Object.assign(n, s.snapshot());
      change();
      expect(() => reviewLedger(n, head)).toThrow();
    }
    expect(() => reviewLedger(s.snapshot(), "0".repeat(64))).toThrow();
  });
  it("replays the negative control in distinct arm and repeat sessions without injected art or unjustified scores", async () => {
    const { report, journals } = await calibrate(41);
    expect(journals).toHaveLength(24);
    expect(new Set(journals.map((j) => j.scope.brief.id)).size).toBe(24);
    for (const n of journals) {
      expect(reviewLedger(n, n.head).objections).toHaveLength(1);
      expect(n.board.some((e) => e.post.artifact)).toBe(false);
    }
    expect(report.conventional).toMatchObject({
      correct: 2,
      reproducibility: 1,
      originality: null,
      usefulness: null,
      tokens: 0,
    });
    expect(report.flexible.correct).toBe(2);
    expect(report.delta.accuracy).toBe(0);
  });
  it("binds assignment and repeat and keeps a redirected session out of the numerator", async () => {
    const a = assignments(8)[0]!,
      limits = { seconds: 180, turns: 8, tokens: 0, costMicros: 0 };
    const s = authorize(trialBrief(a, limits), true);
    expect(() => trialOutcome(a, limits, s)).toThrow();
    s.pause();
    s.redirect("Compare only the first two numbers.");
    s.resume();
    for (let i = 0; i < 8; i++) await s.advance();
    expect(trialOutcome(a, limits, s)).toMatchObject({ answer: null, status: "stopped" });
    expect(() => trialOutcome(a, limits, s, true)).toThrow();
    expect(() => trialOutcome({ ...a, objective: "Altered" }, limits, s)).toThrow();
  });
});
