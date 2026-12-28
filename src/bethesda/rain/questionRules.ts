import type { Perspective } from "../../rain/meeting/perspectives";
import type { QuestionContext } from "./observatoryQuestions";

/** Each seat reads the same pinned passages independently, without seeing other replies. */
export function ruleQuestion(context: QuestionContext, seat: Perspective) {
  const { records, path, claimId, reason } = context;
  const [objection, target] = records;
  const chain = path.map((id) => {
    const record = records.find((r) => r.id === id);
    if (!record) throw new Error("Missing record on the claim path");
    return record;
  });
  const [claim, input] = chain;
  if (!objection || !target || claim?.id !== claimId || chain.at(-1) !== target)
    throw new Error("Incomplete contradiction context");

  const cites = [...new Set([objection, ...chain].map((r) => r.excerpts[0]!.key))];
  const propose = (question: string, rationale: string) => ({
    seat,
    question,
    rationale,
    cites,
  });

  switch (seat) {
    case "James":
      return propose(
        input
          ? `Which conclusions in “${claim.label}” have independent support if we set aside “${input.label}”?`
          : `What independent source, if any, supports “${claim.label}” after the reviewer identified “${objection.label}”?`,
        `${reason} The review calls this line of support into question. Other sources would need their own citations.`,
      );
    case "Jasmine": {
      // Use only values printed in the claim itself, never a reviewer's estimates.
      const figures = claim.excerpts[0]!.quote.match(/\d+(?:\.\d+)?%/g);
      if (figures?.length)
        return propose(
          `Which saved inputs, predictions and calculation logs produced the reported figures (${figures.join(", ")}) in “${claim.label}”?`,
          `The figures rely on “${input?.label ?? target.label}”. The original rows would let a reviewer trace each summary back to its inputs.`,
        );
      return propose(
        `Which archived draft and annotated source lines would let another reviewer reproduce the comparison between “${claim.label}” and “${objection.label}”?`,
        `The disputed passage is “${target.label}”. Matching draft versions would guard against comparing different revisions.`,
      );
    }
    case "Luca":
      return propose(
        input
          ? `Which later claims cite “${claim.label}”, and where does their reliance on “${target.label}” end?`
          : `Where does the manuscript first reuse “${claim.label}”, and which later statements explicitly depend on that passage?`,
        input
          ? `Follow ${chain.map((r) => r.label).join(" → ")}. Check each citation before extending the objection further.`
          : `“${objection.label}” addresses the claim directly. Nearby statements need a documented dependency before the objection extends to them.`,
      );
    case "Elena":
      return propose(
        `Has an author issued a correction to “${claim.label}” in response to “${objection.label}”, and which dated passage would verify its scope?`,
        `The claim is marked “${claim.status}”. A reviewer’s correction alone cannot establish which statements the authors have revised or withdrawn.`,
      );
  }
}
