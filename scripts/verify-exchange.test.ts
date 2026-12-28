import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

// Run an isolated copy so the real register never has to be changed for a negative test.
const text = "A heading\n  α\nβ\n";
const source = {
  repo: "sample",
  path: "docs/trace.md",
  commit: "a".repeat(40),
  start: 2,
  end: 3,
  quote: "  α\nβ",
  sha256: createHash("sha256").update(text).digest("hex"),
};
let root: string;
let trace: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "exchange-"));
  mkdirSync(join(root, "scripts"));
  mkdirSync(join(root, "src/bethesda/rain"), { recursive: true });
  mkdirSync(join(root, "sample/docs"), { recursive: true });
  copyFileSync(
    new URL("./verify-exchange.mjs", import.meta.url),
    join(root, "scripts/verify-exchange.mjs"),
  );
  trace = join(root, "sample/docs/trace.md");
  writeFileSync(trace, text);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function run(change: Partial<typeof source> = {}) {
  writeFileSync(
    join(root, "src/bethesda/rain/exchangeSources.json"),
    JSON.stringify({ example: { ...source, ...change } }),
  );
  return spawnSync(process.execPath, [join(root, "scripts/verify-exchange.mjs"), root], {
    encoding: "utf8",
  });
}

it("matches the exact multiline passage without changing the source", () => {
  expect(run().status).toBe(0);
  expect(readFileSync(trace, "utf8")).toBe(text);
});

it("checks bytes outside the quote and the final newline", () => {
  for (const changed of [
    text.replace("heading", "title"),
    text.slice(0, -1),
    text.replaceAll("\n", "\r\n"),
  ]) {
    writeFileSync(trace, changed);
    const result = run();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("example: File SHA-256 mismatch");
    expect(readFileSync(trace, "utf8")).toBe(changed);
  }
});

it("refuses trimmed quotes, fractional bounds and a phantom line after the last newline", () => {
  for (const change of [
    { quote: source.quote.trim() },
    { start: 2.5 },
    { end: 4, quote: source.quote + "\n" },
  ]) {
    expect(run(change).stderr).toContain("Source lines do not match");
  }
});

it("rejects traversal and symbolic directory links even if the bytes match", () => {
  expect(run({ repo: "sample/../sample" }).stderr).toContain("Unsafe source path");
  expect(run({ path: "docs/../docs/trace.md" }).stderr).toContain("Unsafe source path");
  symlinkSync(join(root, "sample/docs"), join(root, "sample/alias"), "junction");
  expect(run({ path: "alias/trace.md" }).stderr).toContain("without links");
});
