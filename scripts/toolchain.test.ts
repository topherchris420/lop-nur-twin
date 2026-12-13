import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { auditToolchain, checkRuntime, JAVASCRIPT_LOCKFILES } from "./toolchain";

const manifest = {
  packageManager: "bun@1.3.11",
  engines: { node: ">=22.18" },
  dependencies: { react: "^19.3.1" },
  devDependencies: { typescript: "^6.0.3" },
  optionalDependencies: { native: "^1.0.0" },
};
const lockfiles = ["bun.lock"];

describe("supported toolchains", () => {
  it("accepts the documented Node launcher and metadata-only invocation", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/run-ts.mjs", "scripts/check-toolchain.ts", "--metadata-only"],
      { encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("bun.lock is the only current JavaScript lockfile");
  });
  it("requires one current lockfile without rewriting historical releases", () => {
    expect(auditToolchain(manifest, lockfiles)).toEqual({
      bunVersion: "1.3.11",
      nodeMinimum: "22.18.0",
      problems: [],
    });
  });
  it("rejects a floating package-manager selection", () => {
    for (const packageManager of [
      undefined,
      "bun@latest",
      "bun@^1.3.11",
      "bun@1.2.23",
      "npm@11.0.0",
    ]) {
      expect(
        auditToolchain({ ...manifest, packageManager }, lockfiles).problems,
      ).not.toEqual([]);
    }
  });
  it("rejects every redundant root lockfile and a missing Bun lockfile", () => {
    for (const filename of JAVASCRIPT_LOCKFILES.filter((file) => file !== "bun.lock")) {
      expect(auditToolchain(manifest, [...lockfiles, filename]).problems).toContain(
        `${filename} is a redundant current JavaScript lockfile`,
      );
    }
    expect(auditToolchain(manifest, []).problems).toContain(
      "bun.lock is required at the repository root",
    );
  });
  it("rejects a missing or unsupported Node requirement", () => {
    for (const node of [undefined, ">=20", ">=22.17", "*"]) {
      expect(
        auditToolchain({ ...manifest, engines: { node } }, lockfiles).problems,
      ).toContain("engines.node must declare a minimum of Node 22.18 or later");
    }
    expect(
      auditToolchain({ ...manifest, engines: { node: ">=24.0.0" } }, lockfiles).problems,
    ).toEqual([]);
  });
  it("rejects unsupported Node and a different Bun even when the metadata is correct", () => {
    expect(checkRuntime("22.17.0", "1.3.11", "1.3.11")).toHaveLength(1);
    expect(checkRuntime("24.24.0", "1.3.10", "1.3.11")).toHaveLength(1);
    expect(checkRuntime("24.24.0", "", "1.3.11")).toHaveLength(1);
    expect(checkRuntime("22.18.0", "1.3.11\n", "1.3.11")).toEqual([]);
    expect(checkRuntime("22.18.0", "1.3.11", "1.3.11", "24.0.0")).toHaveLength(1);
    expect(checkRuntime("22.18.0", "1.3.11", "1.3.11", "22.18.1")).toHaveLength(1);
    expect(checkRuntime("24.1.0", "1.3.11", "1.3.11", "24.0.0")).toEqual([]);
  });
});
