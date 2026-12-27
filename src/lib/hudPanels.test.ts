import { describe, expect, it } from "vitest";
import { startsFolded } from "./hudPanels";

describe("whether the twin's panels start folded", () => {
  const plain = { snapshotDate: null, comparisonDate: null };

  it("folds them on a phone and leaves every other screen alone", () => {
    expect(startsFolded(true, plain)).toBe(true);
    expect(startsFolded(false, plain)).toBe(false);
  });

  it("keeps the timeline open for a link that carries a date", () => {
    expect(startsFolded(true, { ...plain, snapshotDate: "2021-01-01" })).toBe(false);
    expect(startsFolded(true, { ...plain, comparisonDate: "2021-01-01" })).toBe(false);
  });
});
