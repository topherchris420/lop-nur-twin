/** The classification layer must fail closed, including adversarial reclassification. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BINDINGS } from "./bindings";
import { check } from "./check";
import { PROFILES, REGISTER } from "./documents";
import { fileSha256, readText } from "./records";
import {
  ANNOTATIONS,
  BASELINE,
  VERIFICATION_JSON,
  VERIFICATION_MD,
  VERIFICATION_KINDS,
  entryVerification,
  verificationJson,
  verifyQuantities,
} from "./verification";
import { renderVerification } from "./verification-report";

const report = check(BINDINGS, PROFILES);
const verified = verifyQuantities(report);
const annotations = () =>
  JSON.parse(readFileSync(ANNOTATIONS, "utf8")) as {
    schema: string;
    annotations: {
      id: string;
      value: string;
      context: string;
      verification_kind?: string;
      category: string;
      reason: string;
      resolution_status: string;
      source_refs?: string[];
      unresolved_reason?: string;
      next_step?: string;
    }[];
    sources: { id: string; path: string; sha256: string; quote: string }[];
  };

describe("atomic claim verification", () => {
  it("classifies every occurrence without changing the numerical counting rule", () => {
    expect(verified.problems).toEqual([]);
    const register = report.documents.find((d) => d.path === REGISTER)!;
    expect(verified.quantities).toHaveLength(register.quantities);
    expect(new Set(verified.quantities.map((q) => q.id)).size).toBe(register.quantities);
    expect(verified.counts["script-derived"]).toBe(register.recomputed);
    expect(Object.values(verified.counts).reduce((sum, n) => sum + n, 0)).toBe(
      register.quantities,
    );
    expect(verified.entries).toHaveLength(25);
    expect(verified.entries.find((e) => e.id === "16")).toMatchObject({
      reported_outcome: "Mixed; two negatives",
      verification_kind: "external-source-locked",
      verification_kinds: ["script-derived", "external-source-locked"],
      unresolved_quantities: 3,
    });
  });

  it("gives every entry one scalar kind while retaining mixed evidence and outcomes", () => {
    expect(verified.schema).toBe("claim-verification/v2");
    for (const entry of verified.entries) {
      expect(typeof entry.verification_kind).toBe("string");
      expect(VERIFICATION_KINDS).toContain(entry.verification_kind);
      expect(entry.verification_scope).toContain("contextual identifiers");
      expect(entry.verification_reason.length).toBeGreaterThan(0);
    }
    expect(verified.entries_total).toBe(25);
    expect(verified.entry_counts).toEqual({
      "script-derived": 16,
      "external-source-locked": 9,
      "prose-only": 0,
    });
    expect(verified.entries.find((e) => e.id === "1")).toMatchObject({
      verification_kind: "external-source-locked",
      verification_kinds: ["script-derived", "external-source-locked", "prose-only"],
      unresolved_quantities: 10,
    });
    for (const id of ["15", "25"])
      expect(verified.entries.find((e) => e.id === id)).toMatchObject({
        verification_kind: "script-derived",
        verification_kinds: ["script-derived", "prose-only"],
      });
    expect(verified.entries.find((e) => e.id === "9")).toMatchObject({
      verification_kind: "script-derived",
      reported_outcome: "Negative",
    });
  });

  it("reserves an entry's prose-only kind for entirely contextual or narrative content", () => {
    const identifier = verified.quantities.find((q) => q.id === "15.q1")!;
    const computed = verified.quantities.find(
      (q) => q.verification_kind === "script-derived",
    )!;
    const locked = verified.quantities.find((q) => q.id === "16.q22")!;
    expect(entryVerification([identifier])).toMatchObject({
      verification_kind: "prose-only",
      verification_kinds: ["prose-only"],
    });
    expect(entryVerification([]).verification_kind).toBe("prose-only");
    expect(entryVerification([identifier, computed]).verification_kind).toBe(
      "script-derived",
    );
    expect(entryVerification([identifier, computed, locked]).verification_kind).toBe(
      "external-source-locked",
    );
    expect(verified.counts).toEqual({
      "script-derived": 309,
      "external-source-locked": 36,
      "prose-only": 4,
    });
    expect(verified.unresolved_quantities).toBe(29);
  });

  it("accounts for all 103 original gaps and keeps identifiers in the denominator", () => {
    expect(verified.initial_audit.occurrences).toHaveLength(103);
    expect(verified.initial_audit.now_script_derived).toBe(63);
    expect(
      verified.quantities
        .filter((q) => q.verification_kind === "prose-only")
        .map((q) => q.id),
    ).toEqual(["1.q1", "15.q1", "15.q2", "25.q26"]);
    expect(verified.quantities.find((q) => q.id === "16.q22")).toMatchObject({
      verification_kind: "external-source-locked",
      verification_status: "citation-locked",
      resolution_status: "unresolved",
    });
  });

  it("rejects a missing or unknown verification kind", () => {
    const missing = annotations();
    delete missing.annotations[0]!.verification_kind;
    expect(
      verifyQuantities(report, { annotations: missing }).problems.join("\n"),
    ).toMatch(/invalid verification_kind/);
    const invalid = annotations();
    invalid.annotations[0]!.verification_kind = "looks-right";
    expect(
      verifyQuantities(report, { annotations: invalid }).problems.join("\n"),
    ).toMatch(/invalid verification_kind/);
  });

  it("cannot turn unsupported empirical numbers into prose or call them script-derived", () => {
    for (const kind of ["prose-only", "script-derived"]) {
      const altered = annotations();
      altered.annotations[0]!.verification_kind = kind;
      altered.annotations[0]!.resolution_status = "not-applicable";
      expect(
        verifyQuantities(report, { annotations: altered }).problems.join("\n"),
      ).toMatch(
        /empirical claim cannot become prose-only|only successful bindings assign script-derived/,
      );
    }
  });

  it("rejects new quantities and removed annotations instead of silently classifying them", () => {
    const missing = annotations();
    missing.annotations.shift();
    expect(
      verifyQuantities(report, { annotations: missing }).problems.join("\n"),
    ).toMatch(/no verification_kind/);
    const changed = readText(REGISTER).replace(
      "## Weaknesses worth a better experiment",
      "Observed 987654 flies.\n\n## Weaknesses worth a better experiment",
    );
    const read = (path: string) => (path === REGISTER ? changed : readText(path));
    const extra = check(BINDINGS, PROFILES, read);
    expect(verifyQuantities(extra, { read }).problems.join("\n")).toMatch(
      /no verification_kind for 987654/,
    );
  });

  it("detects altered quantity context, duplicate IDs and stale annotations", () => {
    const altered = annotations();
    altered.annotations[0]!.context += " changed";
    expect(
      verifyQuantities(report, { annotations: altered }).problems.join("\n"),
    ).toMatch(/context drift/);
    const duplicate = annotations();
    duplicate.annotations.push(structuredClone(duplicate.annotations[0]!));
    expect(
      verifyQuantities(report, { annotations: duplicate }).problems.join("\n"),
    ).toMatch(/duplicate annotation/);
    const stale = annotations();
    stale.annotations.push({ ...stale.annotations[0]!, id: "3.q1" });
    expect(verifyQuantities(report, { annotations: stale }).problems.join("\n")).toMatch(
      /remove stale annotation/,
    );
  });

  it("fails on a changed checksum, missing source, or missing supporting quotation", () => {
    const source = annotations().sources[0]!;
    expect(
      verifyQuantities(report, {
        sha256: (path) => (path === source.path ? "0".repeat(64) : fileSha256(path)),
      }).problems.join("\n"),
    ).toMatch(/source checksum drift/);
    expect(
      verifyQuantities(report, {
        read: (path) => {
          if (path === source.path) throw new Error("missing fixture");
          return readText(path);
        },
      }).problems.join("\n"),
    ).toMatch(/source unavailable/);
    const altered = annotations();
    altered.sources[0]!.quote = "A sentence this source never contained.";
    expect(
      verifyQuantities(report, { annotations: altered }).problems.join("\n"),
    ).toMatch(/supporting quotation is missing/);
  });

  it("rejects self-citation, unsafe paths and incomplete unresolved reasons", () => {
    const self = annotations();
    self.sources[0]!.path = REGISTER;
    expect(verifyQuantities(report, { annotations: self }).problems.join("\n")).toMatch(
      /cannot cite its own/,
    );
    const outside = annotations();
    outside.sources[0]!.path = "../outside.md";
    expect(
      verifyQuantities(report, { annotations: outside }).problems.join("\n"),
    ).toMatch(/safe repository path/);
    const incomplete = annotations();
    delete incomplete.annotations[0]!.next_step;
    expect(
      verifyQuantities(report, { annotations: incomplete }).problems.join("\n"),
    ).toMatch(/reason and a concrete next step/);
  });

  it("does not let a valid classification hide a failed numerical binding", () => {
    const failed = structuredClone(report);
    const target = failed.results.find((r) => r.id === "16.plasticity-negative")!;
    target.ok = false;
    target.problem = "changed archived criterion";
    expect(verifyQuantities(failed).problems.join("\n")).toMatch(
      /failed binding 16.plasticity-negative/,
    );
  });

  it("keeps the original audit immutable and both generated formats current", () => {
    expect(
      verifyQuantities(report, {
        read: (path) => (path === BASELINE ? readText(path) + " " : readText(path)),
      }).problems.join("\n"),
    ).toMatch(/immutable initial coverage audit changed/);
    expect(readText(VERIFICATION_JSON)).toBe(verificationJson(verified));
    expect(readText(VERIFICATION_MD)).toBe(renderVerification(verified));
  });
});
