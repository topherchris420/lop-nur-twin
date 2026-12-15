#!/usr/bin/env node
/** Run after building, with a loopback-only preview:
 * node tools/first-visit-phone.mjs http://127.0.0.1:4173
 */
import assert from "node:assert/strict";
import puppeteer, { KnownDevices } from "puppeteer";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:4173");
assert(
  origin.protocol === "http:" &&
    ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) &&
    !origin.username &&
    !origin.password,
  "Use a loopback preview, not a deployed or live research service",
);

const browser = await puppeteer.launch({
  headless: "shell",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-gl=angle",
    "--use-angle=swiftshader",
  ],
});

try {
  for (const device of ["iPhone 13", "iPhone SE"]) {
    const context = await browser.createBrowserContext();
    try {
      const page = await context.newPage();
      await page.emulate(KnownDevices[device]);
      await page.emulateMediaFeatures([
        { name: "prefers-reduced-motion", value: "reduce" },
      ]);
      await page.setRequestInterception(true);
      page.on("request", (request) => {
        if (
          new URL(request.url()).origin !== origin.origin ||
          request.method() !== "GET"
        ) {
          void request.abort("blockedbyclient");
        } else void request.continue();
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));

      const guide = '[data-guide="first-visit-guide"]';
      const dossier = '[role="region"][aria-label^="Claim inspector:"]';
      const tapGuide = async (label) => {
        const handle = await page.waitForFunction(
          (scope, text) =>
            [...document.querySelectorAll(`${scope} button`)].find(
              (button) => button.textContent.trim() === text && !button.disabled,
            ),
          { timeout: 20_000 },
          guide,
          label,
        );
        const button = handle.asElement();
        try {
          assert(button, `Missing guide button: ${label}`);
          assert(
            await button.evaluate((element) => {
              const box = element.getBoundingClientRect();
              const hit = document.elementFromPoint(
                box.x + box.width / 2,
                box.y + box.height / 2,
              );
              return element === hit || element.contains(hit);
            }),
            `${device}: another panel covers ${label}`,
          );
          await button.tap();
        } finally {
          await handle.dispose();
        }
      };

      // The product deliberately hides the automatic offer from an automated
      // browser; this is its documented override in a fresh browser context.
      await page.goto(new URL("/?tour=1", origin).href, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector(guide, { visible: true, timeout: 60_000 });
      assert(await page.evaluate(() => navigator.maxTouchPoints > 0));
      await tapGuide("Start the guide");
      await tapGuide("Turn on the lens");
      await tapGuide("Show Crew accommodation A");
      await page.waitForSelector(dossier, { visible: true });

      const clearance = await page.evaluate(
        (guideSelector, dossierSelector) =>
          document.querySelector(guideSelector).getBoundingClientRect().top -
          document.querySelector(dossierSelector).getBoundingClientRect().bottom,
        guide,
        dossier,
      );
      assert(clearance >= 0, `${device}: claim overlaps guide by ${-clearance}px`);
      await tapGuide("Next");
      const rewindHandle = await page.waitForFunction(
        (scope) =>
          [...document.querySelectorAll(`${scope} button`)]
            .map((button) => button.textContent.trim())
            .find((text) => /^Rewind to \d{4}-\d{2}-\d{2}$/.test(text)),
        { timeout: 20_000 },
        guide,
      );
      const rewind = await rewindHandle.jsonValue();
      await rewindHandle.dispose();
      await tapGuide(rewind);
      const date = rewind.slice("Rewind to ".length);
      const timeline = await page.$eval(
        '[aria-labelledby="timeline-heading"]',
        (x) => x.innerText,
      );
      assert(timeline.includes(date));
      assert.match(
        await page.$eval(dossier, (x) => x.innerText),
        /Drawn as an outline\./,
      );
      await tapGuide("Next");
      await tapGuide("Finish");
      await page.waitForSelector(guide, { hidden: true });
      assert.deepEqual(errors, []);
      console.log(
        `PASS ${device}: four touch steps, ${Math.round(clearance)}px dossier clearance, ${date} outline`,
      );
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
