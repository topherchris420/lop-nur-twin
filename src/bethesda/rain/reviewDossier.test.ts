import { describe, it, expect } from "vitest";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import { IndependentRound, reviewIndependent } from "../../rain/curiosity/independent";
import {
  bulletin,
  prepareReview,
  oppose,
  proposeProgram,
  contextFromJournal,
  palimpsestQuestion,
} from "./reviewDossier";
import { nodes } from "./evidencePilot";
import {
  planReplication,
  runPrimary,
  runBlind,
  stageComparison,
  unblind,
} from "./blindReplication";

const context = {
  schema: "rain-studio-context/v1",
  proposal: "a".repeat(64),
  decision: "b".repeat(64),
  context:
    "Reviewed context only. Reported result (conflicting). Matched observations differed. Dissent. Controls unresolved.",
};
const study = (
  id = "2b7b4032-a581-46f8-9c12-fcea2d9f9b67",
  question = palimpsestQuestion,
) => {
  const brief = {
    id,
    question,
    memory: contextFromJournal(JSON.stringify(context)),
    reading: nodes[0]!.id,
    allowModel: false,
  };
  const round = new IndependentRound(brief, {
    operator: "human",
    confirmed: true,
    digest: reviewIndependent(brief).digest,
  });
  for (const seat of PERSPECTIVES)
    round.submit(seat, {
      conclusion: seat + " private response",
      falsifier: "Failure to reproduce",
      attribution: "human",
      model: null,
    });
  const reveal = round.reveal();
  const challenge = oppose(
    reveal,
    "Jasmine",
    "Boundary condition artifact",
    "Hold the boundary fixed",
  );
  return { reveal, challenge };
};
const approve = (target: { digest: string }, operator = "Test.Custodian") => ({
  operator,
  reviewed: true,
  typedPrefix: target.digest.slice(0, 8),
});

describe("independent research handoffs", () => {
  it("preserves approved references without allowing imported authority", () => {
    const text = JSON.stringify(context);
    for (const invalid of [
      // Insert a second top-level key into an otherwise valid JSON object.
      '{"context":"other",' + text.slice(1),
      JSON.stringify({ ...context, run: true }),
      JSON.stringify({ ...context, context: "approved" }),
      JSON.stringify({ ...context, decision: context.decision.slice(1) }),
    ])
      expect(() => contextFromJournal(invalid)).toThrow();
    const { reveal } = study();
    expect(reveal.brief.memory?.text).toContain(context.decision);
    const proposal = proposeProgram(
      reveal.brief,
      "exploratory",
      4,
      "Define control\nDocument dissent",
    );
    expect(proposal).toEqual({
      schema: "rain-program/v1",
      question: reveal.question,
      track: "exploratory",
      hours: 4,
      milestones: ["Define control", "Document dissent"],
      memory: { proposal: context.proposal, decision: context.decision },
    });
    for (const invalid of ["Test\nTest", "Test\n\nInvalid", "", "a".repeat(181)])
      expect(() => proposeProgram(reveal.brief, "focused", 1, invalid)).toThrow();
    expect(() => proposeProgram(reveal.brief, "focused", 1.5, "Test")).toThrow();
  });
  it("keeps a private dissent record, exports only a bounded journal summary and refuses a replaced objection", () => {
    const { reveal, challenge } = study(undefined, "Synthetic discussion");
    const draft = prepareReview(
      reveal,
      challenge,
      null,
      "Inconclusive",
      "Control absent",
    );
    expect(
      draft.authorizes_execution || draft.publicationApproved || draft.scientificEvidence,
    ).toBe(false);
    expect(draft.summary).toMatchObject({
      prior: context.proposal,
      round: reveal.digest,
      outcome: "unreplicated",
      dissent: "Control absent",
    });
    expect(draft.summary.sources).toContain(challenge.digest);
    expect(bulletin(draft)).toContain("Jasmine private response");
    expect(JSON.stringify(draft.summary)).not.toContain("private response");
    expect(JSON.stringify(draft.summary)).not.toContain(context.context);
    expect(() =>
      prepareReview(
        reveal,
        { ...challenge, seat: "James" },
        null,
        "Result",
        "No dissent",
      ),
    ).toThrow();
    for (const bad of ["", "a\nb", "a\tb", "a".repeat(401)])
      expect(() => prepareReview(reveal, challenge, null, "Result", bad)).toThrow();
  });
  it("links only the reviewed comparison to the exact four readings and keeps the journal out of the blind task", () => {
    const { reveal, challenge } = study();
    const plan = planReplication(120, 130, reveal.brief.id, reveal.digest);
    const primary = runPrimary(plan, approve(plan));
    expect(JSON.stringify(primary.task)).not.toContain(context.proposal);
    const repeat = runBlind(primary.task, approve(primary.task, "Test.Peer"));
    const request = stageComparison(primary, JSON.stringify(repeat));
    const report = unblind(request, approve(request));
    const draft = prepareReview(
      reveal,
      challenge,
      report,
      "Reported only",
      "More controls needed",
    );
    expect(draft.summary.outcome).toBe(report.outcome);
    expect(draft.summary.sources).toContain(report.digest);
    expect(bulletin(draft)).toContain(report.digest);
    const other = study(undefined, "Another question");
    expect(() =>
      prepareReview(other.reveal, other.challenge, report, "Result", "Unresolved"),
    ).toThrow();
    expect(() =>
      prepareReview(
        reveal,
        challenge,
        { ...report, primaryExcess: 0.6 },
        "Result",
        "Unresolved",
      ),
    ).toThrow();
  });
});
