/** Offline companion to the registry view. Reads a sealed run or the local
 * collision trials. Never registers, authorizes or starts a new experiment. */
import { readFileSync, statSync } from "node:fs";
import { auditRecord } from "./audit-record.js";
import { CASES, DENSITIES, scan } from "../src/guide/collision/probes.js";
import { trialPlan } from "../src/guide/collision/trials.js";
import { collisionArchive } from "./collision-archive.js";

function auditCollision() {
  const archive = collisionArchive();
  const scans = DENSITIES.flatMap((density) =>
    CASES.map((scenario) => {
      const sites = archive.sites.map((site) => {
        const { building, tested, rayErrors, sweepErrors, skipped } = scan(
          site,
          scenario,
          density,
        );
        return { building, tested, rayErrors, sweepErrors, skipped };
      });
      const total = (field: "tested" | "rayErrors" | "sweepErrors" | "skipped") =>
        sites.reduce((n, s) => n + s[field], 0);
      return {
        scenario,
        density,
        tested: total("tested"),
        rayErrors: total("rayErrors"),
        sweepErrors: total("sweepErrors"),
        skipped: total("skipped"),
        sites,
      };
    }),
  );
  return {
    schema: "echo-collision-audit/v1",
    sources: archive.sources,
    scans,
    plan: trialPlan(archive.pairs),
  };
}

// A single last-place difference in a coordinate can change a state hash.
// Provide a separate, explicit runtime choice. Never retry a failed replay
// silently or relax the simulation's comparisons.
async function inChromium(text: string) {
  const { build } = await import("vite");
  const { default: puppeteer } = await import("puppeteer");
  const output = await build({
    configFile: false,
    logLevel: "error",
    build: {
      lib: { entry: "scripts/audit-record.ts", formats: ["iife"], name: "Audit" },
      write: false,
    },
  });
  const bundle = Array.isArray(output) ? output[0] : output;
  const chunk = bundle && "output" in bundle && bundle.output[0];
  if (!chunk || chunk.type !== "chunk") throw new Error("Replay build failed");
  const browser = await puppeteer.launch({
    headless: "shell",
    args: ["--disable-background-networking"],
  });
  try {
    console.error("Replaying offline with", await browser.version());
    const page = await browser.newPage();
    await page.setOfflineMode(true);
    // Only repository code goes into the script. The file goes in as data.
    await page.addScriptTag({ content: chunk.code });
    return await page.evaluate((record) => {
      const { Audit } = globalThis as typeof globalThis & {
        Audit: { auditRecord: typeof auditRecord };
      };
      return Audit.auditRecord(record);
    }, text);
  } finally {
    await browser.close();
  }
}

async function audit(args: string[]) {
  if (args.length === 1 && args[0] === "--collision") return auditCollision();
  const chromium = args[0] === "--chromium";
  const input = args.at(-1);
  if (args.length !== (chromium ? 2 : 1) || !input || input.startsWith("--"))
    throw new Error(
      "Pass --collision or [--chromium] followed by a Bethesda record path",
    );
  const stat = statSync(input);
  if (!stat.isFile() || stat.size > 8 * 1024 * 1024)
    throw new Error("Expected a record of at most 8 MiB");
  const text = readFileSync(input, "utf8");
  return chromium ? inChromium(text) : auditRecord(text);
}

const args = process.argv.slice(
  process.argv.findIndex((a) => a.endsWith("observation-audit.ts")) + 1,
);
console.log(JSON.stringify(await audit(args), null, 2));
