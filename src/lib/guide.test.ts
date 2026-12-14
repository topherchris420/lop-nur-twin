import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  readGuideOutcome,
  shouldOfferGuide,
  writeGuideOutcome,
  type GuideOfferContext,
} from "./guide";

const KEY = "lop-nur-twin:test-guide:v1";

const firstVisit: GuideOfferContext = {
  tourParam: null,
  outcome: null,
  deepLinked: false,
  automated: false,
};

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
    expect(readGuideOutcome(KEY)).toBeNull();
    writeGuideOutcome(KEY, "dismissed");
    expect(items.get(KEY)).toBe("dismissed");
    expect(readGuideOutcome(KEY)).toBe("dismissed");
    items.set(KEY, "yes please");
    expect(readGuideOutcome(KEY)).toBeNull();
  });

  it("treats a store that throws as a first visit, and never throws itself", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new Error("blocked");
      },
    });
    expect(readGuideOutcome(KEY)).toBeNull();
    expect(() => writeGuideOutcome(KEY, "finished")).not.toThrow();
  });
});
