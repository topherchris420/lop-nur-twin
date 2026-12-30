#!/usr/bin/env node
/**
 * Automated accessibility and browser-hardening checks.
 *
 * Runs axe-core against the production build of every route and, in the same
 * pass, records any Content-Security-Policy violation the page triggers.
 * Both belong together: they are the two things that only show up when the
 * real artifact is served with the real headers, and both are invisible to a
 * screenshot.
 *
 * The default target is `vite preview`, which serves `dist/` with the same
 * security headers `vercel.json` and `deploy/nginx.conf` set, so a policy that
 * breaks the app fails here rather than in production.
 *
 *   bun run build
 *   bun run preview &          # http://localhost:4173
 *   bun run a11y
 *   node tools/a11y.mjs http://localhost:5173   # or against the dev server
 *
 * `/analysis` is the accessible, non-3D view of the model and is held to a
 * hard standard: any serious or critical axe violation fails the run. `/` and
 * `/play` are WebGL surfaces whose primary content is a canvas; their results
 * are reported in full and only CSP violations and page errors fail them.
 * This split is deliberate and documented in docs/ACCESSIBILITY.md — automated
 * checks cover a minority of WCAG criteria and no claim of full conformance is
 * made anywhere in this repository.
 *
 * Exits non-zero if a gating check fails.
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

const origin = process.argv[2] ?? "http://localhost:4173";

/**
 * Opens the newest archived evaluation on `/evaluation` and waits for its arms.
 * A route that exists to inspect an opened run must not quietly fall back to
 * the empty page, where axe would pass without having read the run at all, so
 * a missing archive button is a setup failure, not a skip.
 */
async function openArchivedRun(page) {
  const opened = await page.evaluate(() => {
    const first = document
      .querySelector('section[aria-labelledby="open-heading"] ul')
      ?.querySelector("button");
    first?.click();
    return first !== null && first !== undefined;
  });
  if (!opened)
    throw new Error("no archived run is listed under the open-heading section to open");
  await page.waitForSelector("#arms", { timeout: 15000 });
}

/** Request captions independently of the film, even with preload="none". */
async function checkCaptions(page) {
  const selector = 'video track[kind="captions"]';
  await page.$eval(selector, (element) => {
    element.track.mode = "hidden";
  });
  await page.waitForFunction(
    (query) => document.querySelector(query).track.cues?.length > 0,
    {},
    selector,
  );
}

/** The second width every route is scanned at: a phone, or a desktop zoomed in. */
const NARROW_VIEWPORT = { width: 390, height: 844 };

/** `gate: true` means axe violations fail the run, not just get printed. */
const ROUTES = [
  {
    path: "/collision-lab",
    label: "ECHO collision lab with method and paired trials",
    gate: true,
    settle: 300,
    prepare: async (page) => {
      await page.waitForSelector(".cl-files summary");
      await page.click(".cl-files summary");
    },
  },
  {
    path: "/guide?tick=7664060",
    label: "Field guide with the exit checkpoint and sources open",
    gate: true,
    settle: 400,
    prepare: async (page) => {
      await page.waitForSelector(".fg-figure summary");
      await page.click(".fg-figure summary");
    },
  },
  {
    path: "/film/tour/",
    label: "Film player, chapters and transcript",
    gate: true,
    settle: 200,
    prepare: async (page) => {
      await page.waitForSelector("h3 button");
      await checkCaptions(page);
    },
  },
  ...[
    ["/film/sleeve/", "What the Sleeve Heard"],
    ["/film/tower-yard/", "Tower Yard"],
  ].map(([path, title]) => ({
    path,
    label: `${title}, native player and captions`,
    gate: true,
    settle: 200,
    prepare: async (page) => {
      await page.waitForSelector(
        'video[controls][playsinline][preload="none"]:not([autoplay])',
      );
      await checkCaptions(page);
    },
  })),
  { path: "/analysis", label: "Accessible analysis table", gate: true, settle: 1500 },
  // `/compare` is gated for the same reason `/analysis` is: it renders no
  // canvas, so every axe finding on it is a real finding about real markup
  // rather than a complaint about a WebGL surface.
  { path: "/compare", label: "Model manifest comparison", gate: true, settle: 1500 },
  {
    path: "/read-respond",
    label: "Read & Respond (paired result and numeric trace)",
    gate: true,
    settle: 200,
    prepare: async (page) => {
      const main = await page.waitForSelector(".rr-shell");
      await main.$eval("summary", (control) => control.click());
      const button = await page.locator("::-p-aria(Compare paired runs)").waitHandle();
      await button.click();
      await page.waitForSelector(".rr-result");
      await page.click(".rr-groups summary");
    },
  },
  // Noeterra draws SVG, not a canvas: gated. The lobby, then a game of Loulan
  // after one resolved season, so the map, events and panels are what axe reads.
  { path: "/noeterra", label: "Noeterra worlds", gate: true, settle: 3000 },
  {
    path: "/noeterra?scenario=tarim-77bc&play=loulan&seed=3",
    label: "Noeterra game (ruling Loulan, one season resolved)",
    gate: true,
    settle: 3000,
    prepare: async (page) => {
      await page.waitForSelector("svg.noeterra-map", { timeout: 20000 });
      await page.evaluate(() => {
        const go = [...document.querySelectorAll("button")].find((b) =>
          b.textContent?.includes("Jump forward"),
        );
        go?.click();
      });
      await page.waitForFunction(
        () => document.body.textContent?.includes("Summer 77 BC"),
        { timeout: 20000 },
      );
    },
  },
  // The same two routes in their fullest states: a measurement's claim
  // inspector open beside a structure's, and two recorded model revisions
  // compared, so axe reads the inspector, the history list and the diff tables.
  {
    path: "/analysis?structure=hangar-main&claim=measurement-runway-length",
    label: "Analysis with structure, measurement and spatial claims open",
    gate: true,
    settle: 2000,
    prepare: async (page) => {
      await page.focus("#spatial-query-results tbody th button");
      await page.keyboard.press("Enter");
      await page.waitForSelector("#spatial-query-results td > section");
    },
  },
  {
    path: "/compare?before=r2&after=r3",
    label: "Model manifest comparison (two recorded revisions)",
    gate: true,
    settle: 2500,
  },
  // `/evaluation` renders tables and inline SVG, no canvas: gated like
  // `/compare`. The second pass opens the newest archived evaluation first, so
  // the tables and charts are what axe inspects, not just the empty page.
  {
    path: "/evaluation",
    label: "Blacksite evaluation (empty)",
    gate: true,
    settle: 1500,
  },
  {
    path: "/evaluation",
    label: "Blacksite evaluation (an archived run open)",
    gate: true,
    settle: 1500,
    prepare: openArchivedRun,
  },
  {
    path: "/evaluation",
    label: "Blacksite evaluation (a decision trace open)",
    gate: true,
    settle: 1500,
    // An archived episode's records, loaded through the page's own file input,
    // so the trace table and its window controls are what axe inspects.
    prepare: async (page) => {
      await openArchivedRun(page);
      await page.waitForSelector('section[aria-labelledby="episodes"] input[type=file]', {
        timeout: 15000,
      });
      const input = await page.$('section[aria-labelledby="episodes"] input[type=file]');
      await input.uploadFile(
        "docs/benchmarks/2026-10-05/glide-jev-even/jev.seed42.eval.json.gz",
      );
      await page.waitForSelector('[aria-label="Decision trace"]', { timeout: 30000 });
    },
  },
  {
    path: "/evaluation",
    label: "Blacksite evaluation (archived decisions opened in place, one inspected)",
    gate: true,
    settle: 1500,
    // The same-origin fetch of an archived episode, then the inspector, so the
    // one-decision view is what axe inspects too.
    prepare: async (page) => {
      await openArchivedRun(page);
      const found = await page.evaluate(() => {
        const open = [...document.querySelectorAll("button")].find(
          (button) => button.textContent?.trim() === "Open decisions",
        );
        open?.click();
        return open !== undefined;
      });
      if (!found) throw new Error('the opened run offers no "Open decisions" button');
      await page.waitForSelector('[aria-label="Decision trace"] tbody th button', {
        timeout: 30000,
      });
      await page.click('[aria-label="Decision trace"] tbody th button');
      await page.waitForSelector('section[id$="-inspector"]', { timeout: 15000 });
    },
  },
  // The metrology bench's research view draws positioned HTML, not a canvas:
  // gated. It shows an archive only after checking it in the browser, so the
  // setup waits for the verdict; an archive that fails its check is a setup
  // failure here, not an empty page for axe to pass.
  {
    path: "/metrology",
    label: "ECHO Intelligence Metrology Bench",
    gate: true,
    settle: 1500,
    prepare: async (page) => {
      await page.waitForSelector('section[aria-labelledby="verdict"]', {
        timeout: 30000,
      });
    },
  },
  { path: "/", label: "3D analytical twin", gate: false, settle: 6000 },
  { path: "/play", label: "Blacksite simulation menu", gate: false, settle: 6000 },
];

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const browser = await puppeteer.launch({
  headless: "shell",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle"],
});

let failures = 0;
const summaries = [];

for (const route of ROUTES) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });

  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(String(error).slice(0, 300)));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (text.includes("GL Driver") || text.includes("DevTools")) return;
    pageErrors.push(text.slice(0, 300));
  });

  // CSP violations surface as a DOM event, not as a console error Puppeteer
  // can attribute, so collect them in the page itself.
  await page.evaluateOnNewDocument(() => {
    globalThis.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      globalThis.__cspViolations.push({
        directive: event.effectiveDirective,
        blocked: String(event.blockedURI).slice(0, 160),
      });
    });
  });

  const url = `${origin}${route.path}`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await new Promise((resolve) => setTimeout(resolve, route.settle));
  if (route.prepare) {
    try {
      await route.prepare(page);
    } catch (error) {
      // The state this route exists to check never appeared; scanning what is
      // on screen instead would pass on a page that was never inspected.
      await page.close();
      failures += 1;
      console.log(`\n=== ${route.path} — ${route.label} ===`);
      console.log(
        `  FAIL: setup could not open what this check inspects: ${error.message}`,
      );
      summaries.push({ path: route.path, setupFailed: true });
      continue;
    }
  }

  await page.evaluate(axeSource);
  const scan = () =>
    page.evaluate(
      async (tags) =>
        await globalThis.axe.run(document, {
          runOnly: { type: "tag", values: tags },
          resultTypes: ["violations"],
        }),
      AXE_TAGS,
    );
  const results = await scan();
  // Again at a phone's width, which is also what a desktop shows zoomed to
  // 370%. Tables that fit at 1440 px scroll sideways here, and a scroll box no
  // keyboard can reach is a finding the wide pass never sees: `/analysis` and
  // `/metrology` each shipped one.
  await page.setViewport(NARROW_VIEWPORT);
  await new Promise((resolve) => setTimeout(resolve, 400));
  const narrow = await scan();
  results.violations ??= [];
  for (const violation of narrow.violations ?? []) {
    const wide = results.violations.find((found) => found.id === violation.id);
    if (!wide) {
      results.violations.push({
        ...violation,
        help: `${violation.help} (at ${NARROW_VIEWPORT.width} px)`,
      });
      continue;
    }
    const seen = new Set(wide.nodes.map((node) => node.target.join(" ")));
    wide.nodes.push(
      ...violation.nodes.filter((node) => !seen.has(node.target.join(" "))),
    );
  }

  const csp = await page.evaluate(() => globalThis.__cspViolations ?? []);
  const title = await page.title();
  await page.close();

  const violations = results.violations ?? [];
  const gating = violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );

  console.log(`\n=== ${route.path} — ${route.label} ===`);
  console.log(`  title: ${title}`);
  console.log(
    `  axe:   ${violations.length} violation type(s), ${gating.length} serious/critical`,
  );
  for (const violation of violations) {
    console.log(`   - [${violation.impact}] ${violation.id}: ${violation.help}`);
    for (const node of violation.nodes.slice(0, 3)) {
      console.log(`       ${node.target.join(" ")}`);
      // Why it failed, in axe's words (for contrast: the measured ratio).
      const reason = node.any?.[0]?.message ?? node.all?.[0]?.message;
      if (reason) console.log(`         ${reason.split("\n")[0].slice(0, 200)}`);
    }
    if (violation.nodes.length > 3) {
      console.log(`       …and ${violation.nodes.length - 3} more node(s)`);
    }
  }
  console.log(`  csp:   ${csp.length} violation(s)`);
  for (const violation of csp) {
    console.log(`   - ${violation.directive} blocked ${violation.blocked}`);
  }
  console.log(`  errors: ${pageErrors.length}`);
  for (const error of pageErrors.slice(0, 5)) console.log(`   - ${error}`);

  if (csp.length > 0) {
    failures += 1;
    console.log(`  FAIL: content security policy blocked something on ${route.path}`);
  }
  if (pageErrors.length > 0) {
    failures += 1;
    console.log(`  FAIL: page errors on ${route.path}`);
  }
  if (route.gate && gating.length > 0) {
    failures += 1;
    console.log(
      `  FAIL: ${gating.length} serious/critical axe violation(s) on ${route.path}`,
    );
  }

  summaries.push({
    path: route.path,
    axeViolations: violations.length,
    gating: gating.length,
    csp: csp.length,
    errors: pageErrors.length,
  });
}

await browser.close();

console.log("\n--- summary ---");
for (const summary of summaries) {
  if (summary.setupFailed) {
    console.log(`${summary.path.padEnd(10)} SETUP FAILED: not inspected`);
    continue;
  }
  console.log(
    `${summary.path.padEnd(10)} axe ${String(summary.axeViolations).padStart(2)} ` +
      `(serious/critical ${summary.gating}) · csp ${summary.csp} · errors ${summary.errors}`,
  );
}
console.log(
  "\nAutomated checks cover only part of WCAG 2.1 AA. Manual checks remain: " +
    "screen-reader narration, keyboard-only task completion, zoom to 200%, " +
    "and colour-contrast review of the WebGL canvas itself. " +
    "See docs/ACCESSIBILITY.md — this repository makes no Section 508 conformance claim.",
);

if (failures > 0) {
  console.error(`\n[a11y] ${failures} gating check(s) failed`);
  process.exit(1);
}
console.log("\n[a11y] OK");
