/** Citation veto using only one exported question and the proposed answer.
 * No expected answer, condition label, other question or source ledger is read.
 */
import { availableBy } from "../../src/lib/evidenceAvailability.js";
import type { Answer, Suite } from "./bench.js";

export type Question = Suite["tasks"]["cases"][number];
const abstain: Answer = Object.freeze({ decision: "abstain", citation: "" });

export function screenCitation(task: Question, answer: Answer | null) {
  if (!answer) return { reason: "missing", answer: null };
  if (answer.decision === "abstain") {
    return answer.citation
      ? { reason: "invalid_abstention", answer: null }
      : { reason: "abstained", answer };
  }
  const candidates = task.context.filter((record) => record.id === answer.citation);
  if (candidates.length !== 1) return { reason: "unknown_citation", answer: abstain };
  const selected = candidates[0]!;
  if (selected.subject !== task.subject || selected.claim !== task.claim)
    return { reason: "different_statement", answer: abstain };
  if (!availableBy(selected.availability, task.as_of))
    return { reason: "unavailable", answer: abstain };
  if (selected.classification !== answer.decision)
    return { reason: "different_class", answer: abstain };
  return { reason: "supported", answer };
}

export function screenAnswers(
  tasks: Suite["tasks"],
  answers: ReadonlyMap<string, Answer | null>,
) {
  const rows = tasks.cases.map((task) => {
    const answer = answers.get(task.id) ?? null;
    return { id: task.id, ...screenCitation(task, answer) };
  });
  const csv = [
    "case_id,decision,evidence_id",
    ...rows.map(({ id, answer }) =>
      [id, answer?.decision ?? "", answer?.citation ?? ""].join(","),
    ),
    "",
  ].join("\n");
  return { rows, csv };
}
