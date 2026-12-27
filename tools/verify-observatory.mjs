/** Private, network-disabled browser gate for the single-file demonstration.
 * Build with tools/offline-observatory.mjs first. No provider or study inputs. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";
const require = createRequire(import.meta.url);
const [file, ...rest] = process.argv.slice(2);
if (!file || rest.length) throw new Error("Supply the offline Observatory HTML file");
const html = await readFile(file, "utf8");
assert.match(html, /connect-src 'none'/);
const browser = await puppeteer.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl"],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const issues = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("data:")) issues.push("request " + r.url().slice(0, 80));
  });
  page.on("console", (m) => {
    if (m.type() === "error") issues.push(m.text().slice(0, 200));
  });
  page.on("pageerror", (e) => issues.push(e.message));
  const wait = (selector) => page.waitForSelector(selector, { visible: true });
  const text = () => page.$eval("dialog.os", (d) => d.innerText);
  const count = (selector) => page.$$eval(selector, (x) => x.length);
  async function click(label, within = "dialog.os") {
    const button = await page.waitForFunction(
      (label, scope) =>
        [...document.querySelectorAll(scope + " button")].find(
          (b) => b.offsetWidth && !b.disabled && b.innerText.trim().startsWith(label),
        ),
      {},
      label,
      within,
    );
    await button.asElement().evaluate((b) => b.scrollIntoView({ block: "center" }));
    await button.asElement().click();
  }
  const viewport = (width, height) => page.setViewport({ width, height });
  const inspect = async (name) => {
    const overflow = await page.$eval("dialog.os", (d) => d.scrollWidth - d.clientWidth);
    assert(overflow <= 1, name + " overflows horizontally by " + overflow);
    const failures = await page.evaluate(async () => {
      const result = await globalThis.axe.run(document, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
        resultTypes: ["violations"],
      });
      return result.violations
        .filter((v) => ["serious", "critical"].includes(v.impact))
        .map((v) => [v.id, v.nodes.slice(0, 3).map((n) => n.target)]);
    });
    assert.deepEqual(failures, [], name + " " + JSON.stringify(failures));
    assert.deepEqual(issues, []);
    console.log("Checked", name);
  };
  const confirm = async (label) => {
    await wait(".io-decision");
    assert.equal(await page.$eval(".io-decision .os-primary", (b) => b.disabled), true);
    const code = await page.$eval(".io-decision label strong", (x) => x.innerText);
    await page.type(".io-decision input", code);
    await click(label, ".io-decision");
  };
  const commons = (label) => click(label, ".rc-nav");
  const tab = (label) => click(label, ".io-mast");
  await viewport(1440, 970);
  await page.setOfflineMode(true);
  await page.setContent(html);
  await wait(".io-diagram");
  await page.evaluate(await readFile(require.resolve("axe-core/axe.min.js"), "utf8"));
  assert.doesNotMatch(await text(), /New session/);
  assert.match(await text(), /OFFLINE DEMONSTRATION/);
  await inspect("desktop charter");
  for (const [width, height] of [
    [320, 700],
    [390, 844],
    [810, 900],
  ]) {
    await viewport(width, height);
    const locations = await page.$$eval(".io-person", (nodes) =>
      nodes.map((n) => {
        const { x, y, width, height } = n.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("button")
          ?.dataset.person;
      }),
    );
    assert.equal(new Set(locations.filter(Boolean)).size, 4, "Four selectable map nodes");
    await inspect(width + "px map");
  }
  await viewport(390, 844);
  await click("Jasmine", ".io-diagram");
  assert.match(await text(), /Does the clock/);
  await click("James", ".io-diagram");
  await click("Review charter");
  assert.equal(await count(".io-post"), 0);
  await click("Authorize group");
  await click("Answer invitation");
  await page.keyboard.press("Enter");
  await wait('[data-event="experiment"]');
  await click("Name the pattern");
  await click("Hold salon");
  await wait(".io-print");
  await inspect("contact print");
  await click("Run to review");
  await click("Pause");
  assert.equal(await count(".io-controls .os-primary"), 0);
  await click("Redirect");
  await click("Resume");
  await click("Hold salon");
  await wait(".io-verse");
  assert.equal(await count('[data-event="salon"]'), 2);
  await click("Run to review");
  await wait(".io-decision");
  assert.equal(await count(".io-controls"), 1);
  await inspect("mobile decision");
  await confirm("Approve and adopt");
  await click("Review rollback");
  await confirm("Confirm rollback");
  await wait('[data-event="rollback"]');
  await inspect("rollback");
  await tab("Exchange");
  await click("Next group");
  assert.equal(await page.$eval(".io-form label:last-child select", (e) => e.value), "");
  const choice = ".io-form label:last-child select";
  await page.select(choice, await page.$eval(choice, (e) => e.options[1].value));
  await click("Review charter");
  assert.match(await text(), /Reversed at/);
  await click("Authorize with reviewed context");
  await click("Answer invitation");
  await wait('[data-event="decline"]');
  await click("Answer invitation");
  await click("Run worksheet");
  await click("Name the pattern");
  assert.match(await text(), /Excluded from method evaluation/);
  await viewport(1280, 850);
  await inspect("second group");
  await tab("Glossary");
  await inspect("glossary");
  await click("First use");
  assert.equal(await count(".io-controls"), 0);
  await click("Return to present");
  await click("Reject");
  await page.type(".io-confirm input", "Retain the dissent.");
  await click("Record rejection");
  await click("End", ".io-controls");
  await click("End demonstration");
  assert.match(await text(), /Read-only record/);
  await tab("Study");
  await inspect("study desk");
  assert.equal(await count(".io-pairs button"), 0);
  if (await count(".io-attached")) {
    await click("Open included comparison");
    await wait(".io-paired");
    assert.equal(await count(".io-pairs button"), 24);
    assert.match(await text(), /Scripted calibration/i);
    await inspect("included scripted comparison");
    await viewport(320, 700);
    await click("20", ".io-pairs");
    assert.match(await text(), /Pair 20 · Fixed/);
    await inspect("mobile pair comparison");
    await click("Clear comparison");
    assert.equal(await count(".io-paired"), 0);
    await click("Open included comparison");
    await tab("Exchange");
    await tab("Study");
    assert.equal(await count(".io-paired"), 0);
    await viewport(1280, 850);
  }
  await commons("Gallery");
  await wait(".io-gallery");
  assert.equal(await count(".io-gallery .io-piece"), 2);
  await inspect("gallery");
  await commons("Notebooks");
  await wait(".io-notebook");
  await page.select(".rc-paper select", "4");
  await page.type(".rc-paper textarea", "First counterexample.");
  await click("File with James");
  await click("Trace event #4");
  await wait(".io-time");
  assert.match(await text(), /Event 4 of/);
  await commons("Archive");
  const copy = await page.$eval('[aria-label="Local notebook JSON"]', (t) =>
    JSON.parse(t.value),
  );
  assert.equal(copy.schema, "rain-commons-notebook/v2");
  assert.doesNotMatch(JSON.stringify(copy), /rain-organization-summary/);
  assert.equal(copy.notes[0].citation.sha256, copy.observatory.events[3].sha256);
  assert.equal(copy.observatory.events.at(-1).data.type, "end");
  assert.equal(
    copy.observatory.events.filter((e) => e.kind === "run.recorded").length,
    3,
  );
  assert.equal(copy.sessions.length, 0);
  await commons("Workbench");
  await click("Research graph", ".rc-bench-nav");
  await wait(".rg-map");
  assert.match(await text(), /Synthetic research graph/i);
  await click("Benchmark", ".rg-tabs");
  await click("Run benchmark", ".rg-bench");
  await wait(".rg-table");
  await commons("Board");
  await click("Compare twelve systems");
  assert.equal(
    await page.$eval('.rc-bench-nav [aria-pressed="true"]', (b) => b.innerText),
    "Archived survey",
  );
  await commons("Archive");
  await click("Read The Memory of Sound", ".pa-entry");
  await wait(".pa-salon");
  assert.match(await text(), /ChatGPT discussion in one shared context/);
  await click("Next turn", ".pa-salon");
  await commons("Observatory");
  await wait(".io-diagram");
  assert.match(await text(), /Read-only record/);
  await commons("Archive");
  const afterSalon = await page.$eval('[aria-label="Local notebook JSON"]', (t) =>
    JSON.parse(t.value),
  );
  assert.deepEqual(
    afterSalon,
    copy,
    "Graph results and the external salon stay separate",
  );
  await click("Close", ".os-title");
  await click("Start another", "main");
  await wait(".io-diagram");
  assert.match(await text(), /0 \/ 80 events/);
  await commons("Archive");
  assert.equal(
    await page.$eval(
      '[aria-label="Local notebook JSON"]',
      (t) => JSON.parse(t.value).notes.length,
    ),
    0,
  );
  assert.deepEqual(issues, []);
  console.log("Verified isolated visits, provenance and operator controls. No requests.");
} finally {
  await browser.close();
}
