import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("confidence audit command through the repository TypeScript runner", () => {
  it("reads options after the target filename and explains the available modes", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/run-ts.mjs", "scripts/echo-calibration.ts", "--help"],
      { encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("--replay --output NEW_DIRECTORY");
    expect(result.stdout).toContain("--replay-check DIRECTORY");
  });

  it("rejects unsupported modes instead of succeeding with a usage message", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/run-ts.mjs", "scripts/echo-calibration.ts", "--unsupported"],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(2);
  });
});
