import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { subjectDrawState } from "./drawState";
import { DEFAULT_EVIDENCE_MODE } from "./evidenceMode";
import { getStructure } from "./layout";
import {
  GUIDE_STEPS,
  GUIDE_STORAGE_KEY,
  GUIDE_SUBJECT_ID,
  availableGuideSteps,
  guideRewindDate,
  readGuideOutcome,
  shouldOfferGuide,
  writeGuideOutcome,
  type GuideOfferContext,
} from "./onboarding";
import { TEMPORAL_SNAPSHOT_DATES } from "./temporal";

const firstVisit: GuideOfferContext = {
  tourParam: null,
  outcome: null,
  deepLinked: false,
  automated: false,
};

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

describe("when the guide is offered", () => {
  it("offers it on a first, undirected visit", () => {
    expect(shouldOfferGuide(firstVisit)).toBe(true);
  });

  it("does not offer it again once finished or dismissed", () => {
    expect(shouldOfferGuide({ ...firstVisit, outcome: "finished" })).toBe(false);
    expect(shouldOfferGuide({ ...firstVisit, outcome: "dismissed" })).toBe(false);
  });

  it("does not talk over a shared link or an automated browser", () => {
    expect(shouldOfferGuide({ ...firstVisit, deepLinked: true })).toBe(false);
    expect(shouldOfferGuide({ ...firstVisit, automated: true })).toBe(false);
  });

  it("lets ?tour= decide over everything else", () => {
    expect(
      shouldOfferGuide({
        tourParam: true,
        outcome: "dismissed",
        deepLinked: true,
        automated: true,
      }),
    ).toBe(true);
    expect(shouldOfferGuide({ ...firstVisit, tourParam: false })).toBe(false);
  });
});

describe("what the browser remembers", () => {
  let items: Map<string, string>;
  beforeEach(() => {
    items = new Map();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => void items.set(key, value),
      },
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("round-trips an outcome and ignores anything else in the key", () => {
    expect(readGuideOutcome()).toBeNull();
    writeGuideOutcome("dismissed");
    expect(items.get(GUIDE_STORAGE_KEY)).toBe("dismissed");
    expect(readGuideOutcome()).toBe("dismissed");
    items.set(GUIDE_STORAGE_KEY, "yes please");
    expect(readGuideOutcome()).toBeNull();
  });

  it("treats a store that throws as a first visit, and never throws itself", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("blocked");
      },
    });
    expect(readGuideOutcome()).toBeNull();
    expect(() => writeGuideOutcome("finished")).not.toThrow();
  });
});
