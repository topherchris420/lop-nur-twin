import { DEFAULT_EVIDENCE_MODE, type EvidenceMode } from "./evidenceMode";
import { subjectDrawState } from "./drawState";
import { getStructure } from "./layout";
import { TEMPORAL_SNAPSHOT_DATES } from "./temporal";

/**
 * The first-visit guide: one investigation, performed with the twin's own
 * controls, that teaches the three ideas the rest of the app assumes.
 *
 * 1. Every subject carries an evidence class, and the lens paints it.
 * 2. A claim opens to its sources and its uncertainty.
 * 3. A claim is knowable no earlier than its evidence, so rewinding the
 *    timeline outlines what was not yet established.
 *
 * It follows the first-visit loop in `docs/EXPERIENCE_DESIGN.md`: explore,
 * influence, discover, explore again. Nothing here decides evidence. The
 * guide's subject, its classification and its rewind date all come from the
 * ledger through `drawState.ts`, so the guide cannot describe a building the
 * model no longer holds or a date at which it is not actually outlined.
 */

/**
 * The guide's example: the building the README walks through. Its use is
 * interpreted from reporting of new utility buildings, and the timeline
 * outlines it before that reporting is public.
 */
export const GUIDE_SUBJECT_ID = "crew-block-a";

export type GuideStep = "welcome" | "lens" | "claim" | "timeline" | "next";

export const GUIDE_STEPS: readonly GuideStep[] = Object.freeze([
  "welcome",
  "lens",
  "claim",
  "timeline",
  "next",
]);

/** The steps a visitor is counted through: the welcome is an offer, not a step. */
export const GUIDE_COUNTED_STEPS: readonly GuideStep[] = GUIDE_STEPS.slice(1);

/**
 * The latest timeline date at which the subject is drawn as an outline while
 * it is solid today — the date nearest the present at which the public record
 * did not yet establish it. Null when no such date exists, in which case the
 * guide skips its timeline step rather than inventing one.
 */
export function guideRewindDate(
  subjectId: string = GUIDE_SUBJECT_ID,
  evidenceMode: EvidenceMode = DEFAULT_EVIDENCE_MODE,
): string | null {
  if (subjectDrawState(subjectId, null, evidenceMode) !== "solid") return null;
  for (let i = TEMPORAL_SNAPSHOT_DATES.length - 1; i >= 0; i--) {
    const date = TEMPORAL_SNAPSHOT_DATES[i];
    if (date !== undefined && subjectDrawState(subjectId, date, evidenceMode) === "ghost")
      return date;
  }
  return null;
}

/**
 * The steps this model can actually show. A step whose subject or date the
 * ledger no longer supports is left out, never faked.
 */
export function availableGuideSteps(
  subjectId: string = GUIDE_SUBJECT_ID,
  evidenceMode: EvidenceMode = DEFAULT_EVIDENCE_MODE,
): GuideStep[] {
  const hasSubject = getStructure(subjectId) !== undefined;
  const hasRewind = hasSubject && guideRewindDate(subjectId, evidenceMode) !== null;
  return GUIDE_STEPS.filter((step) => {
    if (step === "claim") return hasSubject;
    if (step === "timeline") return hasRewind;
    return true;
  });
}

/** This guide's versioned key; see `guide.ts`. */
export const GUIDE_STORAGE_KEY = "lop-nur-twin:first-visit-guide:v1";

/** Parameters that mean the visitor arrived to see something specific. */
export const PURPOSEFUL_PARAMS: readonly string[] = Object.freeze([
  "structure",
  "at",
  "eye",
  "look",
  "snapshot",
  "compare",
  "year",
  "lens",
  "uncertainty",
  "evidence",
]);
