import { afterEach, describe, expect, it } from "vitest";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { ESLint } from "eslint";
import {
  batchSize,
  discoverLintFiles,
  discoverLintFilesInChild,
  lintBatches,
} from "./lint-batches";

const temporary: string[] = [];

async function directory(): Promise<string> {
  const cwd = await mkdtemp(path.join(tmpdir(), "lop-nur-lint-"));
  temporary.push(cwd);
  return cwd;
}

async function put(cwd: string, name: string, source = "export {};\n"): Promise<void> {
  const filename = path.join(cwd, name);
  await mkdir(path.dirname(filename), { recursive: true });
  await writeFile(filename, source);
}

afterEach(async () => {
  for (const cwd of temporary.splice(0)) await rm(cwd, { recursive: true, force: true });
});

describe("ESLint scope", () => {
  it("matches actual ESLint discovery across default and configured extensions and symlinks", async () => {
    const cwd = await directory();
    for (const name of [
      "plain.js",
      "common.cjs",
      "module.mjs",
      "configured.custom",
      "src/file.ts",
      "src/.hidden.ts",
      "only-types/keep.ts",
      "only-types/skip.js",
      "ignore-me/skip.ts",
      "node_modules/pkg/skip.js",
      ".git/skip.js",
      "notes.txt",
    ])
      await put(
        cwd,
        name,
        name.endsWith(".cjs") ? "module.exports = {};\n" : "export {};\n",
      );
    await symlink("file.ts", path.join(cwd, "src/alias.ts"));
    await symlink("src", path.join(cwd, "mirror"));
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [
        { ignores: ["ignore-me/**", "only-types/**/*.js"] },
        { files: ["**/*.ts", "**/*.custom"] },
      ],
    });
    const selected = await discoverLintFiles(eslint, cwd);
    const discovered = (await eslint.lintFiles(["."]))
      .map((result) => result.filePath)
      .sort();
    expect(selected).toEqual(discovered);
    expect(selected.map((file) => path.relative(cwd, file))).toEqual([
      "common.cjs",
      "configured.custom",
      "module.mjs",
      "only-types/keep.ts",
      "plain.js",
      "src/.hidden.ts",
      "src/alias.ts",
      "src/file.ts",
    ]);
  });

  it("lets ESLint unignore a normally ignored dependency directory", async () => {
    const cwd = await directory();
    await put(cwd, "node_modules/pkg/included.js");
    const eslint = new ESLint({
      cwd,
      overrideConfigFile: true,
      overrideConfig: [{ ignores: ["!**/node_modules/"] }],
    });
    const selected = await discoverLintFiles(eslint, cwd);
    expect(selected).toEqual(
      (await eslint.lintFiles(["."])).map((result) => result.filePath),
    );
    expect(selected).toEqual([path.join(cwd, "node_modules/pkg/included.js")]);
  });

  it("does not turn a configured directory symlink into a new recursive lint root", async () => {
    const cwd = await directory();
    await put(cwd, "src/file.js");
    await symlink("src", path.join(cwd, "link.js"));
    const eslint = new ESLint({ cwd, overrideConfigFile: true });
    await expect(discoverLintFiles(eslint, cwd)).rejects.toThrow("not a regular file");
    await expect(eslint.lintFiles(["."])).rejects.toThrow();
  });
});

interface Invocation {
  pid: number;
  files: string[];
}

async function recordingCli(
  cwd: string,
  action: string,
): Promise<{ cli: string; log: string }> {
  const log = path.join(cwd, "calls.jsonl");
  const cli = path.join(cwd, "recorder.mjs");
  await writeFile(
    cli,
    `import { appendFileSync } from "node:fs";
const files = process.argv.slice(3);
appendFileSync(${JSON.stringify(log)}, JSON.stringify({ pid: process.pid, files }) + "\\n");
${action}
`,
  );
  return { cli, log };
}

async function calls(log: string): Promise<Invocation[]> {
  return (await readFile(log, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Invocation);
}

describe("bounded lint execution", () => {
  it("waits for discovery to exit before any lint process starts", async () => {
    const cwd = await directory();
    const events = path.join(cwd, "events.log");
    const discovery = path.join(cwd, "discovery.mjs");
    await writeFile(
      discovery,
      `import { appendFileSync } from "node:fs";
const log = (event) => appendFileSync(${JSON.stringify(events)}, event + "\\n");
log("discovery-start");
process.on("exit", () => log("discovery-exit"));
console.log(JSON.stringify(["first.ts", "last.ts"]));
`,
    );
    const files = discoverLintFilesInChild([discovery], { cwd, nodeArgs: [] });
    const { cli } = await recordingCli(
      cwd,
      `appendFileSync(${JSON.stringify(events)}, "lint\\n");`,
    );
    expect(lintBatches(files, { cwd, cli, size: 1, nodeArgs: [] })).toBe(0);
    expect((await readFile(events, "utf8")).trim().split("\n")).toEqual([
      "discovery-start",
      "discovery-exit",
      "lint",
      "lint",
    ]);
  });

  it("rejects failed or malformed discovery before it can become lint input", async () => {
    const cwd = await directory();
    const discovery = path.join(cwd, "discovery.mjs");
    await writeFile(discovery, "process.exit(2);\n");
    expect(() => discoverLintFilesInChild([discovery], { cwd, nodeArgs: [] })).toThrow(
      "discovery failed with exit 2",
    );
    await writeFile(discovery, 'console.log(JSON.stringify(["first.ts", null]));\n');
    expect(() => discoverLintFilesInChild([discovery], { cwd, nodeArgs: [] })).toThrow(
      "did not return a file list",
    );
  });

  it("uses fresh sequential processes, covers every file, and retains ordinary failures", async () => {
    const cwd = await directory();
    const { cli, log } = await recordingCli(
      cwd,
      'if (files.includes("bad.ts")) process.exit(1);',
    );
    const files = ["first.ts", "bad.ts", "last.ts"];
    expect(lintBatches(files, { cwd, cli, size: 1, nodeArgs: [] })).toBe(1);
    const recorded = await calls(log);
    expect(recorded.flatMap((call) => call.files)).toEqual(files);
    expect(new Set(recorded.map((call) => call.pid)).size).toBe(3);
  });

  it("stops on fatal configuration-style exits and reports killed batches as incomplete", async () => {
    const cwd = await directory();
    const fatal = await recordingCli(cwd, "process.exit(2);");
    expect(
      lintBatches(["first.ts", "never.ts"], {
        cwd,
        cli: fatal.cli,
        size: 1,
        nodeArgs: [],
      }),
    ).toBe(2);
    expect((await calls(fatal.log)).flatMap((call) => call.files)).toEqual(["first.ts"]);
    await rm(fatal.log);
    const killed = await recordingCli(cwd, 'process.kill(process.pid, "SIGTERM");');
    expect(() =>
      lintBatches(["first.ts", "never.ts"], {
        cwd,
        cli: killed.cli,
        size: 1,
        nodeArgs: [],
      }),
    ).toThrow("terminated by SIGTERM; lint is incomplete");
    expect((await calls(killed.log)).flatMap((call) => call.files)).toEqual(["first.ts"]);
  });

  it("refuses empty scope and sizes that remove the process bound", () => {
    for (const size of [0, -1, 0.5, 65, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => batchSize(size)).toThrow("batch-size");
    }
    expect(() =>
      lintBatches([], { cwd: process.cwd(), cli: "unused", size: 64 }),
    ).toThrow("No files match");
  });
});
