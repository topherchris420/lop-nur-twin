#!/usr/bin/env node
/** Run against the Vite dev server with node tools/blacksite-menu.mjs [origin].
 * Keep SwiftShader from spinning on the static lobby between assertions.
 * All interaction goes through the rendered buttons and keyboard. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import puppeteer from "puppeteer";

const require = createRequire(import.meta.url);
const url = new URL("/play?quality=2", process.argv[2] ?? "http://localhost:5173");
const browser = await puppeteer.launch({
  headless: "shell",
  protocolTimeout: 180000,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("GL Driver")) errors.push(m.text());
  });
  p.setDefaultTimeout(120000);
  const size = async (width, height) => {
    await p.setViewport({ width, height });
    // CSS viewport units and the canvas ResizeObserver update in successive
    // frames. Check the settled layout, including any scrollbar.
    await p.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
  };
  const ready = () => p.waitForSelector(".bs-deploy:enabled");
  const tool = (name) => '[aria-label="' + name + '"]';
  const frame = async () => {
    const prev = await p.evaluate(() => {
      const { game, r3f } = globalThis.__combat;
      r3f.invalidate();
      return game.frame;
    });
    await p.waitForFunction(
      (n) => globalThis.__combat.game.frame > n,
      { polling: 100 },
      prev,
    );
  };
  const checkLayout = async () => {
    const issues = await p.evaluate(async () => {
      const root = document.querySelector(".bs-menu");
      const issues = [];
      if (root.scrollWidth > root.clientWidth)
        issues.push([
          "horizontal overflow",
          innerWidth,
          root.clientWidth,
          root.scrollWidth,
          Array.from(root.querySelectorAll("*"))
            .filter((e) => e.getBoundingClientRect().right > root.clientWidth + 1)
            .map((e) => e.tagName + "." + String(e.className))
            .slice(0, 6),
        ]);
      if (document.querySelectorAll("main h1").length !== 1) issues.push("title");
      const report = await globalThis.axe.run(document);
      for (const v of report.violations)
        if (["serious", "critical"].includes(v.impact))
          issues.push([v.id, v.nodes.map((n) => n.target)]);
      return issues;
    });
    assert.deepEqual(issues, []);
  };
  await size(860, 580);
  await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await p.goto(url.href, { waitUntil: "domcontentloaded" });
  await ready();
  await p.waitForFunction(() => globalThis.__combat?.game?.frame >= 2);
  await p.evaluate(() => globalThis.__combat.r3f.setFrameloop("demand"));
  console.log("PASS loaded scene");
  await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  await checkLayout();
  console.log("PASS initial layout");
  await p.keyboard.press("Tab");
  assert.equal(
    await p.evaluate(() => document.activeElement.closest("nav") !== null),
    true,
  );
  for (const button of [
    tool("Keyboard controls"),
    ".bs-control",
    tool("Display and audio"),
  ]) {
    await p.click(button);
    await p.waitForSelector("dialog[open]");
    await checkLayout();
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog", { hidden: true });
    assert.equal(
      await p.evaluate((s) => document.activeElement.matches(s), button),
      true,
    );
  }
  console.log("PASS menu, focus restoration and accessibility");
  assert.equal(await p.$(".bs-screening video"), null);
  await p.click(".bs-film");
  await p.waitForSelector(".bs-screening[open] video[controls][playsinline]");
  await checkLayout();
  await p.keyboard.press("Escape");
  await p.waitForSelector(".bs-screening video", { hidden: true });
  assert.equal(await p.evaluate(() => document.activeElement.matches(".bs-film")), true);
  console.log("PASS Tower Yard opens on request and returns focus to the lobby");
  const pose = () => p.evaluate(() => globalThis.__combat.r3f.camera.position.toArray());
  const player = () =>
    p.evaluate(() => globalThis.__combat.game.player.position.toArray());
  const start = await player();
  const mark = await pose();
  await p.click(tool("Preview airfield"));
  assert.equal(await p.$(".bs-film"), null);
  await p.click(tool("Next view"));
  await frame();
  assert.notDeepEqual(await pose(), mark);
  await p.click(tool("Previous view"));
  await frame();
  assert.deepEqual(await pose(), mark);
  assert.deepEqual(await player(), start);
  await p.keyboard.press("Escape");
  await p.waitForSelector('.bs-menu[data-preview="false"]');
  await p.click(tool("Day, switch to night"));
  await p.click(tool("Night, switch to daylight"));
  // Check the scene's actual bind order as well as the lobby key. In a
  // free-for-all even a bot assigned blue must be wearing the opponent kit.
  const kits = () =>
    p.evaluate(() => {
      const teams = new Set();
      globalThis.__combat.game.characters.group.traverse((object) => {
        if (object.isSkinnedMesh) teams.add(object.material.name.split("-")[1]);
      });
      return [...teams].sort();
    });
  await p.click(".bs-modes button:nth-child(3)");
  await p.waitForFunction(() => globalThis.__combat.game.matchDirector?.freeForAll);
  assert.equal(await p.$(".bs-team-key .bs-ally"), null);
  assert.deepEqual(await kits(), ["red"]);
  await p.click(".bs-modes button:nth-child(2)");
  await p.waitForFunction(
    () => globalThis.__combat.game.matchDirector?.freeForAll === false,
  );
  assert.ok(await p.$(".bs-team-key .bs-ally"));
  assert.deepEqual(await kits(), ["blue", "red"]);
  assert.match(await p.$eval(".bs-rules", (e) => e.innerText), /200/i);
  console.log("PASS camera, reduced motion, lighting switch and mode selection");
  for (const [w, h] of [
    [390, 844],
    [320, 640],
  ]) {
    await size(w, h);
    await checkLayout();
    await p.click(".bs-control");
    await checkLayout();
    await p.click(".bs-done");
    await p.waitForSelector("dialog", { hidden: true });
  }
  console.log("PASS phone layouts");
  await size(880, 520);
  await p.click(tool("Display and audio"));
  for (const tier of [4, 3]) {
    const choice = tool("Graphics quality") + " button:nth-child(" + tier + ")";
    await p.click(choice);
    await p.waitForSelector(choice + '[aria-pressed="true"]');
    await ready();
    await frame();
    console.log("PASS quality choice", tier);
  }
  await p.locator(".bs-done").click();
  await p.waitForSelector("dialog", { hidden: true });
  // The short landscape viewport can leave Deploy below the fold. Wait for
  // the scroll and layout to settle before dispatching the pointer click.
  await p.locator(".bs-deploy:enabled").click();
  console.log(
    "After deploy",
    await p.evaluate(() => globalThis.__combat.store.getState().screen),
  );
  await p.waitForFunction(
    () => globalThis.__combat.store.getState().screen === "playing",
    { polling: 100, timeout: 20000 },
  );
  await frame();
  assert.notDeepEqual(await pose(), mark);
  await p.keyboard.press("Escape");
  await p.waitForSelector(".bs-overlay");
  assert.equal(
    await p.evaluate(() => globalThis.__combat.store.getState().screen),
    "paused",
  );
  console.log("PASS quality changes, deploy and pause");
  assert.equal(
    await p.evaluate(() => document.activeElement?.innerText.toLowerCase()),
    "resume",
  );
  await checkLayout();
  // At High, switching the preset in a paused match must shrink the actual
  // drawing buffer and drop the second shadow map and both probe grids.
  const checkPresets = async () => {
    const group = tool("Graphics preset");
    const standard = group + " button:first-child";
    const performance = group + " button:last-child";
    assert.ok(await p.$(standard + '[aria-pressed="true"]'));
    const match = await p.evaluateHandle(() => {
      const { game, r3f } = globalThis.__combat;
      return {
        world: game.world,
        director: game.matchDirector,
        epoch: game.playerSpawnEpoch,
        width: r3f.gl.domElement.width,
        height: r3f.gl.domElement.height,
      };
    });
    for (const reduced of [true, false]) {
      const button = reduced ? performance : standard;
      await p.locator(button).click();
      await p.waitForSelector(button + '[aria-pressed="true"]');
      await p.waitForFunction(
        (before, low) => {
          const { gl, scene } = globalThis.__combat.r3f;
          const { width, height } = gl.domElement;
          const lights = ["sun-near-cascade", "gi-near", "gi-far"];
          return (
            (low
              ? width < before.width && height < before.height
              : width === before.width && height === before.height) &&
            lights.every((name) => Boolean(scene.getObjectByName(name)) === !low)
          );
        },
        { polling: 100 },
        match,
        reduced,
      );
      await frame();
      assert.ok(
        await p.evaluate((before) => {
          const { game } = globalThis.__combat;
          return (
            game.world === before.world &&
            game.matchDirector === before.director &&
            game.playerSpawnEpoch === before.epoch
          );
        }, match),
      );
    }
    await match.dispose();
    console.log("PASS graphics presets change rendering and preserve the paused match");
  };
  for (const n of [1, 2, 3, 4]) {
    const button = ".bs-options button:nth-child(" + n + ")";
    await p.locator(button).click();
    await p.waitForSelector("dialog[open]");
    if (n === 1) await checkPresets();
    await checkLayout();
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog", { hidden: true });
    assert.equal(
      await p.evaluate(
        (sel) => document.activeElement === document.querySelector(sel),
        button,
      ),
      true,
    );
  }
  await p.locator(".bs-start button:last-child").click();
  await p.waitForSelector(".bs-overlay:not(.bs-pause)");
  await p.locator("::-p-text(Back)").click();
  await p.waitForSelector(".bs-pause");
  await size(320, 640);
  await checkLayout();
  await p.locator(".bs-leave").click();
  await p.locator(".bs-confirm button:first-of-type").click();
  await p.waitForSelector(".bs-leave");
  await p.locator(".bs-deploy").click();
  await p.waitForFunction(
    () => globalThis.__combat.store.getState().screen === "playing",
  );
  console.log("PASS pause dialogs, return path, leave cancellation and resume");
  await p.evaluateOnNewDocument(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === "webgl2" ? null : get.call(this, type, ...args);
    };
  });
  await p.reload({ waitUntil: "domcontentloaded" });
  await p.waitForSelector('main [role="alert"] a[href="/analysis"]');
  assert.ok(await p.$('main [role="alert"] a[href="/film/tower-yard/"]'));
  assert.equal(await p.$(".bs-deploy"), null);
  assert.deepEqual(errors, []);
  console.log("PASS WebGL fallback, no browser errors");
} finally {
  await browser.close();
}
