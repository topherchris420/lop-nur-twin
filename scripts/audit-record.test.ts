import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { auditRecord } from "./audit-record";

it("only audits a sealed Bethesda record after native replay", () => {
  const text = readFileSync(
    "docs/benchmarks/rain-discovery-validation/records/BX-86501be0327e-Rmv1ugddl1.json",
    "utf8",
  );
  const source = JSON.parse(text);
  const report = auditRecord(text);
  expect(report.record_sha256).toBe(source.record_sha256);
  expect(report.horizons.at(-1)?.status).toBe(source.run.status);
  expect(report.plan.folds.map((fold) => fold.seed)).toEqual(source.definition.seeds);
  source.run.status = "failed";
  expect(() => auditRecord(JSON.stringify(source))).toThrow("digest");
});
