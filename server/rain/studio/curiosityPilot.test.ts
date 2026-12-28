import { describe, it, expect } from "vitest";
import { assignments } from "../../../src/rain/curiosity/comparison.js";
import { fixtureBackend } from "../../../src/rain/curiosity/trial.js";
import type { Adapter } from "../../../src/rain/curiosity/protocol.js";
import { MatchedPilot } from "./curiosityPilot.js";

const fixture = (): Adapter => ({
  backend: fixtureBackend,
  open: () => ({
    generate: async (request) => {
      const { turn } = JSON.parse(request.context);
      return {
        json: JSON.stringify(
          turn === 8
            ? { move: "answer", answer: "tie", text: "Constant choice fixture." }
            : { move: "pass", text: "No claim." },
        ),
        inputTokens: 0,
        outputTokens: 0,
      };
    },
  }),
});
const approve = (digest: string) => ({
  confirmed: true,
  digest,
  allowHosted: false,
  operator: "fixture" as const,
});
const key = "synthetic assignment masker";
describe("Fixed, separate Curiosity pilot", () => {
  it("rejects collisions, paid backends, substitutions and concurrent or repeated scopes", () => {
    const first = assignments(10, 12)[0]!;
    expect(() => new MatchedPilot(10, fixtureBackend, new Set([first.taskId]))).toThrow();
    expect(
      () => new MatchedPilot(10, { ...fixtureBackend, kind: "hosted" }, new Set()),
    ).toThrow();
    expect(
      () =>
        new MatchedPilot(
          10,
          { ...fixtureBackend, kind: "local", outputPerMillion: 1 },
          new Set(),
        ),
    ).toThrow();
    const p = new MatchedPilot(10, fixtureBackend, new Set());
    const a = approve(p.reviewNext().digest);
    expect(() =>
      p.start(a, { ...fixture(), backend: { ...fixtureBackend, model: "swapped" } }),
    ).toThrow();
    const s = p.start(a, fixture());
    expect(() => p.start(a, fixture())).toThrow();
    expect(() => p.record()).toThrow();
    expect(() => p.packets(key)).toThrow();
    s.stop();
    p.record();
    expect(() => p.start(a, fixture())).toThrow();
    p.stop();
    expect(() => p.reviewNext()).toThrow();
  });
  it("stops the active seat and preserves the missing assignments", () => {
    const p = new MatchedPilot(11, fixtureBackend, new Set());
    const s = p.start(approve(p.reviewNext().digest), fixture());
    p.stop();
    expect(s.snapshot().phase).toBe("stopped");
    expect(p.archive().records[0]!.outcome.status).toBe("stopped");
    const { report: r } = p.score(key, []);
    expect(r.rows.filter((row) => row.primary === null)).toHaveLength(23);
    expect(r.rows.every((row) => row.repeat === null)).toBe(true);
    expect(r.delta.accuracy).toBe(0);
    expect(r.delta.costMicros).toBeNull();
  });
  it("runs the entire schedule with fresh handles and a deliberately wrong repeatable control", async () => {
    const p = new MatchedPilot(12, fixtureBackend, new Set());
    const heads = new Set<string>(),
      ids = new Set<string>();
    for (let i = 0; i < 48; i++) {
      const { scope, digest } = p.reviewNext();
      ids.add(scope.brief.id);
      const s = p.start(approve(digest), fixture());
      expect(s.snapshot().board).toHaveLength(0);
      for (let j = 0; j < 8; j++) await s.advance();
      heads.add(p.record());
    }
    expect(heads.size).toBe(48);
    expect(ids.size).toBe(48);
    expect(p.archive().closed).toBe(true);
    expect(() => p.reviewNext()).toThrow();
    expect(p.packets(key)).toHaveLength(24);
    expect(() => p.packets("scripted calibration only")).toThrow();
    const result = p.score(key, []);
    expect(result.generation).toBe("scripted");
    expect(result.report.delta).toMatchObject({
      gains: 0,
      losses: 0,
      reviewedPairs: 0,
      repeatedPairs: 12,
    });
    for (const arm of [result.report.conventional, result.report.flexible])
      expect(arm).toMatchObject({
        correct: 4,
        reproducibility: 1,
        tokens: 0,
        costMicros: 0,
      });
  }, 30000);
});
