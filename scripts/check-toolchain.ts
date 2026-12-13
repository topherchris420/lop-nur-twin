/** Read-only preflight. It neither installs dependencies nor modifies lockfiles. */
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { auditToolchain, checkRuntime } from "./toolchain.js";

const options = process.argv.slice(process.argv[1]?.endsWith("run-ts.mjs") ? 3 : 2);
if (options.some((option) => option !== "--metadata-only")) {
  console.error(
    "usage: node scripts/run-ts.mjs scripts/check-toolchain.ts [--metadata-only]",
  );
  process.exit(2);
}
const manifest: unknown = JSON.parse(readFileSync("package.json", "utf8"));
const lockfiles = readdirSync(".");
const audit = auditToolchain(manifest, lockfiles);
if (lockfiles.includes("bun.lock") && !readFileSync("bun.lock", "utf8").trim()) {
  audit.problems.push("bun.lock must not be empty");
}
if (!options.includes("--metadata-only") && audit.bunVersion) {
  const bun = spawnSync("bun", ["--version"], { encoding: "utf8" });
  audit.problems.push(
    ...checkRuntime(
      process.versions.node,
      bun.status === 0 ? bun.stdout : "",
      audit.bunVersion,
      audit.nodeMinimum ?? "22.18.0",
    ),
  );
}
if (audit.problems.length) {
  for (const problem of audit.problems) console.error(`toolchain: ${problem}`);
  process.exit(1);
}
console.log(`toolchain: Bun ${audit.bunVersion} is pinned in package.json`);
console.log(
  `toolchain: bun.lock is the only current JavaScript lockfile; Node ${audit.nodeMinimum}+ remains the script runtime`,
);
console.log(
  "toolchain: bun install --frozen-lockfile validates dependency resolution; historical release lockfiles remain in their own revisions",
);
