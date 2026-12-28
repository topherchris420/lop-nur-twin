import { sha256Json } from "../../rain/sha256";

export const MAX_RECEIPT_BYTES = 16 * 1024;
export const PARSER_REFERENCE = "0807956d52a0da2664259973ceb5d1e9122dd00f";
export const CATEGORY_KEYS = [
  "model_requests",
  "model_responses",
  "model_errors",
  "model_retries",
  "tools_started",
  "tools_finished",
  "tool_errors",
  "tool_validation_errors",
  "other_audit",
  "non_audit",
] as const;
type Category = (typeof CATEGORY_KEYS)[number];

export type NocaReceipt = {
  schema: "rain-noca-audit-summary/v1";
  source_format: "noca-agent/events";
  parser_reference: typeof PARSER_REFERENCE;
  source_sha256: string;
  source_bytes: number;
  event_count: number;
  first_seq: number | null;
  last_seq: number | null;
  counts: Record<Category, number>;
  coverage: "page-only-unverified";
  authorizes_execution: false;
  sha256: string;
};
const outerKeys = [
  "schema",
  "source_format",
  "parser_reference",
  "source_sha256",
  "source_bytes",
  "event_count",
  "first_seq",
  "last_seq",
  "counts",
  "coverage",
  "authorizes_execution",
  "sha256",
];
const obj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const exact = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length &&
  keys.every((key) => Object.hasOwn(value, key));
const integer = (
  value: unknown,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max;
const digest = (value: unknown): value is string =>
  typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

/** Check a small data-only receipt, never retain or execute the raw NOCA log.
 * Verifying the digest proves only that the supplied receipt is self-consistent. */
export function inspectReceipt(raw: string): NocaReceipt {
  const invalid = () => new Error("Not a valid bounded NOCA audit receipt.");
  if (
    raw.length > MAX_RECEIPT_BYTES ||
    new TextEncoder().encode(raw).length > MAX_RECEIPT_BYTES
  ) {
    throw new Error("Receipt exceeds 16 KiB.");
  }
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    throw invalid();
  }
  if (
    !obj(value) ||
    !exact(value, outerKeys) ||
    value.schema !== "rain-noca-audit-summary/v1" ||
    value.source_format !== "noca-agent/events" ||
    value.parser_reference !== PARSER_REFERENCE ||
    !digest(value.source_sha256) ||
    !digest(value.sha256) ||
    !integer(value.source_bytes, 1, 1024 * 1024) ||
    !integer(value.event_count, 0, 1000) ||
    value.coverage !== "page-only-unverified" ||
    value.authorizes_execution !== false ||
    !obj(value.counts) ||
    !exact(value.counts, CATEGORY_KEYS)
  ) {
    throw invalid();
  }
  const { first_seq, last_seq } = value;
  if (value.event_count === 0) {
    if (first_seq !== null || last_seq !== null) throw invalid();
  } else if (
    !integer(first_seq, 1) ||
    !integer(last_seq, first_seq) ||
    last_seq - first_seq < value.event_count - 1 ||
    (value.event_count === 1 && first_seq !== last_seq)
  )
    throw invalid();
  const counts = {} as Record<Category, number>;
  for (const key of CATEGORY_KEYS) {
    const count = value.counts[key];
    if (!integer(count, 0, value.event_count)) throw invalid();
    counts[key] = count;
  }
  if (CATEGORY_KEYS.reduce((total, key) => total + counts[key], 0) !== value.event_count)
    throw invalid();
  const body: Omit<NocaReceipt, "sha256"> = {
    schema: "rain-noca-audit-summary/v1" as const,
    source_format: "noca-agent/events" as const,
    parser_reference: PARSER_REFERENCE,
    source_sha256: value.source_sha256,
    source_bytes: value.source_bytes,
    event_count: value.event_count,
    first_seq,
    last_seq,
    counts,
    coverage: "page-only-unverified" as const,
    authorizes_execution: false as const,
  };
  if (sha256Json(body) !== value.sha256) throw new Error("NOCA receipt digest mismatch.");
  return { ...body, sha256: value.sha256 };
}
