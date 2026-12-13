/** Run the existing ESLint policy in bounded, sequential Node processes. */
import path from "node:path";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  batchSize,
  discoverLintFiles,
  discoverLintFilesInChild,
  lintBatches,
  MAX_BATCH_SIZE,
} from "./lint-batches.js";

try {
  if ("bun" in process.versions) {
    throw new Error(
      "Use node scripts/run-ts.mjs scripts/lint.ts to preserve the Node lint runtime",
    );
  }
  const args = process.argv.slice(process.argv[1]?.endsWith("run-ts.mjs") ? 3 : 2);
  if (args[0] === "--") args.shift();
  const { values } = parseArgs({
    args,
    options: {
      "batch-size": { type: "string", default: String(MAX_BATCH_SIZE) },
      "print-files": { type: "boolean", default: false },
      "discover-files": { type: "boolean", default: false },
    },
    allowPositionals: false,
    strict: true,
  });
  const size = batchSize(values["batch-size"] ?? MAX_BATCH_SIZE);
  const cwd = process.cwd();
  if (values["discover-files"]) {
    // Only this short-lived child imports ESLint and retains discovery caches.
    // Its process exits before the parent starts the first lint batch.
    const { ESLint } = await import("eslint");
    console.log(JSON.stringify(await discoverLintFiles(new ESLint({ cwd }), cwd)));
  } else {
    const files = discoverLintFilesInChild(
      [
        fileURLToPath(new URL("./run-ts.mjs", import.meta.url)),
        fileURLToPath(import.meta.url),
        "--discover-files",
      ],
      { cwd },
    );
    if (values["print-files"]) {
      console.log(
        JSON.stringify(
          files.map((file) => path.relative(cwd, file)),
          null,
          2,
        ),
      );
    } else {
      const require = createRequire(import.meta.url);
      const cli = path.join(
        path.dirname(require.resolve("eslint/package.json")),
        "bin/eslint.js",
      );
      console.error(
        `[lint] ${files.length} configured files; Node ${process.versions.node}; at most ${size} files per process`,
      );
      process.exitCode = lintBatches(files, {
        cwd,
        cli,
        size,
        onBatch: (index, total, batch) =>
          console.error(`[lint] batch ${index}/${total}: ${batch.length} files`),
      });
    }
  }
} catch (error) {
  console.error(`[lint] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}
