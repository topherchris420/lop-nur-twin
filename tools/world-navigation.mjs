#!/usr/bin/env node
/** Navigation regression against a local dev or production preview server.
 * Uses real WebGL and browser input. External requests and research writes are
 * blocked; the garden check verifies its new-tab destination, not its service.
 * node tools/world-navigation.mjs             owns an offline production preview
 * node tools/world-navigation.mjs --dev       owns an offline development server
 * node tools/world-navigation.mjs http://127.0.0.1:4194
 * Add --screenshots to capture desktop, phone and landscape review images.
 * --discovery-only isolates the original console and coordinate entrances.
 * --discovery-only --no-webgl runs a separately labeled semantic fallback probe;
 * it cannot establish that the normal renderer gate or the Site Index works.
 */
import puppeteer from "puppeteer";
import { spawn } from "node:child_process";
import { openSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const givenOrigin = process.argv[2]?.startsWith("http") ? process.argv[2] : null;
const origin = new URL(givenOrigin ?? "http://127.0.0.1:4194").origin;
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(origin).hostname))
  throw new Error("Navigation regression requires a loopback server");
const screenshots = process.argv.includes("--screenshots");
const discoveryOnly = process.argv.includes("--discovery-only");
const noWebGL = process.argv.includes("--no-webgl");
if (noWebGL && !discoveryOnly)
  throw new Error("--no-webgl requires --discovery-only; the full gate must use WebGL");
const out = noWebGL ? "shots/world-navigation-no-webgl" : "shots/world-navigation";
const webglMode = noWebGL ? "disabled" : "software";
const limitations = noWebGL
  ? [
      "Supplemental semantic fallback only; this does not establish a pass of the normal WebGL gate.",
      "The twin intentionally omits Site Index when WebGL is unavailable; coordinates are checked through the telemetry resolver instead.",
    ]
  : [];
const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const checks = [],
  errors = [],
  requests = [],
  writes = [],
  browserStderr = [];
const STDERR_TAIL_CHARS = 8192;
const menu = 'nav[aria-label="World switcher"]';
const trigger = ".world-switcher-trigger";
const expected = [
  "Lop Nur",
  "Bethesda",
  "R.A.I.N. Lab",
  "Noeterra",
  "Blacksite",
  "Eva's garden",
  "ECHO",
  "Read & Respond",
];
let browser, server, page;
let completed = false;
let failure = null;
const check = (name, passed, detail = "") => {
  checks.push({ name, passed: Boolean(passed), detail });
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${detail ? ": " + detail : ""}`);
  if (!passed) throw new Error(name + (detail ? ": " + detail : ""));
};

async function openBrowser() {
  browser = await puppeteer.launch({
    headless: "shell",
    pipe: true,
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--disable-dev-shm-usage",
      "--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE 127.0.0.1, EXCLUDE localhost",
      ...(noWebGL ? ["--disable-webgl", "--disable-webgl2"] : []),
    ],
  });
  const stderr = { browser: browserStderr.length + 1, tail: "" };
  browserStderr.push(stderr);
  browser.process()?.stderr?.on("data", (chunk) => {
    stderr.tail = (stderr.tail + String(chunk)).slice(-STDERR_TAIL_CHARS);
  });
  page = await browser.newPage();
  page.setDefaultTimeout(60000);
  await page.setViewport(
    screenshots ? { width: 1280, height: 800 } : { width: 800, height: 600 },
  );
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, "hardwareConcurrency", { get: () => 2 });
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.setRequestInterception(true);
  page.on("request", (request) => {
    requests.push(request.url());
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) {
      writes.push({ url: request.url(), method: request.method() });
      void request.abort("blockedbyclient");
    } else if (
      request.url().startsWith("http") &&
      new URL(request.url()).origin !== origin
    ) {
      void request.abort("blockedbyclient");
    } else void request.continue();
  });
}

async function closeBrowser() {
  if (browser) {
    // A stalled software renderer must not leave an owned browser/server behind.
    let closing;
    await Promise.race([
      browser.close(),
      new Promise((resolve) => {
        closing = setTimeout(() => {
          browser.process()?.kill("SIGKILL");
          resolve();
        }, 5000);
      }),
    ]);
    clearTimeout(closing);
  }
  browser = undefined;
}

try {
  await mkdir(out, { recursive: true });
  if (!givenOrigin) {
    const fd = openSync(`${out}/server.log`, "w");
    server = spawn(
      process.execPath,
      [
        "node_modules/vite/bin/vite.js",
        ...(process.argv.includes("--dev") ? [] : ["preview"]),
        "--host",
        "127.0.0.1",
        "--port",
        "4194",
        "--strictPort",
        // The navigation suite owns a separate offline server alongside CI's preview.
        "--bypass-lock",
      ],
      { env: { ...process.env, RAIN_RUNTIME: "off" }, stdio: ["ignore", fd, fd] },
    );
  }
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server && (server.exitCode !== null || server.signalCode !== null))
      throw new Error(`Navigation server exited before startup. See ${out}/server.log`);
    try {
      if ((await fetch(origin)).ok) {
        ready = true;
        break;
      }
    } catch {
      /* starting */
    }
    await delay(100);
  }
  if (!ready) throw new Error("Local navigation server did not become ready");
  await openBrowser();
  const wait = (predicate, ...args) =>
    page.waitForFunction(predicate, { polling: 100 }, ...args);
  const active = () => page.evaluate(() => document.activeElement?.textContent?.trim());
  const currentLayers = () => page.evaluate(() => history.state?.lopNurLayers ?? []);
  const twinSurface = noWebGL
    ? 'nav[aria-label="Explore the model without WebGL"]'
    : trigger;
  const open = async () => {
    console.log("Opening Worlds");
    await page.click(trigger);
    await page.waitForSelector(menu);
    await wait(
      () =>
        document.activeElement ===
        document.querySelector('nav[aria-label="World switcher"] button'),
    );
  };
  const clickChoice = async (title) => {
    const handle = await page.evaluateHandle(
      (title) =>
        [
          ...document.querySelectorAll(
            'nav[aria-label="World switcher"] button, nav[aria-label="World switcher"] a',
          ),
        ].find((item) => item.querySelector("span span")?.textContent === title),
      title,
    );
    const element = handle.asElement();
    if (!element) throw new Error("Missing world choice " + title);
    await element.click();
    await handle.dispose();
  };
  const backToTwin = async () => {
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForSelector(twinSurface);
  };
  const camera = () =>
    page.$$eval(".telemetry-row", (rows) =>
      rows
        .slice(0, 4)
        .map((row) => row.textContent)
        .join("|"),
    );
  // Camera, telemetry and the HUD update in separate frame callbacks. Drain
  // that pipeline before comparing values, including on slow software WebGL.
  const renderFrames = () =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          let remaining = 4;
          const frame = () => {
            if (--remaining === 0) resolve();
            else requestAnimationFrame(frame);
          };
          requestAnimationFrame(frame);
        }),
    );
  const isCity = (url) => /\/src\/bethesda\/App\.tsx|\/App-[^/]+\.js/.test(url);
  const isLab = (url) => /\/LabApp(?:\.tsx|-[^/]+\.js)/.test(url);

  if (!discoveryOnly) {
    await page.goto(origin + "/?quality=0", { waitUntil: "domcontentloaded" });
    await page.waitForSelector(trigger);
    await wait(
      () =>
        document.querySelector(".telemetry-row")?.textContent?.includes("—") === false,
    );
    check(
      "twin starts without city or lab chunks",
      !requests.some(isCity) && !requests.some(isLab),
    );
    check(
      "twin starts without research runtime requests",
      !requests.some((url) => url.includes("/api/rain/")),
    );
    check(
      "Play Blacksite remains a direct toolbar link",
      Boolean(await page.$('a[aria-label="Play Blacksite"]')),
    );
    await open();
    const names = await page.$$eval(menu + " li", (items) =>
      items.map((item) => item.querySelector("span span")?.textContent),
    );
    check(
      "disclosure contains all eight destinations",
      JSON.stringify(names) === JSON.stringify(expected),
      JSON.stringify(names),
    );
    check(
      "open disclosure still leaves city and lab lazy",
      !requests.some(isCity) && !requests.some(isLab),
    );
    check(
      "opening moves keyboard focus to the current world",
      (await active()).startsWith("Lop Nur"),
    );
    await page.evaluate(axeSource);
    const violations = await page.evaluate(async () => {
      const result = await window.axe.run({
        include: [[".world-switcher-trigger"], ['nav[aria-label="World switcher"]']],
      });
      return result.violations.filter((item) =>
        ["critical", "serious"].includes(item.impact),
      );
    });
    check(
      "world disclosure passes serious/critical axe checks",
      violations.length === 0,
      JSON.stringify(violations),
    );
    if (screenshots) await page.screenshot({ path: `${out}/desktop-menu.png` });
    // Keep the interaction pass within the same desktop layout at a smaller
    // raster budget; optional captures still include the full-width final UI.
    await page.setViewport({ width: 800, height: 600 });

    await page.keyboard.down("Shift");
    await page.keyboard.press("Tab");
    await page.keyboard.up("Shift");
    check(
      "Shift+Tab from the first choice returns to the trigger",
      (await active()) === "Worlds",
    );
    await page.keyboard.press("Tab");
    check(
      "Tab from the open trigger returns to the first choice",
      (await active()).startsWith("Lop Nur"),
    );
    for (let i = 0; i < expected.length; i++) await page.keyboard.press("Tab");
    check("Tab reaches the field guide footer", (await active()).includes("Field guide"));
    await page.keyboard.press("Tab");
    check(
      "Tab reaches the art film without fetching its media",
      (await active()).includes("What the Sleeve Heard") &&
        (await page.evaluate(() =>
          document.activeElement?.matches(
            'a[href="/film/sleeve/"][target="_blank"][rel~="noopener"][rel~="noreferrer"]',
          ),
        )) &&
        !requests.some((url) => url.startsWith(origin + "/film/sleeve/")),
    );
    await page.keyboard.press("Tab");
    check(
      "Tab after the portal continues to Play Blacksite",
      (await active()).includes("Play"),
    );
    check("Tab departure closes the disclosure", !(await page.$(menu)));
    await open();
    await page.keyboard.press("Escape");
    check(
      "Escape closes and restores the trigger",
      !(await page.$(menu)) && (await active()) === "Worlds",
    );
    await open();
    await page.mouse.click(8, 400);
    await wait(() =>
      document.activeElement?.classList.contains("world-switcher-trigger"),
    );
    check(
      "outside canvas click closes without lost focus",
      !(await page.$(menu)) && (await active()) === "Worlds",
    );

    await page.keyboard.down("w");
    await delay(200);
    await open();
    await renderFrames();
    const position = await camera();
    await delay(350);
    await renderFrames();
    const heldPosition = await camera();
    check(
      "opening clears an already held camera key",
      position === heldPosition,
      JSON.stringify({ before: position, after: heldPosition }),
    );
    await page.keyboard.up("w");
    await page.keyboard.down("ArrowRight");
    await delay(350);
    await page.keyboard.up("ArrowRight");
    await renderFrames();
    await page.keyboard.press("2");
    check(
      "list keyboard input leaves camera and mode unchanged",
      position === (await camera()) &&
        (await page.$eval(
          'button[aria-label="Free-fly orbit (1)"]',
          (button) => button.getAttribute("aria-pressed") === "true",
        )),
    );
    await page.keyboard.press("v");
    await wait(() => !document.querySelector(".world-switcher-trigger"));
    check("V hides both the menu and its trigger", !(await page.$(menu)));
    check("V moves focus to Show panels", (await active()).startsWith("Show panels"));
    await page.keyboard.press("v");
    await page.waitForSelector(trigger);
    check("restoring panels keeps the menu closed", !(await page.$(menu)));

    await page.keyboard.press("2");
    await wait(() =>
      document.querySelector(".telemetry-footer")?.textContent?.includes("FIRST PERSON"),
    );
    await page.keyboard.down("w");
    await delay(200);
    await open();
    check(
      "opening Worlds in first-person mode does not capture the pointer",
      await page.evaluate(() => document.pointerLockElement === null),
    );
    await renderFrames();
    const firstPersonPosition = await camera();
    await delay(350);
    await renderFrames();
    const heldFirstPersonPosition = await camera();
    check(
      "opening clears an already held first-person movement key",
      firstPersonPosition === heldFirstPersonPosition,
      JSON.stringify({ before: firstPersonPosition, after: heldFirstPersonPosition }),
    );
    await page.keyboard.up("w");
    await page.keyboard.down("ArrowRight");
    await delay(350);
    await page.keyboard.up("ArrowRight");
    await renderFrames();
    const nextFirstPersonPosition = await camera();
    check(
      "world choices stop new first-person movement keys",
      firstPersonPosition === nextFirstPersonPosition,
      JSON.stringify({ before: firstPersonPosition, after: nextFirstPersonPosition }),
    );
    await page.keyboard.press("Escape");
    await page.keyboard.press("1");
    await wait(() =>
      document
        .querySelector(".telemetry-footer")
        ?.textContent?.includes("FREE-FLY ORBIT"),
    );

    for (const [width, height] of [
      [390, 844],
      [320, 568],
      [844, 390],
    ]) {
      await page.setViewport({ width, height });
      await open();
      const layout = await page.evaluate(() => {
        const box = (selector) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width };
        };
        const items = [
          ...document.querySelectorAll(
            ".topbar-controls > button, .topbar-controls > a, .world-switcher-trigger",
          ),
        ].map((item) => {
          const r = item.getBoundingClientRect();
          return { x: r.x, right: r.right };
        });
        return {
          menu: box('nav[aria-label="World switcher"]'),
          toolbar: box(".topbar-controls"),
          overflow: document.documentElement.scrollWidth > innerWidth,
          overlaps: items.some((item, i) =>
            items
              .slice(i + 1)
              .some(
                (other) =>
                  Math.min(item.right, other.right) - Math.max(item.x, other.x) > 1,
              ),
          ),
        };
      });
      check(
        `menu and toolbar fit ${width}×${height}`,
        !layout.overflow &&
          !layout.overlaps &&
          layout.menu.x >= 0 &&
          layout.menu.right <= width &&
          layout.menu.bottom <= height &&
          layout.toolbar.x >= 0 &&
          layout.toolbar.right <= width,
        JSON.stringify(layout),
      );
      if (screenshots)
        await page.screenshot({ path: `${out}/menu-${width}x${height}.png` });
      await page.keyboard.press("Escape");
    }
    await page.setViewport({ width: 800, height: 600 });
    await open();
    await clickChoice("Lop Nur");
    check(
      "current-world action leaves the twin and history unchanged",
      (await currentLayers()).length === 0 && Boolean(await page.$(trigger)),
    );

    await open();
    const gardenLink = await page.$eval(`${menu} a[target="_blank"]`, (link) => ({
      href: link.href,
      rel: link.rel,
    }));
    check(
      "garden link retains opener and referrer isolation",
      gardenLink.rel.split(/\s+/).includes("noopener") &&
        gardenLink.rel.split(/\s+/).includes("noreferrer"),
    );
    let requestedGarden = "";
    const popupPromise = browser.waitForTarget(
      (target) => {
        const requested = target.url();
        if (target.type() !== "page" || requested !== gardenLink.href) return false;
        // Capture the actual navigation before blocked external DNS can replace
        // the new page's URL with chrome-error://chromewebdata/.
        requestedGarden = requested;
        return true;
      },
      { timeout: 15000 },
    );
    await clickChoice("Eva's garden");
    const popup = await (await popupPromise).page();
    check(
      "garden opens its external observer in a new tab",
      popup !== page &&
        requestedGarden === "https://bethesda-garden-viewer.ciao-chris.chatgpt.site/",
      JSON.stringify({ requested: requestedGarden, offlineResult: popup.url() }),
    );
    await popup.close();
    await page.bringToFront();
    check(
      "garden activation leaves focus on Worlds",
      (await active()) === "Worlds" && !(await page.$(menu)),
    );

    await open();
    const guidePopupPromise = browser.waitForTarget(
      (target) => target.type() === "page" && target.url() === origin + "/guide",
    );
    await page.keyboard.down("Control");
    try {
      await page.click(`${menu} a[href="/guide"]`);
    } finally {
      await page.keyboard.up("Control");
    }
    const guidePopup = await (await guidePopupPromise).page();
    check("modified internal link activation opens another tab", guidePopup !== page);
    await guidePopup.close();
    await page.bringToFront();
    check(
      "modified internal link leaves the twin with focus on Worlds",
      new URL(page.url()).pathname === "/" &&
        (await active()) === "Worlds" &&
        !(await page.$(menu)),
    );

    for (const [title, path, heading, content] of [
      ["Noeterra", "/noeterra", "Noeterra", "#nt-worlds"],
      ["Blacksite", "/play", "Blacksite", '.bs-setup[aria-label="Match setup"]'],
      ["ECHO", "/live", "The Bethesda fly, live", "aside footer"],
      ["Read & Respond", "/read-respond", "Read", "main button"],
    ]) {
      await open();
      await clickChoice(title);
      await wait((path) => location.pathname === path, path);
      await wait(
        (heading) => document.querySelector("h1")?.textContent?.includes(heading),
        heading,
      );
      await page.waitForSelector(content);
      check(
        `${title} reaches its rendered destination`,
        new URL(page.url()).pathname === path &&
          // ECHO's page carries the menu itself, so it is never a dead end.
          Boolean(await page.$(trigger)) === (title === "ECHO"),
      );
      await backToTwin();
    }

    await open();
    await clickChoice("Bethesda");
    await page.waitForSelector('[data-bethesda="active"]');
    check(
      "Bethesda menu entry adds only the city layer",
      JSON.stringify(await currentLayers()) === '["anomaly"]',
    );
    check(
      "Bethesda menu entry leaves the lab unmounted and unloaded",
      !(await page.$('[data-rain-lab="active"]')) && !requests.some(isLab),
    );
    check(
      "city entry starts no research runtime request",
      !requests.some((url) => url.includes("/api/rain/")),
    );
    await backToTwin();

    await open();
    await clickChoice("R.A.I.N. Lab");
    await page.waitForSelector('[data-rain-lab="active"]');
    check(
      "lab entry creates both city and lab history layers",
      JSON.stringify(await currentLayers()) === '["anomaly","rain-lab"]',
      JSON.stringify(await currentLayers()),
    );
    await page.evaluate(() => {
      window.__navigationCity = window.__bethesda?.sim;
    });
    await page.goBack({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-bethesda="active"]');
    await wait(() => !document.querySelector('[data-rain-lab="active"]'));
    check(
      "Back leaves lab for its same city history entry",
      JSON.stringify(await currentLayers()) === '["anomaly"]',
    );
    const sameCity = await page.evaluate(
      () =>
        !window.__navigationCity || window.__navigationCity === window.__bethesda?.sim,
    );
    check(
      "Back preserves the existing city instance when dev inspection is available",
      sameCity,
    );
    await backToTwin();

    for (const formerLayer of ["city", "lab"]) {
      await page.goForward({ waitUntil: "domcontentloaded" });
      await wait(() => (history.state?.lopNurLayers ?? []).length === 0);
      check(
        `Forward does not reopen the closed ${formerLayer} session`,
        Boolean(await page.$(trigger)) &&
          !(await page.$('[data-bethesda="active"]')) &&
          !(await page.$('[data-rain-lab="active"]')),
      );
    }

    // The worlds that are layers over the twin, chosen from a page that is not it.
    await open();
    await clickChoice("ECHO");
    await wait(() => location.pathname === "/live");
    await page.waitForSelector(trigger);
    await open();
    check(
      "ECHO's page offers every world and marks its own",
      await page.evaluate((expected) => {
        const nav = document.querySelector('nav[aria-label="World switcher"]');
        const here = [...nav.querySelectorAll("li")].filter((item) =>
          item.textContent.endsWith("Current"),
        );
        return (
          nav.querySelectorAll("li").length === expected &&
          here.length === 1 &&
          here[0].querySelector("span span").textContent === "ECHO"
        );
      }, expected.length),
    );
    await clickChoice("R.A.I.N. Lab");
    await page.waitForSelector('[data-rain-lab="active"]');
    check(
      "the lab chosen on ECHO's page opens over the twin with both layers",
      new URL(page.url()).pathname === "/" &&
        JSON.stringify(await currentLayers()) === '["anomaly","rain-lab"]',
      JSON.stringify(await currentLayers()),
    );
    await page.goBack({ waitUntil: "domcontentloaded" });
    await wait(() => !document.querySelector('[data-rain-lab="active"]'));
    await backToTwin();
    check(
      "Back from there reaches the twin, with nothing left to reopen",
      (await currentLayers()).length === 0 && !(await page.$('[data-bethesda="active"]')),
    );
    await page.goBack({ waitUntil: "domcontentloaded" });
    await wait(() => location.pathname === "/live");
    check("a second Back returns to ECHO's page", true);
    await page.waitForSelector('main a[href="/"]');
    await page.click('main a[href="/"]');
    await page.waitForSelector(".topbar-controls");
    check(
      "ECHO's page links back to the twin itself",
      new URL(page.url()).pathname === "/" && (await currentLayers()).length === 0,
    );

    // The legacy entrances are an independent scenario. A fresh process avoids
    // accumulating software WebGL contexts across all the prior world visits.
    await closeBrowser();
    await openBrowser();
  }
  await page.goto(origin + "/?quality=0", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(twinSurface);
  if (noWebGL) {
    console.log(
      "SUPPLEMENTAL no-WebGL discovery probe; normal renderer gate remains separate",
    );
    const contexts = await page.evaluate(() =>
      ["webgl", "webgl2", "experimental-webgl"].map((type) =>
        Boolean(document.createElement("canvas").getContext(type)),
      ),
    );
    check(
      "supplemental browser has WebGL disabled",
      contexts.every((available) => !available),
      JSON.stringify(contexts),
    );
    await wait(
      () =>
        !document.querySelector(".world-switcher-trigger") &&
        !document.querySelector('button[aria-label="Site index"]'),
    );
    check(
      "fallback omits the Worlds and Site Index controls",
      !(await page.$(trigger)) &&
        !(await page.$('button[aria-label="Site index"]')) &&
        !(await page.$("#site-index")),
    );
  }

  await page.keyboard.press("Backquote");
  await page.waitForSelector("#anomaly-coordinate");
  await page.type("#anomaly-coordinate", "resolve bethesda");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-bethesda="active"]');
  check("resolve bethesda console shortcut remains available", true);
  // The city marker precedes WebGL initialization. Let actual frames finish
  // before dispatching keyboard input into the city, including on software GPUs.
  if (!noWebGL) await renderFrames();
  await page.keyboard.press("Backquote");
  await page.waitForSelector("#city-event");
  await page.type("#city-event", "resolve r.a.i.n.");
  await page.keyboard.press("Enter");
  await page.waitForSelector('[data-rain-lab="active"]');
  check("resolve r.a.i.n. console shortcut remains available", true);
  await page.goBack({ waitUntil: "domcontentloaded" });
  await wait(() => !document.querySelector('[data-rain-lab="active"]'));
  await backToTwin();

  if (noWebGL) {
    await page.keyboard.press("Backquote");
    await page.waitForSelector("#anomaly-coordinate");
    await page.type("#anomaly-coordinate", "38.9847,-77.0947");
    await page.keyboard.press("Enter");
    await page.waitForSelector('[data-bethesda="active"]');
    check("fallback coordinates resolve Bethesda through the telemetry console", true);
  } else {
    await page.click('button[aria-label="Site index"]');
    await page.waitForSelector("#site-index-search");
    await page.type("#site-index-search", "38.9847,-77.0947");
    const coordinate = await page.evaluateHandle(() =>
      [...document.querySelectorAll("#site-index button")].find((button) =>
        button.textContent.includes("UNRESOLVED FEATURE"),
      ),
    );
    await coordinate.asElement().click();
    await page.waitForSelector('[data-bethesda="active"]');
    check("Site Index coordinate entrance remains available", true);
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(twinSurface);
  check(
    "reload does not restore a city or lab session",
    !(await page.$('[data-bethesda="active"]')) && (await currentLayers()).length === 0,
  );
  check(
    "navigation attempted no research writes",
    writes.length === 0,
    JSON.stringify(writes),
  );
  check(
    "navigation produced no uncaught browser errors",
    errors.length === 0,
    JSON.stringify(errors),
  );
  completed = true;
} catch (error) {
  failure = String(error);
  console.error(error);
  if (page) {
    try {
      console.error(
        await Promise.race([
          page.evaluate(() => ({
            url: location.href,
            active: document.activeElement?.outerHTML.slice(0, 500),
            visibility: document.visibilityState,
            text: document.body.innerText.slice(0, 2500),
          })),
          delay(3000).then(() => ({ diagnostics: "Browser unresponsive after 3s" })),
        ]),
      );
      if (screenshots)
        await Promise.race([
          page.screenshot({ path: `${out}/failure.png` }),
          delay(3000).then(() => {
            throw new Error("Failure screenshot diagnostic exceeded 3s");
          }),
        ]);
    } catch (captureError) {
      console.error("Failure capture:", String(captureError));
    }
  }
  process.exitCode = 1;
} finally {
  try {
    await closeBrowser();
  } catch (error) {
    failure ??= String(error);
    process.exitCode = 1;
  } finally {
    server?.kill();
  }
  if (failure) {
    for (const stderr of browserStderr)
      if (stderr.tail)
        console.error(`Browser ${stderr.browser} stderr tail:\n${stderr.tail}`);
  }
  await writeFile(
    `${out}/results.json`,
    JSON.stringify(
      {
        scope: discoveryOnly ? "discovery-only" : "all",
        mode: process.argv.includes("--dev") ? "dev" : "preview",
        webgl: webglMode,
        limitations,
        completed,
        failure,
        checks,
        errors,
        writes,
        requests,
        browserStderr,
      },
      null,
      2,
    ) + "\n",
  );
}
