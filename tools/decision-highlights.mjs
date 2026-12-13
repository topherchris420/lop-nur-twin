#!/usr/bin/env node
/**
 * Keyboard and accessibility regression checks for recorded decision highlights.
 *
 * Run against the built preview, with its deployed security headers:
 *   node tools/decision-highlights.mjs [http://localhost:4173]
 *
 * The ordinary interaction checks open unchanged, committed evaluation archives.
 * No model, observer, live fly or external service is contacted. The table-limit,
 * empty and missing-data checks use explicitly synthetic temporary uploads: they
 * are UI test fixtures, never benchmark evidence or product demonstrations.
 */

import { readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import puppeteer from "puppeteer";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const origin = new URL(process.argv[2] ?? "http://localhost:4173").origin;
const archived = join(root, "docs/benchmarks/2026-10-05/glide-jev-even");
const output = join(root, "shots/decision-highlights");
const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const highlights = 'section[aria-label="Recorded highlights"]';
const highlightButton = `${highlights} button[aria-label^="Inspect highlighted decision "]`;
const inspector = 'section[id$="-inspector"]';
const table = '[aria-label="Decision trace"]';
const checks = [];

function check(name, pass, detail = "") {
  checks.push({ name, pass: Boolean(pass), detail });
  console.log(`${pass ? "ok  " : "FAIL"} ${name}${detail ? `: ${detail}` : ""}`);
  if (!pass) throw new Error(name);
}

const readArchive = (name) =>
  JSON.parse(gunzipSync(readFileSync(join(archived, name))).toString("utf8"));

/** Deliberately artificial data, retained only in an OS temporary directory. */
function boundaryFixture(original) {
  const episodeId = "synthetic-browser-highlight-table-limit";
  const template = original.decisions[0];
  return {
    ...original,
    episodeId,
    decisions: Array.from({ length: 2005 }, (_, index) => {
      const time = (index + 1) * 11;
      return {
        ...structuredClone(template),
        episodeId,
        sequence: index + 1,
        observation: null,
        observationHash: "synthetic-browser-fixture",
        confidence: { source: "none", perAxis: {} },
        accounting: {
          ...template.accounting,
          wallLatencyMs: index === 2004 ? 20000 : 1000 + (index % 101),
          providerLatencyMs: null,
        },
        issuedAtSim: time,
        acceptedAtSim: time + 1,
        validation: {
          status: "executed",
          ageAtExecutionMs: 0,
          worldChanged: [],
          illegalAtExecution: [],
        },
        execution: {
          actionStart: time + 1,
          actionEnd: time + 2,
          endReason: "replaced",
          targetBound: null,
          placeBound: null,
          placeKind: null,
        },
        outcome: null,
      };
    }),
    failures: [],
  };
}

async function upload(page, file) {
  const input = await page.waitForSelector(
    'section[aria-labelledby="episodes"] input[type="file"]',
  );
  await input.uploadFile(file);
  await page.waitForFunction(
    (name) =>
      [
        ...document.querySelectorAll(
          'section[aria-labelledby="episodes"] [role="status"]',
        ),
      ].some(
        (status) => status.textContent.trim() === `Showing the decisions in ${name}.`,
      ),
    {},
    file.split(/[\\/]/).at(-1),
  );
  await page.waitForSelector(highlights);
}

async function setContractFilter(page, enabled) {
  await page.evaluate((checked) => {
    const label = [...document.querySelectorAll("label")].find((entry) =>
      entry.textContent.trim().startsWith("Only decisions "),
    );
    const input = label?.querySelector('input[type="checkbox"]');
    if (!input) throw new Error("The contract filter is missing");
    if (input.checked !== checked) input.click();
  }, enabled);
}

async function openWithKeyboard(page, button, label) {
  const target = await button.evaluate((element) => ({
    id: element.id,
    name: element.getAttribute("aria-label"),
    tabIndex: element.tabIndex,
  }));
  const sequence = Number(target.name.match(/^Inspect highlighted decision (\d+):/)[1]);
  check(
    `${label}: highlight is a named keyboard control`,
    target.id && target.tabIndex === 0,
  );
  await button.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.down("Shift");
  await page.keyboard.press("Tab");
  await page.keyboard.up("Shift");
  check(
    `${label}: highlight participates in the keyboard tab order`,
    await page.evaluate((id) => document.activeElement?.id === id, target.id),
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(
    (expected) =>
      document.querySelector('section[id$="-inspector"] h4')?.textContent.trim() ===
      `Decision ${expected}`,
    {},
    sequence,
  );
  check(
    `${label}: opens exact decision ${sequence} and focuses its heading`,
    await page.evaluate(
      () =>
        document.activeElement === document.querySelector('section[id$="-inspector"] h4'),
    ),
  );
  check(
    `${label}: preserves the absence of a recorded reason`,
    await page.$eval(inspector, (element) =>
      /Why:\s*not recorded\./.test(element.textContent),
    ),
  );
  return { ...target, sequence };
}

async function closeWithKeyboard(page, target, label) {
  const close = await page.waitForSelector(`${inspector} button:last-child`);
  check(
    `${label}: close control is available`,
    (await close.evaluate((el) => el.textContent.trim())) === "Close",
  );
  await close.focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector(inspector, { hidden: true });
  check(
    `${label}: close restores the originating highlight`,
    await page.evaluate((id) => document.activeElement?.id === id, target.id),
  );
}

async function scan(page, label) {
  await page.evaluate(axeSource);
  const result = await page.evaluate(async () => {
    const findings = await globalThis.axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    });
    return findings.violations
      .filter((entry) => entry.impact === "serious" || entry.impact === "critical")
      .map((entry) => ({
        id: entry.id,
        targets: entry.nodes.map((node) => node.target),
      }));
  });
  check(
    `${label}: no serious or critical axe findings`,
    result.length === 0,
    JSON.stringify(result),
  );
  check(
    `${label}: page fits its viewport`,
    await page.evaluate(() => {
      const main = document.querySelector("main");
      return main.scrollWidth <= main.clientWidth + 1;
    }),
  );
}

const temp = await mkdtemp(join(tmpdir(), "decision-highlights-"));
let browser;
try {
  await mkdir(output, { recursive: true });
  const original = readArchive("random.seed42.eval.json.gz");
  const boundary = boundaryFixture(original);
  const boundaryPath = join(temp, "synthetic-table-limit.eval.json");
  const missingPath = join(temp, "synthetic-missing-metrics.eval.json");
  const emptyPath = join(temp, "synthetic-empty.eval.json");
  const noHeaderPath = join(temp, "archive-without-optional-header.eval.json");
  const noHeader = readArchive("jev.seed42.eval.json.gz");
  delete noHeader.episodeId;
  await writeFile(noHeaderPath, JSON.stringify(noHeader));
  await writeFile(boundaryPath, JSON.stringify(boundary));
  await writeFile(
    missingPath,
    JSON.stringify({
      ...boundary,
      episodeId: "synthetic-browser-missing-metrics",
      decisions: boundary.decisions.slice(0, 12).map((record) => ({
        ...record,
        episodeId: "synthetic-browser-missing-metrics",
        accounting: {
          ...record.accounting,
          wallLatencyMs: null,
          providerLatencyMs: null,
        },
      })),
    }),
  );
  await writeFile(
    emptyPath,
    JSON.stringify({ ...boundary, episodeId: "synthetic-browser-empty", decisions: [] }),
  );

  browser = await puppeteer.launch({ headless: "shell", args: ["--no-sandbox"] });
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const label = `${viewport.width}px`;
    const page = await browser.newPage();
    const errors = [];
    const external = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.setViewport(viewport);
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      const url = new URL(request.url());
      if (url.origin === origin || url.protocol === "data:" || url.protocol === "blob:") {
        void request.continue();
      } else {
        external.push(request.url());
        void request.abort();
      }
    });
    await page.evaluateOnNewDocument(() => {
      globalThis.__highlightCsp = [];
      document.addEventListener("securitypolicyviolation", (event) => {
        globalThis.__highlightCsp.push(
          `${event.effectiveDirective}: ${event.blockedURI}`,
        );
      });
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (["webgl", "webgl2", "experimental-webgl"].includes(type)) return null;
        return getContext.call(this, type, ...args);
      };
    });
    await page.goto(`${origin}/evaluation`, { waitUntil: "domcontentloaded" });
    const evaluationInput = await page.waitForSelector(
      'section[aria-labelledby="open-heading"] input[type="file"]',
    );
    await evaluationInput.uploadFile(join(archived, "evaluation.json"));
    await page.waitForSelector("#arms");
    if (viewport.width === 390) {
      const paired = await page.waitForSelector('[aria-label="Paired differences"]');
      check(
        `${label}: the wide paired table has a named keyboard scroll region`,
        await paired.evaluate(
          (element) =>
            element.tabIndex === 0 && element.scrollWidth > element.clientWidth,
        ),
      );
      await paired.focus();
      await page.keyboard.press("ArrowRight");
      await page.waitForFunction(
        () => document.querySelector('[aria-label="Paired differences"]').scrollLeft > 0,
      );
      check(`${label}: keyboard scrolls the paired table within the page`, true);
      await paired.evaluate((element) => {
        element.scrollLeft = 0;
      });
    }

    for (const name of ["glide.seed42.eval.json.gz", "random.seed42.eval.json.gz"]) {
      await upload(page, join(archived, name));
      const button = await page.waitForSelector(highlightButton);
      const evidence = await button.evaluate((element) => {
        const card = element.closest("li");
        const field = (term) =>
          [...card.querySelectorAll("dt")]
            .find((item) => item.textContent.trim() === term)
            ?.nextElementSibling.textContent.trim();
        return {
          field: field("Recorded field"),
          value: field("Recorded value"),
          episodeId: field("Episode"),
          observationHash: field("Observation hash"),
        };
      });
      const target = await openWithKeyboard(page, button, `${label} ${name}`);
      const archive = readArchive(name);
      const record = archive.decisions.find(
        (entry) => entry.sequence === target.sequence,
      );
      check(`${label} ${name}: selected sequence exists in unchanged archive`, record);
      const rawValue = evidence.field
        .split(".")
        .reduce((value, key) => value[key], record);
      check(
        `${label} ${name}: selection evidence matches its original fields`,
        evidence.value ===
          `${rawValue}${evidence.field.startsWith("accounting.") ? " ms" : ""}` &&
          evidence.episodeId === record.episodeId &&
          evidence.observationHash === record.observationHash,
      );
      check(
        `${label} ${name}: browsing criteria do not claim new confidence or reasons`,
        await page.$eval(highlights, (element) =>
          element.textContent.includes(
            "highlights infer no new confidence or reason for a choice.",
          ),
        ),
      );
      if (name.startsWith("random")) {
        check(
          `${label}: no confidence is invented for the random archive`,
          await page.$eval(
            `${inspector} section[aria-labelledby$="-confidence"]`,
            (element) =>
              element.textContent.includes("The seat states no confidence.") &&
              !element.querySelector("dl"),
          ),
        );
      }
      await scan(page, `${label} ${name}`);
      await page.screenshot({
        path: join(output, `${viewport.width}-${name.split(".")[0]}.png`),
      });
      await closeWithKeyboard(page, target, `${label} ${name}`);
    }

    // The existing file reader permits an omitted top-level episode id. Each
    // record still supplies its own provenance; adding the index cannot turn
    // this accepted historical format into a render exception.
    await upload(page, noHeaderPath);
    const withoutHeader = await page.waitForSelector(highlightButton);
    const headerTarget = await openWithKeyboard(
      page,
      withoutHeader,
      `${label} optional header`,
    );
    await closeWithKeyboard(page, headerTarget, `${label} optional header`);

    await upload(page, boundaryPath);
    await setContractFilter(page, false);
    await page.waitForFunction(
      (selector) => document.querySelectorAll(`${selector} tbody tr`).length === 2000,
      {},
      table,
    );
    check(
      `${label}: limit fixture leaves decision 2005 outside the table`,
      !(await page.$(`${table} button[aria-label^="Inspect decision 2005"]`)),
    );
    const beyond = await page.waitForSelector(
      `${highlights} button[aria-label^="Inspect highlighted decision 2005:"]`,
    );
    const target = await openWithKeyboard(page, beyond, `${label} table limit`);
    const previous = await page.waitForSelector(`${inspector} button:first-child`);
    await previous.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(
      () =>
        document.querySelector('section[id$="-inspector"] h4')?.textContent.trim() ===
        "Decision 2004",
    );
    check(`${label}: Previous reaches records beyond the table limit`, true);
    await closeWithKeyboard(page, target, `${label} table limit`);
    await setContractFilter(page, true);
    await page.waitForFunction(
      (selector) => document.querySelectorAll(`${selector} tbody tr`).length === 0,
      {},
      table,
    );
    const filtered = await page.waitForSelector(
      `${highlights} button[aria-label^="Inspect highlighted decision 2005:"]`,
    );
    const filteredTarget = await openWithKeyboard(
      page,
      filtered,
      `${label} filtered table`,
    );
    await closeWithKeyboard(page, filteredTarget, `${label} filtered table`);

    for (const [file, state] of [
      [missingPath, "missing metrics"],
      [emptyPath, "empty episode"],
    ]) {
      await upload(page, file);
      check(
        `${label}: ${state} has no manufactured highlight`,
        (await page.$$(highlightButton)).length === 0,
      );
      check(
        `${label}: ${state} is explained in text`,
        await page.$eval(highlights, (element) =>
          /no .*highlight|no .*eligible|not enough|insufficient/i.test(
            element.textContent,
          ),
        ),
      );
      check(
        `${label}: ${state} has no invalid numeric display`,
        await page.$eval(
          highlights,
          (element) => !/NaN|Infinity|undefined/.test(element.textContent),
        ),
      );
    }
    check(`${label}: no browser errors`, errors.length === 0, errors.join("; "));
    check(`${label}: no external requests`, external.length === 0, external.join("; "));
    const csp = await page.evaluate(() => globalThis.__highlightCsp);
    check(`${label}: no CSP violations`, csp.length === 0, csp.join("; "));
    await page.close();
  }
} catch (error) {
  checks.push({
    name: "Completed highlight browser regression",
    pass: false,
    detail: String(error),
  });
  process.exitCode = 1;
  console.error(error);
} finally {
  await browser?.close();
  await rm(temp, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await writeFile(
    join(output, "checks.json"),
    JSON.stringify({ origin, checks }, null, 2) + "\n",
  );
}
