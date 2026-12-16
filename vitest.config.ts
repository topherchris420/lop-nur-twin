import { configDefaults, defineConfig } from "vitest/config";
import { existsSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";

/**
 * Unit tests for the deterministic, non-rendering half of this project:
 * parameter validation, coordinate and bearing maths, the evidence ledger and
 * its validator, uncertainty derivation, the temporal ledger, manifest
 * canonicalisation and diffing, and bookmark serialisation.
 *
 * Deliberately no browser environment and no Three.js. What a scene *looks*
 * like is checked by `tools/probe.mjs` and `tools/frames.mjs`; what the
 * simulation *does* is checked by `tools/smoke.mjs`, `tools/gait.mjs` and
 * `tools/engagement.mjs`. Those need a real renderer and a real frame loop, and
 * re-testing them here through a mock would assert the mock.
 *
 * `node` is the environment because everything under test is pure: it reads no
 * DOM, and the two modules that touch browser APIs (`params.ts` reading
 * `location.search`, `bookmarks.ts` reading `localStorage`) take the storage or
 * the query string as an argument precisely so they can be tested without one.
 */
/**
 * Two tiers, one suite. `bun run test:fast` runs the `fast` project, the
 * `slow` project runs nightly (`.github/workflows/nightly-slow-tests.yml`), and
 * `bun run test:run` runs both: every test is in exactly one tier and none is
 * skipped.
 *
 * A file is slow when one of its tests took 10 s or more, or the whole file
 * took 20 s or more, in a full `vitest run --reporter=verbose` on a 4-CPU
 * Linux container (2026-12-16). The figures are that run's file total and its
 * slowest single test. Re-measure before moving a file between tiers.
 */
// `server/` is the Jev decision endpoint; its tests use injected fetch and
// clocks and never reach TypeSafe. `scripts/fly-physics-plan.test.ts` checks
// the plans the FlyBody physics backend (fly-physics/) replays.
const TESTS = ["src/**/*.test.ts", "server/**/*.test.ts", "scripts/**/*.test.ts"];
const SLOW_TESTS = [
  "src/bethesda/life/organism.test.ts", // 921 s; slowest test 131.6 s
  "src/bethesda/ecology/ecology.test.ts", // 240 s; 115.7 s
  "src/bethesda/life/acquired/life.test.ts", // 189 s; 152.0 s
  "src/bethesda/life/echoUpgrade.test.ts", // 149 s; 27.4 s
  "src/bethesda/life/plasticityContinuation.test.ts", // 146 s; 34.0 s
  "src/bethesda/life/replay.test.ts", // 138 s; 62.5 s
  "src/bethesda/life/physicsRepair.test.ts", // 133 s; 12.1 s
  "src/rain/research/program.test.ts", // 71 s; 50.8 s
  "src/bethesda/ecology/homeostasis.test.ts", // 66 s; 52.6 s
  "src/bethesda/firstContact/commons/social.test.ts", // 53 s; 26.1 s
  "src/bethesda/metrology/runner.test.ts", // 35 s; 18.3 s
  "src/bethesda/fly/cityFly.test.ts", // 34 s; 10.0 s
  "src/rain/scientific/fly.test.ts", // 26 s; 10.5 s
  "src/bethesda/life/acquired/ceiling.test.ts", // 26 s; 20.0 s
  "src/bethesda/life/immortal/continuation.test.ts", // 23 s; 16.3 s
  "src/bethesda/life/habitContinuation.test.ts", // 23 s; 13.2 s
  "src/bethesda/firstContact/commons/evaOccupant.test.ts", // 14 s; 12.6 s
];
// A renamed or deleted file would leave the slow tier quietly smaller.
for (const file of SLOW_TESTS)
  if (!existsSync(file))
    throw new Error(`vitest.config.ts: SLOW_TESTS names ${file}, which does not exist`);

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Each project below sets `include`: one at this level would be added to
    // theirs, not replaced, and the slow tier would run everything.
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      // Coverage is a map of what is tested, not a target to hit. Only the
      // deterministic modules the suites actually cover are reported, so the
      // number means something instead of being diluted by scene code that is
      // verified in a browser.
      include: ["src/lib/**/*.ts"],
      exclude: ["src/lib/**/*.test.ts", "src/lib/use*.ts"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "fast",
          include: TESTS,
          exclude: [...configDefaults.exclude, ...SLOW_TESTS],
        },
      },
      { extends: true, test: { name: "slow", include: SLOW_TESTS } },
    ],
  },
});
