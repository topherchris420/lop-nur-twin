import { sha256Json } from "../../rain/sha256.js";
import { attackMethod, attackStudy, type AttackStudy } from "./attackStudy";
import { episode, evidence, archiveIntact } from "./commons";

export const predictions = ["Lower", "Same", "Higher", "Unsure"] as const;
export type Prediction = (typeof predictions)[number];

export function worksheetScope(index: number, prediction: Prediction) {
  if (
    !Number.isInteger(index) ||
    !episode.held_out[index] ||
    !predictions.includes(prediction) ||
    !archiveIntact(episode)
  )
    throw new Error("Worksheet unavailable");
  const { system_id, oscillator } = episode.held_out[index];
  return {
    index,
    system_id,
    oscillator,
    prediction,
    schema: "rain-analytic-worksheet/v1",
    source: evidence.sha256,
    method: attackMethod,
  };
}

type Scope = ReturnType<typeof worksheetScope>;
export type Sheet = {
  scope: Scope;
  reviewed: string;
  answer: AttackStudy | null;
  sha256: string;
};

// This worksheet evaluates one mathematical expression. It has no connection
// to the host executor, the model, experiment grants or the claim registry.
export function calculateSheet(
  index: number,
  prediction: Prediction,
  reviewed: string,
  prior: Sheet[],
): Sheet {
  const scope = worksheetScope(index, prediction);
  if (prior.some((s) => s.scope.index === index) || sha256Json(scope) !== reviewed)
    throw new Error("Review the worksheet before calculating");
  let answer: AttackStudy | null;
  try {
    answer = attackStudy(index);
    sha256Json(answer); // Refuse non-finite values even in intermediate rows.
  } catch {
    answer = null;
  }
  const record = { scope, reviewed, answer };
  return { ...record, sha256: sha256Json(record) };
}

export function reading(r: AttackStudy) {
  const direction = r.shift > 0 ? "Higher" : r.shift < 0 ? "Lower" : "Same";
  const limits = [
    !r.stable && "A grid winner changed when sampling doubled.",
    [r.early, r.late, r.continuous].some((p) => p.nearTie) &&
      "At least one runner-up is within 0.1% of its peak.",
    [r.early, r.late, r.continuous].some((p) => p.edge) &&
      "A peak lies on the grid boundary. The maximum may lie outside it.",
    r.phaseSensitive && "Changing the drive phase changes the late winner.",
  ].filter((s): s is string => !!s);
  return { direction, limits };
}
