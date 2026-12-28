import type { RecordKnowability } from "./evidence.js";

/** Shared cutoff rule for a trusted record or its exported availability.
 * A null query selects the current ledger. An undated external record
 * cannot be positioned on a historical timeline.
 */
export function availableBy(
  availability: RecordKnowability,
  asOf: string | null,
): boolean {
  if (asOf === null || availability.kind === "model-internal") return true;
  if (availability.kind === "undated") return false;
  return availability.date <= asOf;
}
