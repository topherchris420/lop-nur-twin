/**
 * Quantity-level provenance, independent of scientific outcome.
 *
 * Bindings are the sole authority for script-derived coverage. Annotations
 * explain only the remaining occurrences. Citation locks attest to bytes and
 * quoted context, never to the truth or completeness of the cited claim.
 */
import { createHash } from "node:crypto";
import type { Report } from "./check.js";
import { REGISTER } from "./documents.js";
import { normalise } from "./numerals.js";
import { fileSha256, readText } from "./records.js";

export const ANNOTATIONS = "scripts/claims/annotations.json";
export const BASELINE = "docs/claims/coverage-baseline.json";
export const VERIFICATION_JSON = "docs/claims/verification.json";
export const VERIFICATION_MD = "docs/claims/verification.md";
/** The initial audit is a receipt, not a file --write may refresh. */
const BASELINE_SHA256 =
  "de3f8c44df43fb3bef16cea6ab7e0b6f68a5aefc377e7df3453de373a9efd854";

export const VERIFICATION_KINDS = [
  "script-derived",
  "external-source-locked",
  "prose-only",
] as const;
export type VerificationKind = (typeof VERIFICATION_KINDS)[number];
type Resolution = "resolved" | "unresolved" | "not-applicable";
interface SourceLock {
  id: string;
  path: string;
  sha256: string;
  quote: string;
}
interface Annotation {
  id: string;
  value: string;
  context: string;
  verification_kind: "external-source-locked" | "prose-only";
  category: string;
  reason: string;
  resolution_status: Resolution;
  source_refs?: string[];
  unresolved_reason?: string;
  next_step?: string;
}
interface AnnotationFile {
  schema: string;
  annotations: Annotation[];
  sources: SourceLock[];
}
interface BaselineOccurrence {
  id: string;
  section: string;
  value: string;
  context: string;
}
interface BaselineFile {
  schema: string;
  base_commit: string;
  document: string;
  document_sha256: string;
  bindings_report_sha256: string;
  quantities: number;
  recomputed: number;
  unrecomputed: number;
  occurrences: BaselineOccurrence[];
}
export interface VerifiedQuantity {
  id: string;
  section: string;
  value: string;
  context: string;
  verification_kind: VerificationKind;
  verification_status: "record-agreement" | "citation-locked" | "context-only";
  resolution_status: Resolution;
  bindings: string[];
  source_refs: string[];
  reason: string;
  unresolved_reason?: string;
  next_step?: string;
}
/** Classify an entry from validated quantities, without letting identifiers lower its kind. */
export function entryVerification(quantities: readonly VerifiedQuantity[]) {
  const verification_kind: VerificationKind = quantities.some(
    (q) => q.verification_kind === "external-source-locked",
  )
    ? "external-source-locked"
    : quantities.some((q) => q.verification_kind === "script-derived")
      ? "script-derived"
      : "prose-only";
  const reasons: Record<VerificationKind, string> = {
    "script-derived":
      "Every numeric result, parameter and threshold is recomputed by successful bindings. Contextual identifiers do not change this entry classification.",
    "external-source-locked":
      "At least one numeric result, parameter or threshold is citation-locked rather than recomputed. Other quantities may be script-derived. Read each quantity's resolution status; a citation lock does not establish support.",
    "prose-only":
      "The entry has only contextual identifiers or narrative text, with no numeric result, parameter or threshold to recompute.",
  };
  return {
    verification_kind,
    verification_kinds: VERIFICATION_KINDS.filter((kind) =>
      quantities.some((q) => q.verification_kind === kind),
    ),
    verification_scope:
      "Numeric results, parameters and thresholds. Validated contextual identifiers remain in the occurrence counts and verification_kinds, but do not determine this scalar entry kind. Narrative interpretation and reported outcome remain separate.",
    verification_reason: reasons[verification_kind],
  };
}

const emptyCounts = (): Record<VerificationKind, number> => ({
  "script-derived": 0,
  "external-source-locked": 0,
  "prose-only": 0,
});
const count = (qs: readonly Pick<VerifiedQuantity, "verification_kind">[]) => {
  const counts = emptyCounts();
  for (const q of qs) counts[q.verification_kind]++;
  return counts;
};
const nonempty = (v: unknown): v is string =>
  typeof v === "string" && v.trim().length > 0;
const repositoryPath = (p: string) =>
  p.length > 0 &&
  !p.startsWith("/") &&
  !p.includes("\\") &&
  !p.split("/").some((s) => s === ".." || s === "." || s === "");

/** Narrow semantic exceptions to the unchanged numeral counter, not an empirical escape hatch. */
function isIdentifier(a: Annotation): boolean {
  switch (a.category) {
    case "issue-id":
      return /^\d+$/.test(a.value) && a.context.includes(`issue ${a.value}`);
    case "citation-year":
      return (
        /^(19|20)\d\d$/.test(a.value) && a.context.includes(`Shiu et al. ${a.value}`)
      );
    case "software-name":
      return a.value === "2" && a.context.includes("Brian 2");
    case "cross-reference":
      return /^\d+$/.test(a.value) && a.context.includes(`Claim ${a.value}'s`);
    default:
      return false;
  }
}

/** Injection is for adversarial tests; production always reads committed files offline. */
export interface VerificationInputs {
  annotations?: unknown;
  read?: (path: string) => string;
  sha256?: (path: string) => string;
}

export function verifyQuantities(report: Report, inputs: VerificationInputs = {}) {
  const read = inputs.read ?? readText;
  const hash = inputs.sha256 ?? fileSha256;
  const problems: string[] = [];
  const register = report.documents.find((d) => d.path === REGISTER);
  if (!register) throw new Error("the claims register is missing from coverage");
  const raw = (inputs.annotations ?? JSON.parse(read(ANNOTATIONS))) as AnnotationFile;
  if (
    raw?.schema !== "claim-verification-annotations/v1" ||
    !Array.isArray(raw?.annotations) ||
    !Array.isArray(raw?.sources)
  )
    throw new Error("invalid claims verification annotation schema");
  const baselineText = read(BASELINE);
  if (createHash("sha256").update(baselineText).digest("hex") !== BASELINE_SHA256)
    problems.push("the immutable initial coverage audit changed");
  const baseline = JSON.parse(baselineText) as BaselineFile;
  if (
    baseline.schema !== "claim-coverage-baseline/v1" ||
    baseline.quantities !== 349 ||
    baseline.recomputed !== 246 ||
    baseline.unrecomputed !== 103 ||
    baseline.occurrences.length !== 103
  )
    problems.push("invalid initial 103-occurrence coverage audit");

  const annotations = new Map<string, Annotation>();
  for (const a of raw.annotations) {
    if (
      !a ||
      !nonempty(a.id) ||
      !nonempty(a.value) ||
      !nonempty(a.context) ||
      !nonempty(a.reason)
    ) {
      problems.push("an annotation is missing its id, value, context or reason");
      continue;
    }
    if (annotations.has(a.id)) problems.push(`duplicate annotation ${a.id}`);
    annotations.set(a.id, a);
    if (
      a.verification_kind !== "external-source-locked" &&
      a.verification_kind !== "prose-only"
    )
      problems.push(
        `${a.id}: invalid verification_kind; only successful bindings assign script-derived`,
      );
    if (!["resolved", "unresolved", "not-applicable"].includes(a.resolution_status))
      problems.push(`${a.id}: invalid resolution_status`);
    if (a.verification_kind === "prose-only") {
      if (!isIdentifier(a) || a.resolution_status !== "not-applicable")
        problems.push(`${a.id}: a numeric empirical claim cannot become prose-only`);
      if (a.source_refs?.length)
        problems.push(
          `${a.id}: a prose identifier must not duplicate source-lock metadata`,
        );
    } else if (a.verification_kind === "external-source-locked") {
      if (
        !["empirical", "definition"].includes(a.category) ||
        !Array.isArray(a.source_refs) ||
        a.source_refs.length === 0 ||
        a.resolution_status === "not-applicable"
      )
        problems.push(
          `${a.id}: an external-source-locked quantity requires a category, source and resolution`,
        );
    }
    if (
      a.resolution_status === "unresolved" &&
      (!nonempty(a.unresolved_reason) || !nonempty(a.next_step))
    )
      problems.push(
        `${a.id}: unresolved evidence requires a reason and a concrete next step`,
      );
  }

  const sources = new Map<string, SourceLock>();
  for (const source of raw.sources) {
    if (
      !source ||
      !nonempty(source.id) ||
      !nonempty(source.path) ||
      !repositoryPath(source.path) ||
      !/^[a-f0-9]{64}$/.test(source.sha256) ||
      !nonempty(source.quote)
    ) {
      problems.push(
        "a source lock needs an id, safe repository path, SHA-256 and quotation",
      );
      continue;
    }
    if (
      source.path === REGISTER ||
      source.path.startsWith("docs/claims/") ||
      source.path.startsWith("scripts/claims/")
    ) {
      problems.push(
        `${source.id}: a claim cannot cite its own classification as evidence`,
      );
      continue;
    }
    if (sources.has(source.id)) problems.push(`duplicate source lock ${source.id}`);
    sources.set(source.id, source);
    try {
      if (hash(source.path) !== source.sha256)
        problems.push(`${source.id}: source checksum drift at ${source.path}`);
      if (!normalise(read(source.path)).includes(normalise(source.quote)))
        problems.push(
          `${source.id}: the locked supporting quotation is missing from ${source.path}`,
        );
    } catch (cause) {
      problems.push(
        `${source.id}: source unavailable: ${cause instanceof Error ? cause.message : String(cause)}`,
      );
    }
  }
  const usedAnnotations = new Set<string>(),
    usedSources = new Set<string>();
  const quantities: VerifiedQuantity[] = [];
  for (const section of register.sections)
    for (const q of section.occurrences) {
      const a = annotations.get(q.id);
      if (q.bindings.length > 0) {
        if (a)
          problems.push(
            `${q.id}: remove stale annotation; its binding now supplies the provenance`,
          );
        quantities.push({
          id: q.id,
          section: section.key,
          value: q.value,
          context: q.context,
          verification_kind: "script-derived",
          verification_status: "record-agreement",
          resolution_status: "resolved",
          bindings: q.bindings,
          source_refs: [],
          reason:
            "Recomputed by the named successful bindings from committed records or repository source. This checks document–record agreement, not scientific truth.",
        });
        continue;
      }
      if (!a) {
        problems.push(`${q.id}: no verification_kind for ${q.value} (${q.context})`);
        continue;
      }
      usedAnnotations.add(a.id);
      if (a.value !== q.value || a.context !== q.context)
        problems.push(
          `${q.id}: annotation value or context drift; review occurrence identity`,
        );
      const refs = Array.isArray(a.source_refs) ? a.source_refs : [];
      for (const ref of refs) {
        usedSources.add(ref);
        if (!sources.has(ref)) problems.push(`${q.id}: unknown source lock ${ref}`);
      }
      if (
        a.verification_kind !== "external-source-locked" &&
        a.verification_kind !== "prose-only"
      )
        continue;
      quantities.push({
        id: q.id,
        section: section.key,
        value: q.value,
        context: q.context,
        verification_kind: a.verification_kind,
        verification_status:
          a.verification_kind === "external-source-locked"
            ? "citation-locked"
            : "context-only",
        resolution_status: a.resolution_status,
        bindings: [],
        source_refs: refs,
        reason: a.reason,
        ...(a.unresolved_reason
          ? { unresolved_reason: a.unresolved_reason, next_step: a.next_step }
          : {}),
      });
    }
  for (const id of annotations.keys())
    if (!usedAnnotations.has(id)) problems.push(`${id}: unused or stale annotation`);
  for (const id of sources.keys())
    if (!usedSources.has(id)) problems.push(`${id}: unused source lock`);
  if (quantities.length !== register.quantities)
    problems.push("not every counted occurrence has valid verification metadata");
  const counts = count(quantities);
  if (counts["script-derived"] !== register.recomputed)
    problems.push("classification changed the recomputed numerator");
  for (const r of report.results)
    if (!r.ok) problems.push(`failed binding ${r.id}: ${r.problem}`);

  const document = read(REGISTER);
  const entries = register.sections
    .filter((s) => s.key !== "summary")
    .map((s) => {
      const qs = quantities.filter((q) => q.section === s.key);
      const row = document
        .split("\n")
        .find((line) => new RegExp(`^\\|\\s*${s.key}\\s*\\|`).test(line));
      const outcome = row?.split("|").at(-2)?.trim();
      if (!outcome)
        problems.push(
          `entry ${s.key}: no independently reported outcome in the summary table`,
        );
      return {
        id: s.key,
        title: s.title,
        reported_outcome: outcome ?? null,
        ...entryVerification(qs),
        counts: count(qs),
        unresolved_quantities: qs.filter((q) => q.resolution_status === "unresolved")
          .length,
        quantity_ids: qs.map((q) => q.id),
        narrative: {
          verification_kind: "prose-only",
          reason:
            "Hypothesis, interpretation and limitations remain narrative context. Numeric provenance does not mechanically establish them or change the reported outcome.",
        },
      };
    });
  const audit = baseline.occurrences.map((b) => {
    const current = quantities.find((q) => q.id === b.id);
    if (!current) problems.push(`${b.id}: an initial unchecked occurrence disappeared`);
    return {
      ...b,
      verification_kind: current?.verification_kind ?? null,
      resolution_status: current?.resolution_status ?? "unresolved",
      bindings: current?.bindings ?? [],
      source_refs: current?.source_refs ?? [],
      ...(current?.value !== b.value ? { current_value: current?.value ?? null } : {}),
      ...(current?.unresolved_reason
        ? { unresolved_reason: current.unresolved_reason }
        : {}),
    };
  });
  return {
    schema: "claim-verification/v2",
    generated_by: "bun run claims:write",
    document: REGISTER,
    scope:
      "All counted numeric occurrences in the register, including its summary table. Each entry and atomic quantity has one scalar verification_kind. Entry verification_kinds retain all kinds present in the quantities; validated contextual identifiers do not determine the scalar entry kind. Narrative summaries are separate and do not enter numeric counts.",
    note: "A citation lock checks its bytes and quotation. It does not establish that the source supports the claim. Read resolution_status and unresolved_reason separately from reported_outcome.",
    quantities_total: register.quantities,
    counts,
    unresolved_quantities: quantities.filter((q) => q.resolution_status === "unresolved")
      .length,
    entries_total: entries.length,
    entry_counts: count(entries),
    entries,
    quantities,
    sources: [...sources.values()],
    initial_audit: {
      path: BASELINE,
      sha256: BASELINE_SHA256,
      base_commit: baseline.base_commit,
      quantities: baseline.quantities,
      recomputed: baseline.recomputed,
      unrecomputed: baseline.unrecomputed,
      now_script_derived: audit.filter((a) => a.verification_kind === "script-derived")
        .length,
      occurrences: audit,
    },
    problems,
  };
}

export type VerificationReport = ReturnType<typeof verifyQuantities>;
export function verificationJson(report: VerificationReport): string {
  return JSON.stringify(report, null, 2) + "\n";
}
