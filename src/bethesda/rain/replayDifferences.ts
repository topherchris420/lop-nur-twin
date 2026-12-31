/** Compare retained captures locally. This module never runs a simulation. */
import { requireValue } from "../../rain/curiosity/protocol";
import { sha256, sha256Json } from "../../rain/sha256";

export const maxCapture = 8 * 1024 * 1024;
type Format = "json" | "jsonl";
type Delta = {
  record: string;
  field: string;
  left: string;
  right: string;
  change: number | null;
};
type Capture = { format: Format; text: string; digest: string };
export function inspectCapture(text: string, format: Format): Capture {
  requireValue(
    (format === "json" || format === "jsonl") &&
      text.length <= maxCapture &&
      text.trim().length &&
      new TextEncoder().encode(text).length <= maxCapture,
  );
  return { format, text, digest: sha256(text) };
}
function read(text: string) {
  // Count decoded keys as well as their wire occurrences. A duplicate key
  // would otherwise hide the originally supplied measurement.
  let count = 0;
  const parsed: unknown = JSON.parse(text, (_, v: unknown) => {
    if (typeof v === "number")
      requireValue(
        Number.isFinite(v) && (!Number.isInteger(v) || Number.isSafeInteger(v)),
      );
    if (v && typeof v === "object" && !Array.isArray(v)) count += Object.keys(v).length;
    return v;
  });
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?/g))
    if (token.endsWith(":")) count--;
  requireValue(count === 0);
  return parsed;
}

function index(file: Capture) {
  const rows = new Map<string, unknown>();
  if (file.format === "json") {
    rows.set("document", read(file.text));
  } else {
    for (const line of file.text.trim().split(/\r?\n/)) {
      requireValue(rows.size < 10000 && line.length <= 65536);
      const row = read(line);
      requireValue(
        row !== null &&
          typeof row === "object" &&
          !Array.isArray(row) &&
          "id" in row &&
          typeof row.id === "string" &&
          row.id.trim() &&
          row.id.length <= 300 &&
          !rows.has(row.id),
      );
      rows.set(row.id, row);
    }
  }
  return rows;
}

export function comparisonRequest(a: Capture, b: Capture) {
  requireValue(a.format === b.format);
  return {
    reference: a.digest,
    candidate: b.digest,
    format: a.format,
    digest: sha256Json({
      reference: a.digest,
      candidate: b.digest,
      format: a.format,
      method: "record-diff/v1",
    }),
  };
}

const summarize = (item: unknown) => {
  if (item === undefined) return "(missing)";
  if (item !== null && typeof item === "object")
    return Array.isArray(item)
      ? "list of " + item.length
      : "object with " + Object.keys(item).length + " fields";
  const s = JSON.stringify(item);
  return s.length > 150 ? s.slice(0, 149) + "…" : s;
};
export function diagnose(a: Capture, b: Capture, prefix: string, reviewed: boolean) {
  const request = comparisonRequest(
    inspectCapture(a.text, a.format),
    inspectCapture(b.text, b.format),
  );
  requireValue(
    reviewed === true &&
      prefix === request.digest.slice(0, 8) &&
      a.digest === request.reference &&
      b.digest === request.candidate,
  );
  const left = index(a),
    right = index(b);
  const examples: Delta[] = [];
  let changed = 0,
    added = 0,
    missing = 0,
    fields = 0,
    reordered = 0,
    visits = 0;
  const rightOrder = new Map([...right.keys()].map((id, n) => [id, n]));
  let largest: Delta | null = null;
  function compare(id: string, x: unknown, y: unknown, path: string, depth: number) {
    requireValue(depth <= 40 && ++visits <= 800000 && path.length <= 1024);
    if (Object.is(x, y)) return;
    if (
      x !== null &&
      y !== null &&
      typeof x === "object" &&
      typeof y === "object" &&
      Array.isArray(x) === Array.isArray(y)
    ) {
      const l = x as Record<string, unknown>,
        r = y as Record<string, unknown>;
      for (const key of new Set([...Object.keys(l), ...Object.keys(r)])) {
        const escaped = key.replaceAll("~", "~0").replaceAll("/", "~1");
        compare(
          id,
          Object.hasOwn(l, key) ? l[key] : undefined,
          Object.hasOwn(r, key) ? r[key] : undefined,
          path + "/" + escaped,
          depth + 1,
        );
      }
      return;
    }
    fields++;
    const change = typeof x === "number" && typeof y === "number" ? y - x : null;
    if (
      examples.length < 16 ||
      (change !== null && Math.abs(change) > Math.abs(largest?.change ?? 0))
    ) {
      const delta = {
        record: id,
        field: path || "(record)",
        left: summarize(x),
        right: summarize(y),
        change,
      };
      if (examples.length < 16) examples.push(delta);
      if (
        change !== null &&
        (!largest || Math.abs(change) > Math.abs(largest.change ?? 0))
      )
        largest = delta;
    }
  }
  let pos = 0;
  for (const [id, value] of left) {
    if (!right.has(id)) missing++;
    else if (rightOrder.get(id) !== pos) reordered++;
    const start = fields;
    compare(id, value, right.get(id), "", 0);
    if (right.has(id) && fields > start) changed++;
    pos++;
  }
  for (const [id, value] of right)
    if (!left.has(id)) {
      added++;
      compare(id, undefined, value, "", 0);
    }
  const identical = a.text === b.text;
  const body = {
    schema: "rain-replay-difference/v1",
    request,
    identical,
    referenceRows: left.size,
    candidateRows: right.size,
    changed,
    missing,
    added,
    reordered,
    fields,
    examples,
    largest: largest as Delta | null,
    conclusion: identical
      ? "Texts match"
      : fields || reordered
        ? "Differences found"
        : "Texts differ, parsed values agree at browser precision",
    scope:
      "Diagnostic only. Compare provenance, input fingerprints and numerical environments separately. No causal attribution.",
    authorizes_execution: false,
  };
  return { ...body, digest: sha256Json(body) };
}
