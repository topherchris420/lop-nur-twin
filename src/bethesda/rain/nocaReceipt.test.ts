import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { inspectReceipt, MAX_RECEIPT_BYTES } from "./nocaReceipt";
import { sha256Json } from "../../rain/sha256";
import golden from "../../../docs/interop/noca-audit-v1/fixtures/synthetic-summary.json" with { type: "json" };

const raw = readFileSync(
  new URL(
    "../../../docs/interop/noca-audit-v1/fixtures/synthetic-events.json",
    import.meta.url,
  ),
);
const reseal = (v: Record<string, unknown>) => {
  const body = { ...v };
  delete body.sha256;
  return JSON.stringify({ ...body, sha256: sha256Json(body) });
};
describe("NOCA count-only receipt", () => {
  it("validates a cross-language synthetic fixture and exact source identity", () => {
    const checked = inspectReceipt(JSON.stringify(golden));
    expect(checked).toEqual(golden);
    expect(checked.source_sha256).toBe(createHash("sha256").update(raw).digest("hex"));
    expect(checked.source_bytes).toBe(raw.length);
    expect(checked.event_count).toBe(10);
    expect(checked.counts.tool_errors).toBe(1);
    expect(checked.counts.other_audit).toBe(1);
    expect(JSON.stringify(checked)).not.toContain("SYNTHETIC_PRIVATE_PAYLOAD");
  });
  it("does not accept changed hashes or raw NOCA trace pages", () => {
    expect(() => inspectReceipt(JSON.stringify({ ...golden, source_bytes: 1 }))).toThrow(
      "digest mismatch",
    );
    expect(() => inspectReceipt(raw.toString())).toThrow();
    expect(() => inspectReceipt(" ".repeat(MAX_RECEIPT_BYTES + 1))).toThrow("16 KiB");
    expect(() => inspectReceipt("🙂".repeat(MAX_RECEIPT_BYTES / 2))).toThrow("16 KiB");
  });
  it("rejects re-sealed injected fields, claims of execution and invalid counts", () => {
    for (const bad of [
      { ...golden, authorizes_execution: true },
      { ...golden, coverage: "complete" },
      { ...golden, message: "SYNTHETIC_PRIVATE_PAYLOAD" },
      { ...golden, event_count: 9 },
      { ...golden, first_seq: golden.last_seq + 1 },
      { ...golden, first_seq: Number.MAX_SAFE_INTEGER + 1 },
      { ...golden, counts: { ...golden.counts, other_audit: -1 } },
      { ...golden, counts: { ...golden.counts, command: 0 } },
    ])
      expect(() => inspectReceipt(reseal(bad))).toThrow();
  });
  it("accepts a truly empty page only with null bounds and zero counts", () => {
    const counts = Object.fromEntries(Object.keys(golden.counts).map((k) => [k, 0]));
    const empty = { ...golden, event_count: 0, first_seq: null, last_seq: null, counts };
    expect(inspectReceipt(reseal(empty)).event_count).toBe(0);
    expect(() => inspectReceipt(reseal({ ...empty, first_seq: 1 }))).toThrow();
  });
});

it("the local receipt contract has only the pure digest dependency", () => {
  const source = readFileSync(new URL("./nocaReceipt.ts", import.meta.url), "utf8");
  expect([...source.matchAll(/from\s+"([^"]+)"/g)].map((m) => m[1])).toEqual([
    "../../rain/sha256",
  ]);
  expect(source).not.toMatch(
    /import\s*\(|fetch\s*\(|WebSocket|XMLHttpRequest|localStorage|sessionStorage|indexedDB|sendBeacon|process\.|eval\s*\(|new Function|node:|server\//,
  );
});
