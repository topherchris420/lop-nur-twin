import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { fitDecoder, TEST_SEEDS } from "./model";
import { makePairedReplay } from "./pairedReplay";

const { threshold } = fitDecoder();

describe("Read & Respond paired replay export", () => {
  it("round-trips every held-out seed and rule with both responses", () => {
    for (const seed of TEST_SEEDS) {
      for (const rule of ["pulse", "feedback"] as const) {
        const pair = makePairedReplay(seed, rule, threshold);
        expect(JSON.parse(JSON.stringify(pair))).toStrictEqual(pair);
        expect(pair.preResponse).toHaveLength(24);
        expect(pair.sham.frames).toHaveLength(32);
        expect(pair.selected.frames).toHaveLength(32);
        expect(pair.selected.pulse).toBe(rule === "pulse" || pair.decoder.predictsEscape);
      }
    }
  });

  it("verifies exact downloads offline and rejects altered data or inputs", () => {
    const dir = mkdtempSync(join(tmpdir(), "read-respond-"));
    try {
      const file = join(dir, "replay.json");
      const verify = (payload: unknown) => {
        writeFileSync(file, JSON.stringify(payload));
        return spawnSync(
          process.execPath,
          ["scripts/run-ts.mjs", "scripts/verify-read-respond-replay.ts", file],
          { encoding: "utf8" },
        );
      };
      const pair = makePairedReplay(1010, "pulse", threshold);
      expect(verify(pair).stdout).toContain("Verified seed 1010 (pulse)");
      pair.selected.frames[0]!.motor += 1;
      expect(verify(pair).stderr).toContain("differs from offline recomputation");
      for (const patch of [
        { seed: 1 },
        { rule: "sham" },
        { schema: "unknown" },
        { model: "unknown" },
      ]) {
        expect(verify({ ...pair, ...patch }).status).toBe(1);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
