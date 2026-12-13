/** Select the same configured files as `eslint .`, without retaining parsed ASTs. */
import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import type { ESLint } from "eslint";

export const MAX_BATCH_SIZE = 64;

export function batchSize(value: string | number): number {
  const size = Number(value);
  if (!Number.isSafeInteger(size) || size < 1 || size > MAX_BATCH_SIZE) {
    throw new Error(`batch-size must be an integer from 1 to ${MAX_BATCH_SIZE}`);
  }
  return size;
}

export async function discoverLintFiles(
  eslint: Pick<ESLint, "isPathIgnored">,
  cwd: string,
): Promise<string[]> {
  const files: string[] = [];
  async function visit(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const filename = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        // isPathIgnored(directory) also means "no file config matches". Using
        // it to prune a directory could silently lose configured descendants.
        await visit(filename);
      } else if (!(await eslint.isPathIgnored(filename))) {
        // ESLint's @humanfs walker does not descend into symlink directories;
        // symlink entries themselves receive the ordinary file config lookup.
        // An explicit CLI argument would follow a directory symlink. Fail on
        // a configured non-file instead, as ESLint's glob read would fail.
        if (!entry.isFile() && !(await stat(filename)).isFile()) {
          throw new Error(`Configured lint path is not a regular file: ${filename}`);
        }
        files.push(filename);
      }
    }
  }
  await visit(path.resolve(cwd));
  return files.sort();
}

interface BatchOptions {
  cwd: string;
  cli: string;
  size: number;
  nodeArgs?: string[];
  onBatch?: (index: number, total: number, files: string[]) => void;
}

/** Discovery must exit before any type-aware lint process starts. */
export function discoverLintFilesInChild(
  args: string[],
  options: { cwd: string; nodeArgs?: string[] },
): string[] {
  const result = spawnSync(
    process.execPath,
    [...(options.nodeArgs ?? process.execArgv), ...args],
    {
      cwd: options.cwd,
      encoding: "utf8",
      stdio: ["inherit", "pipe", "inherit"],
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  if (result.error) throw result.error;
  if (result.signal) {
    throw new Error(
      `ESLint discovery terminated by ${result.signal}; lint is incomplete`,
    );
  }
  if (result.status !== 0) {
    throw new Error(`ESLint discovery failed with exit ${result.status ?? "unknown"}`);
  }
  const files: unknown = JSON.parse(result.stdout);
  if (
    !Array.isArray(files) ||
    !files.every((file: unknown): file is string => typeof file === "string")
  ) {
    throw new Error("ESLint discovery did not return a file list");
  }
  return files;
}

/** Fresh sequential Node processes release ESLint and TypeScript caches. */
export function lintBatches(files: string[], options: BatchOptions): number {
  const size = batchSize(options.size);
  if (!files.length) throw new Error("No files match the ESLint configuration");
  const total = Math.ceil(files.length / size);
  let failed = false;
  for (let start = 0; start < files.length; start += size) {
    const batch = files.slice(start, start + size);
    options.onBatch?.(start / size + 1, total, batch);
    const result = spawnSync(
      process.execPath,
      [...(options.nodeArgs ?? process.execArgv), options.cli, "--", ...batch],
      { cwd: options.cwd, stdio: "inherit" },
    );
    if (result.error) throw result.error;
    if (result.signal) {
      throw new Error(
        `ESLint batch ${start / size + 1}/${total} terminated by ${result.signal}; lint is incomplete`,
      );
    }
    if (result.status === 1) failed = true;
    else if (result.status !== 0) return result.status ?? 2;
  }
  return failed ? 1 : 0;
}
