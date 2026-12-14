import { describe, expect, it } from "vitest";
import { subjectDrawState } from "./drawState";
import { DEFAULT_EVIDENCE_MODE } from "./evidenceMode";
import { getStructure } from "./layout";
import {
  GUIDE_STEPS,
  GUIDE_SUBJECT_ID,
  availableGuideSteps,
  guideRewindDate,
} from "./onboarding";
import { TEMPORAL_SNAPSHOT_DATES } from "./temporal";

describe("the guide's example comes from the model", () => {
  it("names a structure the layout holds", () => {
    expect(getStructure(GUIDE_SUBJECT_ID)).toBeDefined();
  });

  it("rewinds to a date at which the subject really is an outline", () => {
    const date = guideRewindDate();
    expect(date).not.toBeNull();
    expect(TEMPORAL_SNAPSHOT_DATES).toContain(date);
    expect(subjectDrawState(GUIDE_SUBJECT_ID, date, DEFAULT_EVIDENCE_MODE)).toBe("ghost");
    expect(subjectDrawState(GUIDE_SUBJECT_ID, null, DEFAULT_EVIDENCE_MODE)).toBe("solid");
  });

  it("picks the latest such date, the one nearest the evidence", () => {
    const date = guideRewindDate()!;
    const later = TEMPORAL_SNAPSHOT_DATES.slice(
      TEMPORAL_SNAPSHOT_DATES.indexOf(date) + 1,
    );
    for (const d of later) {
      expect(subjectDrawState(GUIDE_SUBJECT_ID, d, DEFAULT_EVIDENCE_MODE)).not.toBe(
        "ghost",
      );
    }
  });

  it("shows every step today, and drops the steps a missing subject cannot support", () => {
    expect(availableGuideSteps()).toEqual([...GUIDE_STEPS]);
    expect(availableGuideSteps("no-such-structure")).toEqual(["welcome", "lens", "next"]);
    expect(guideRewindDate("no-such-structure")).toBeNull();
  });
});
