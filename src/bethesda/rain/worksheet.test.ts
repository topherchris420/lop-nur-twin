import { describe, expect, it } from "vitest";
import { sha256Json } from "../../rain/sha256";
import { calculateSheet, worksheetScope, reading, type Prediction } from "./worksheet";

describe("Private analytic worksheet", () => {
  it("binds the exact human prediction, method and system and refuses a second result for the same system", () => {
    const approval = sha256Json(worksheetScope(3, "Same"));
    expect(() => calculateSheet(2, "Same", approval, [])).toThrow();
    expect(() => calculateSheet(3, "Higher", approval, [])).toThrow();
    expect(() => worksheetScope(3, "Execute" as Prediction)).toThrow();
    const entry = calculateSheet(3, "Same", approval, []);
    const { sha256, ...body } = entry;
    expect(sha256Json(body)).toBe(sha256);
    expect(() => calculateSheet(3, "Same", approval, [entry])).toThrow();
    expect(reading(entry.answer!).direction).toBe("Same");
    expect(reading(entry.answer!).limits.join(" ")).toContain("drive phase");
  });
  it("reports a near tie, boundary and numerical disagreement even when the directional prediction fits", () => {
    const r = calculateSheet(
      1,
      "Higher",
      sha256Json(worksheetScope(1, "Higher")),
      [],
    ).answer!;
    expect(reading(r).direction).toBe("Higher");
    expect(reading(r).limits.join(" ")).toContain("runner-up");
    const limits = reading({
      ...r,
      stable: false,
      early: { ...r.early, edge: true },
    }).limits.join(" ");
    expect(limits).toContain("grid boundary");
    expect(limits).toContain("sampling doubled");
  });
});
