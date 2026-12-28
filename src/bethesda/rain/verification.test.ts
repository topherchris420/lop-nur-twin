import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  checks,
  emptyChecks,
  emptyPairs,
  emptyPlan,
  freezePlan,
  review,
  syntheticChecks,
  syntheticPairs,
  syntheticPlan,
  type Observations,
} from "./verification";

const plan = freezePlan(syntheticPlan)!;
const allPass = (): Observations => {
  const result = emptyChecks();
  for (const { id } of checks)
    result[id] = {
      status: "pass",
      evidence: "Synthetic result, observed expected behavior",
    };
  return result;
};
describe("Offline verification desk", () => {
  it("requires a complete, distinct immutable plan", () => {
    expect(freezePlan(emptyPlan)).toBeNull();
    expect(
      freezePlan({ ...syntheticPlan, candidate: syntheticPlan.baseline }),
    ).toBeNull();
    for (const target of ["", "Infinity", "NaN", "0x10", "1e15", "90 ms"])
      expect(freezePlan({ ...syntheticPlan, target })).toBeNull();
    const draft = { ...syntheticPlan };
    const frozen = freezePlan(draft)!;
    draft.target = "0";
    expect(frozen.target).toBe("90");
    expect(Object.isFrozen(frozen)).toBe(true);
  });
  it("reports medians, retains all pairs, and blocks a failure despite improved numbers", () => {
    const result = review(
      plan,
      syntheticPairs(),
      true,
      syntheticChecks(),
      "Invented only",
      true,
    );
    expect(result.metric).toEqual({
      baselineMedian: 105,
      candidateMedian: 86,
      delta: -19,
      targetMet: true,
      improved: true,
      allPairsImproved: true,
    });
    expect(result.disposition).toBe("blocked");
    expect(result.provenance).toBe("synthetic-example");
    expect(result.checklist.find((r) => r.id === "failure")?.status).toBe("fail");
    expect(result.pairs).toEqual(syntheticPairs());
    expect(result.grantsAuthority).toBe(false);
    expect(result.scientificEvidence).toBe(false);
  });
  it("never interprets unmatched, invalid or missing readings as zero or success", () => {
    for (const [pairs, matched] of [
      [emptyPairs(), true],
      [syntheticPairs(), false],
      [syntheticPairs().slice(0, 2), true],
      [[{ before: "NaN", after: "0" }, ...syntheticPairs().slice(1)], true],
    ] as const) {
      const result = review(plan, [...pairs], matched, allPass(), "Limit", false);
      expect(result.metric).toBeNull();
      expect(result.disposition).toBe("incomplete");
    }
  });
  it("a target miss or a worsening repeat blocks even though all regressions were reported passed", () => {
    const missed = review(
      freezePlan({ ...syntheticPlan, target: "80" })!,
      syntheticPairs(),
      true,
      allPass(),
      "Limit",
      false,
    );
    expect(missed.metric?.targetMet).toBe(false);
    expect(missed.disposition).toBe("blocked");
    const pairs = syntheticPairs();
    pairs[0]!.after = "106";
    const mixed = review(plan, pairs, true, allPass(), "Limit", false);
    expect(mixed.metric?.targetMet).toBe(true);
    expect(mixed.metric?.allPairsImproved).toBe(false);
    expect(mixed.disposition).toBe("blocked");
  });
  it("supports a higher-is-better target and counts missing evidence as not run", () => {
    const high = freezePlan({ ...syntheticPlan, direction: "higher", target: "110" })!;
    const pairs = [
      { before: "100", after: "120" },
      { before: "101", after: "115" },
      { before: "102", after: "110" },
    ];
    const observations = allPass();
    observations.entry.evidence = "";
    const missing = review(high, pairs, true, observations, "Limit", false);
    expect(missing.metric?.targetMet).toBe(true);
    expect(missing.checklist.find((r) => r.id === "entry")?.status).toBe("not-run");
    expect(missing.disposition).toBe("incomplete");
    expect(review(high, pairs, true, allPass(), "", false).disposition).toBe(
      "incomplete",
    );
    const ready = review(high, pairs, true, allPass(), "No independent repeat", false);
    expect(ready.disposition).toBe("reported-ready-for-human-review");
    expect(ready.provenance).toBe("human-reported-unverified");
    expect(ready.grantsAuthority).toBe(false);
  });
  it("has no runtime, model, storage or execution dependencies", () => {
    for (const name of ["verification.ts", "VerificationWorkbench.tsx"]) {
      const source = readFileSync(new URL(name, import.meta.url), "utf8");
      expect(source).not.toMatch(
        /import\s*\(|fetch\s*\(|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|sendBeacon|process\.|eval\s*\(|new Function|node:|server\//,
      );
      expect([...source.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1])).toEqual(
        name === "verification.ts" ? [] : ["react", "./verification"],
      );
    }
  });
});
