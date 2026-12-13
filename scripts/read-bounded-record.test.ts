import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_RECORD_BYTES, readBoundedRecord } from "./read-bounded-record.js";

describe("offline observation-audit file loader", () => {
  it("reads UTF-8 data and accepts exactly the documented byte limit", () => {
    const dir = mkdtempSync(join(tmpdir(), "lnt-audit-"));
    try {
      const record = join(dir, "experiment.json");
      writeFileSync(record, '{"observation":"φ"}');
      expect(readBoundedRecord(record)).toBe('{"observation":"φ"}');

      writeFileSync(record, Buffer.alloc(MAX_RECORD_BYTES, 0x78));
      const readBytes = Buffer.byteLength(readBoundedRecord(record));
      expect(readBytes).toBe(MAX_RECORD_BYTES);
      writeFileSync(record, Buffer.alloc(MAX_RECORD_BYTES + 1, 0x78));
      expect(() => readBoundedRecord(record)).toThrow(
        "Expected a record of at most 8 MiB",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("accepts regular files and symlinks, but not directories", () => {
    const dir = mkdtempSync(join(tmpdir(), "lnt-audit-"));
    try {
      const record = join(dir, "record.json");
      const shortcut = join(dir, "shortcut.json");
      writeFileSync(record, '{"ok":true}');
      symlinkSync(record, shortcut);
      expect(readBoundedRecord(shortcut)).toBe('{"ok":true}');
      expect(() => readBoundedRecord(dir)).toThrow(
        "Expected a record of at most 8 MiB",
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
