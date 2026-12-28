import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MAX_ANSWERS_BYTES, readChallengeFile } from "./read.js";

describe("bounded evidence challenge file reads", () => {
  it("reads exact binary bytes through one descriptor and enforces the limit", () => {
    const dir = mkdtempSync(join(tmpdir(), "challenge-read-"));
    try {
      const path = join(dir, "input.csv");
      const exact = Buffer.alloc(MAX_ANSWERS_BYTES, 0x78);
      exact[0] = 0xff;
      writeFileSync(path, exact);
      expect(readChallengeFile(path, MAX_ANSWERS_BYTES, false)).toEqual(exact);
      expect(readChallengeFile(path, MAX_ANSWERS_BYTES, true)).toEqual(exact);
      writeFileSync(path, Buffer.alloc(MAX_ANSWERS_BYTES + 1));
      expect(() => readChallengeFile(path, MAX_ANSWERS_BYTES, false)).toThrow();
      expect(() => readChallengeFile(path, MAX_ANSWERS_BYTES, true)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("bounds an empty or short replay and rejects directories", () => {
    const dir = mkdtempSync(join(tmpdir(), "challenge-read-"));
    try {
      const path = join(dir, "record.json");
      writeFileSync(path, "");
      expect(readChallengeFile(path, 0, true)).toEqual(Buffer.alloc(0));
      writeFileSync(path, "x");
      expect(() => readChallengeFile(path, 0, true)).toThrow();
      expect(() => readChallengeFile(dir, 20, false)).toThrow();
      expect(() => readChallengeFile(dir, 20, true)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("allows an explicitly selected input shortcut but rejects a replay shortcut", () => {
    const dir = mkdtempSync(join(tmpdir(), "challenge-read-"));
    try {
      const path = join(dir, "input.csv");
      const link = join(dir, "alias.csv");
      writeFileSync(path, "a,b,c");
      symlinkSync(path, link, "file");
      expect(readChallengeFile(link, 5, false).toString()).toBe("a,b,c");
      expect(() => readChallengeFile(link, 5, true)).toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
