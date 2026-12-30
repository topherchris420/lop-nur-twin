#!/usr/bin/env node
/**
 * Plays Blacksite the way a phone does: fingers on glass, no keyboard, no mouse
 * and no Pointer Lock API, which iOS does not have. Every action goes through
 * the on-screen controls, and every check reads what the soldier then did.
 *
 * Run against the Vite dev server, which exposes the match:
 *   node tools/blacksite-touch.mjs http://localhost:5173
 */
import assert from "node:assert/strict";
import puppeteer, { KnownDevices } from "puppeteer";

const origin = process.argv[2] ?? "http://localhost:5173";
const url = new URL("/play?quality=0", origin).href;

const browser = await puppeteer.launch({
  headless: "shell",
  protocolTimeout: 120_000,
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle"],
});

/** The match as the checks need it, read off the dev handle. */
const read = (page) =>
  page.evaluate(() => {
    const { game } = globalThis.__combat;
    const p = game.player;
    return {
      frame: game.frame,
      x: p.position.x,
      y: p.position.y,
      z: p.position.z,
      yaw: p.yaw,
      pitch: p.pitch,
      stance: p.stance,
      weapon: p.weaponId,
      ammo: game.hud.ammo,
      ads: game.adsProgress,
    };
  });

/** Waits for the match to show it, however slowly this machine draws. */
async function until(page, what, test, ...args) {
  try {
    await page.waitForFunction(
      (source, rest) => {
        const { game } = globalThis.__combat;
        return new Function(`return (${source})`)()(game, ...rest);
      },
      { polling: 100, timeout: 45_000 },
      test.toString(),
      args,
    );
  } catch (error) {
    throw new Error(`${what}: ${JSON.stringify(await read(page))}`, { cause: error });
  }
}

async function play(name) {
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.evaluateOnNewDocument(() => {
      delete Element.prototype.requestPointerLock;
    });
    await page.emulate(KnownDevices[name]);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
    // An empty field: nobody shoots the player while the controls are measured.
    await page.waitForFunction(() => globalThis.__combat, { timeout: 60_000 });
    await page.evaluate(() => globalThis.__combat.store.getState().setBotCount(0));
    await (await page.waitForSelector(".bs-deploy:enabled", { timeout: 60_000 })).tap();
    await page.waitForSelector(".bs-touch");
    await until(page, "the match runs", (game) => game.player.alive && game.frame > 2);
    // Software WebGL draws two frames a second and each advances the match by at
    // most 0.05 s. The checks read the match and the page, never the picture.
    await page.evaluate(() => {
      globalThis.__combat.r3f.gl.render = () => {};
    });

    // Nothing a thumb needs is cut off, covered or too small to hit.
    const crowded = await page.$$eval(".bs-touch button", (buttons) =>
      buttons.flatMap((button) => {
        const box = button.getBoundingClientRect();
        const hit = document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        );
        const fits =
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth &&
          box.bottom <= innerHeight;
        return fits && box.width >= 44 && box.height >= 44 && button.contains(hit)
          ? []
          : [button.textContent || button.ariaLabel];
      }),
    );
    assert.deepEqual(crowded, [], `${name}: controls out of reach`);

    const client = await page.createCDPSession();
    const fingers = new Map();
    const send = (type) =>
      client.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: [...fingers].map(([id, [x, y]]) => ({ id, x, y })),
      });
    const down = async (id, x, y) => {
      fingers.set(id, [x, y]);
      await send("touchStart");
    };
    const drag = async (id, x, y) => {
      fingers.set(id, [x, y]);
      await send("touchMove");
    };
    const up = async (id) => {
      fingers.delete(id);
      await send(fingers.size ? "touchMove" : "touchEnd");
    };
    const centre = async (selector) => {
      const box = await (await page.$(selector)).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    };
    const { width, height } = page.viewport();
    const button = (action) => centre(`[data-action="${action}"]`);
    const tap = async (id, action) => {
      await down(id, ...(await button(action)));
      await up(id);
    };

    // Walk with one thumb and look with the other, at the same time.
    const start = await read(page);
    await down(1, width * 0.2, height * 0.7);
    await drag(1, width * 0.2, height * 0.7 - 80);
    await until(
      page,
      "the stick walks",
      (game, x, z) =>
        Math.hypot(game.player.position.x - x, game.player.position.z - z) > 1,
      start.x,
      start.z,
    );
    await down(2, width * 0.6, height * 0.4);
    await drag(2, width * 0.6 + 60, height * 0.4);
    await until(
      page,
      "a drag to the right turns right",
      (game, yaw) => game.player.yaw < yaw - 0.1,
      start.yaw,
    );
    await up(2);
    await up(1);
    await until(page, "letting go stops", (game) => game.player.speed < 0.2);

    // Fire is held, and its own finger steers.
    const before = await read(page);
    const [fx, fy] = await button("fire");
    await down(1, fx, fy);
    await until(
      page,
      "fire empties the magazine",
      (game, ammo) => game.hud.ammo < ammo - 1,
      before.ammo,
    );
    await drag(1, fx - 60, fy);
    await until(
      page,
      "the fire thumb steers",
      (game, yaw) => game.player.yaw > yaw + 0.1,
      before.yaw,
    );
    await up(1);
    await tap(1, "reload");
    await until(
      page,
      "reload fills the magazine",
      (game, ammo) => game.hud.ammo >= ammo,
      before.ammo,
    );

    await tap(1, "aim");
    await until(page, "aim stays up after the tap", (game) => game.adsProgress > 0.9);
    assert.equal(
      await page.$eval('[data-action="aim"]', (x) => x.ariaPressed),
      "true",
      `${name}: the aim button says it is on`,
    );
    await tap(1, "aim");
    await until(page, "aim comes down", (game) => game.adsProgress < 0.1);

    await tap(1, "crouch");
    await until(page, "crouch", (game) => game.player.stance === "crouch");
    await tap(1, "crouch");
    await until(page, "stand", (game) => game.player.stance === "stand");
    const ground = (await read(page)).y;
    await tap(1, "jump");
    await until(page, "jump", (game, y) => game.player.position.y > y + 0.15, ground);
    await tap(1, "swap");
    await until(page, "swap", (game, id) => game.player.weaponId !== id, before.weapon);

    // The way out is on screen, and nothing is still held when play resumes.
    await down(1, width * 0.2, height * 0.7);
    await drag(1, width * 0.2, height * 0.7 - 80);
    await (await page.$(".bs-touch-pause")).tap();
    await page.waitForSelector("#bs-paused");
    assert.equal(await page.$(".bs-touch"), null, `${name}: controls leave with play`);
    await up(1);
    await (await page.$(".bs-pause .bs-deploy")).tap();
    await page.waitForSelector(".bs-touch");
    await until(page, "no thumb, no walking", (game) => game.player.speed < 0.2);

    // A call or another app: come back to a paused match, not a lost one.
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForSelector("#bs-paused");
    assert.ok(
      await page.$('.bs-back[href="/"]'),
      `${name}: a paused match leads back to the twin`,
    );
    assert.deepEqual(errors, []);
    console.log(
      `PASS ${name}: walked, looked, fired, aimed, paused and got out by touch`,
    );
  } finally {
    await context.close();
  }
}

/** A mouse keeps the screen to itself. */
async function desktop() {
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    await page.setViewport({ width: 960, height: 540 });
    await page.goto(`${url}&autoplay=1`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => globalThis.__combat?.store.getState().screen === "playing",
      { timeout: 60_000 },
    );
    assert.equal(await page.$(".bs-touch"), null, "no touch controls with a mouse");
    console.log("PASS desktop: no touch controls");
  } finally {
    await context.close();
  }
}

try {
  // Three matches loading at once starve each other on a small machine.
  await Promise.all([play("iPhone 13"), play("iPhone SE landscape")]);
  await desktop();
} finally {
  await browser.close();
}
