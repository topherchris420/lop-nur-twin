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
      assert.match(
        await page.$eval(guide, (x) => x.innerText),
        /back to today/i,
        "The guide says where Finish leads before it goes there",
      );
      await tapGuide("Finish");
      await page.waitForSelector(guide, { hidden: true });
      // The lesson is over: the airfield is whole again, with nothing to undo.
      // Read once the page has answered the tap, however slowly it draws.
      const panelSays = (text) =>
        page.waitForFunction(
          (wanted) =>
            document.querySelector(".telemetry-panel")?.innerText.includes(wanted),
          { timeout: 20_000 },
          text,
        );
      await panelSays("Current model");

      // A date set on purpose has a way back on screen, panels folded or not.
      await page.goto(new URL(`/?snapshot=${date}&tour=0`, origin).href, {
        waitUntil: "domcontentloaded",
      });
      await page.waitForSelector("#hud-panels-toggle", { timeout: 60_000 });
      const wayBack = (scope) =>
        page.evaluateHandle(
          (selector) =>
            [...document.querySelectorAll(`${selector} button`)].find(
              (button) => button.textContent.trim() === "Back to the present",
            ) ?? null,
          scope,
        );
      const inTimeline = (await wayBack(".timeline-panel")).asElement();
      assert(inTimeline, `${device}: the open timeline has no way back`);
      if ((await page.$eval("#hud-panels-toggle", (x) => x.ariaExpanded)) === "true")
        await page.tap("#hud-panels-toggle");
      await panelSays(`As of ${date}`);
      const back = (await wayBack(".telemetry-panel")).asElement();
      assert(back, `${device}: the folded panels have no way back`);
      const box = await back.boundingBox();
      assert(box.height >= 40, `${device}: the way back is ${box.height}px tall`);
      await back.tap();
      await panelSays("Current model");
      assert.equal(
        (await wayBack(".telemetry-panel")).asElement(),
        null,
        `${device}: the way back stays after it is used`,
      );
      assert.equal(
        await page.evaluate(() => document.activeElement?.id),
        "hud-panels-toggle",
        "Focus stays with the panel when its button goes",
      );

      // A link that promises the table opens at it, not ten screens above.
      await page.goto(new URL("/?tour=1", origin).href, {
        waitUntil: "domcontentloaded",
      });
      const table = await page.waitForSelector(
        `${guide} a[href="/analysis#table-heading"]`,
        {
          timeout: 60_000,
        },
      );
      await table.tap();
      await page.waitForFunction(
        () => {
          const top = document
            .getElementById("table-heading")
            ?.getBoundingClientRect().top;
          return location.pathname === "/analysis" && top >= 0 && top < innerHeight / 2;
        },
        { timeout: 30_000 },
      );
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
