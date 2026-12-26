import { describe, expect, it, vi } from "vitest";
import type { Post } from "../../../src/bethesda/rain/studioProtocol.js";
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import {
  calibrate,
  calibrationCases,
  calibrationScope,
  decisions,
} from "./commonsStudy.js";
import { Session } from "./session.js";

const post = (decision: Post["decision"], cite: Post["cite"] = "long"): Post => ({
  decision,
  cite,
  move: "note",
  text: "Fixture",
  reply: null,
  credit: null,
  artifact: null,
});
const posts = [
  post("refuted", "short"),
  ...Array.from({ length: 7 }, () => post("supported")),
];

describe("Research commons pilot", () => {
  it("uses disjoint seeds, matched budgets and counterbalanced order", () => {
    const { plan, protocol } = calibrationScope();
    expect(sha256Json(plan)).toBe(protocol);
    expect(plan.brief).toMatchObject({
      turns: 8,
      tokens: 131072,
      experiments: 4,
      seconds: 180,
    });
    const cases = calibrationCases();
    expect(cases).toHaveLength(16);
    const seeds = cases.flatMap(({ subject, i, order }) => {
      expect(order).toEqual(
        i % 2 ? ["salon", "conventional"] : ["conventional", "salon"],
      );
      const seed = (split: string) =>
        parseInt(sha256(protocol + ":" + split + ":" + i).slice(0, 8), 16);
      expect(subject.seed).toBe(seed("dry"));
      return [subject.seed, seed("live")];
    });
    expect(new Set(seeds).size).toBe(32);
  });
  it("refuses a changed review before emitting or advancing, and retains every assignment after a stop", async () => {
    const advance = vi
      .spyOn(Session.prototype, "advance")
      .mockImplementationOnce(async function (this: Session) {
        this.control("end");
      });
    const emit = vi.fn();
    try {
      const scope = calibrationScope();
      scope.plan.brief.tokens++;
      await expect(calibrate(sha256Json(scope), emit)).rejects.toThrow("Review");
      expect(advance).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
      const report = await calibrate(sha256Json(calibrationScope()), emit);
      expect(advance).toHaveBeenCalledOnce();
      expect(emit).toHaveBeenCalledTimes(34);
      expect(emit.mock.calls[1]?.[0].result.phase).toBe("ended");
      expect(emit.mock.calls[2]?.[0].result.phase).toBe("unrun");
      for (const arm of [report.conventional, report.salon])
        expect(arm).toMatchObject({
          assigned: 16,
          incomplete: 16,
          correct: 0,
          decided: 0,
          abstained: 0,
          verifiedRuns: 0,
          correction: 0,
        });
      expect(report).toMatchObject({ matched: 0, humanReviews: null });
    } finally {
      advance.mockRestore();
    }
  });
  it("requires both independent direction and the cited long criterion for supported corrections", () => {
    expect(decisions("true", posts, "supported")).toMatchObject({
      correct: true,
      supported: true,
      correction: true,
      falsePosts: 1,
    });
    expect(decisions("true", posts, "refuted").correction).toBe(false);
    expect(
      decisions("true", [...posts.slice(0, -1), post("supported", "short")], "supported")
        .supported,
    ).toBe(false);
    expect(decisions("false", posts, "supported")).toMatchObject({
      correct: false,
      supported: false,
      regression: true,
      falseFinal: true,
      falsePosts: 7,
    });
  });
  it("keeps initial errors, abstentions, incomplete cases and errors inside the band distinct", () => {
    expect(decisions("true", posts.slice(0, 1), null)).toMatchObject({
      falsePosts: 1,
      incomplete: true,
      abstained: false,
      falseFinal: false,
    });
    expect(decisions("indeterminate", posts, "supported")).toMatchObject({
      falseFinal: true,
      falsePosts: 8,
      decided: true,
    });
    expect(
      decisions(
        "indeterminate",
        [...posts.slice(0, -1), post("inconclusive")],
        "inconclusive",
      ),
    ).toMatchObject({
      correct: true,
      supported: false,
      correction: false,
      abstained: true,
    });
  });
});
