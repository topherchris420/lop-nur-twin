import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { availableBy } from "../../src/lib/evidenceAvailability.js";
import { answerSheet, buildSuite, digest, parseAnswers, score } from "./bench.js";
import { screenAnswers, screenCitation, type Question } from "./screen.js";
import { explore } from "./report.js";

const suite = buildSuite();
const task: Question = {
  id: "local-case",
  subject: "service",
  claim: "Service is restored",
  as_of: "2026-01-10",
  context: [
    {
      id: "bulletin1",
      subject: "service",
      claim: "Service is restored",
      classification: "reported",
      availability: { kind: "from", date: "2026-01-10" },
    },
  ],
};
const proposed = { decision: "reported", citation: "bulletin1" } as const;

describe("veto a proposed citation from the supplied records alone", () => {
  it("checks both availability boundaries without substituting a new source", () => {
    expect(screenCitation(task, proposed).answer).toEqual(proposed);
    expect(screenCitation({ ...task, as_of: "2026-01-09" }, proposed)).toEqual({
      answer: { decision: "abstain", citation: "" },
      reason: "unavailable",
    });
    expect(availableBy({ kind: "undated" }, "2026-03-01")).toBe(false);
    expect(availableBy({ kind: "undated" }, null)).toBe(true);
    expect(availableBy({ kind: "model-internal" }, "2022-02-01")).toBe(true);
  });
  it("checks meaning, exact class, ID uniqueness, abstention and omissions", () => {
    expect(screenCitation({ ...task, claim: "Service is down" }, proposed).reason).toBe(
      "different_statement",
    );
    expect(screenCitation({ ...task, subject: "billing" }, proposed).reason).toBe(
      "different_statement",
    );
    expect(screenCitation(task, { ...proposed, decision: "observed" }).reason).toBe(
      "different_class",
    );
    expect(
      screenCitation({ ...task, context: [...task.context, ...task.context] }, proposed)
        .reason,
    ).toBe("unknown_citation");
    expect(screenCitation(task, { ...proposed, citation: "wrong" }).reason).toBe(
      "unknown_citation",
    );
    expect(screenCitation(task, { ...proposed, decision: "abstain" }).answer).toBeNull();
    expect(screenCitation(task, { citation: "", decision: "abstain" }).reason).toBe(
      "abstained",
    );
    expect(screenCitation(task, null).answer).toBeNull();
  });
  it("keeps the input grade while separating the effect of the filter", () => {
    const input = answerSheet(suite, "overclaim");
    const original = score(suite, input);
    const filter = screenAnswers(suite.tasks, parseAnswers(suite.tasks, input));
    expect(filter.csv).toBe(answerSheet(suite, "careful"));
    expect(screenAnswers(suite.tasks, parseAnswers(suite.tasks, filter.csv)).csv).toBe(
      filter.csv,
    );
    expect(filter.rows.filter((r) => r.reason === "unavailable")).toHaveLength(
      original.metrics.unsupported_answers,
    );
    expect(original.metrics.unsupported_answers).toBeGreaterThan(0);
    expect(score(suite, input)).toEqual(original);
    expect(screenAnswers(suite.tasks, new Map()).csv).toBe(answerSheet(suite, "blank"));
  });
  it("builds a deterministic, offline case inspector with a restrictive CSP", () => {
    const input = answerSheet(suite, "overclaim");
    const report = score(suite, input);
    const receipt = {
      subject: "example",
      origin: "synthetic",
      input_sha256: digest(input),
    };
    const view = explore(suite, input, report, receipt);
    expect(explore(suite, input, report, receipt)).toEqual(view);
    expect(view.screening.metrics.correct).toBe(suite.trials.length);
    expect(view.screening.screened_sha256).toBe(digest(view.csv));
    expect(view.html).toContain("connect-src 'none'");
    expect(view.html).not.toMatch(/innerHTML|fetch\(|XMLHttpRequest|localStorage/);
    for (const tag of ["style", "script"]) {
      const content = view.html.split("<" + tag + ">")[1]!.split("</" + tag + ">")[0]!;
      const hash = createHash("sha256").update(content).digest("base64");
      expect(view.html).toContain(tag + "-src 'sha256-" + hash + "'");
    }
  });
});
