#!/usr/bin/env node
/**
 * The pictures a link to this site is drawn with, and the app's icons.
 *
 *   node tools/share-cards.mjs                    -> all of them
 *   node tools/share-cards.mjs --only icons       (icons | twin | blacksite | noeterra | live | guide | wall-test | read-respond | tour)
 *   node tools/share-cards.mjs --origin http://localhost:5199
 *
 * It writes public/share/*.jpg at the size every messaging app asks for, and
 * public/icon.svg with its PNG sizes. Each card is a page of the site or a
 * still this repository already publishes, never an illustration, and one that
 * shows a simulation or a game says so on the picture: a card is often seen
 * without the words around it.
 *
 * These are the only images the app publishes for itself, and nothing in the
 * app loads one. The scene stays procedural; these are for programs that draw a
 * link without running it.
 *
 * `blacksite` and `live` start from stills that `tools/shots.mjs` and
 * `tools/readme-media.mjs` took; the rest are captured from the dev server
 * (`bun run dev`), and `noeterra` needs its engine built (`bun run noeterra:wasm`). The icon is the
 * site's own runway triangle, drawn from `src/lib/layout.ts`.
 */
import puppeteer from "puppeteer";
import { mkdir, readFile, writeFile } from "node:fs/promises";

await import("../scripts/ts-hooks.mjs");
const { RUNWAYS, STRIPS } = await import("../src/lib/layout.ts");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : fallback;
}
const origin = arg("origin", "http://localhost:5173");
const only = arg("only", null);
const wanted = (name) => only === null || only === name;
const WIDTH = 1200;
const HEIGHT = 630;

await mkdir("public/share", { recursive: true });
const browser = await puppeteer.launch({
  headless: "shell",
  args: ["--no-sandbox", "--enable-unsafe-swiftshader", "--use-gl=angle"],
});

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

/** The three runways on a rounded square; `inset` is the margin around them. */
function iconSvg({ inset, radius }) {
  const size = 512;
  const segments = [...STRIPS, ...RUNWAYS];
  const xs = segments.flatMap((s) => [s.from[0], s.to[0]]);
  const zs = segments.flatMap((s) => [s.from[1], s.to[1]]);
  const [left, top] = [Math.min(...xs), Math.min(...zs)];
  const span = Math.max(Math.max(...xs) - left, Math.max(...zs) - top);
  const scale = (size - 2 * inset) / span;
  const at = ([x, z]) =>
    `${(inset + (x - left) * scale).toFixed(1)} ${(inset + (z - top) * scale).toFixed(1)}`;
  const line = (s, colour, width) =>
    `  <path d="M${at(s.from)} L${at(s.to)}" stroke="${colour}" stroke-width="${width}" />`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" fill="none" stroke-linecap="round">`,
    `  <rect width="${size}" height="${size}" rx="${radius}" fill="#211d16" />`,
    ...STRIPS.map((s) => line(s, "#e5ae58", 26)),
    ...RUNWAYS.map((s) => line(s, "#f4efdf", 46)),
    `</svg>`,
    "",
  ].join("\n");
}

async function icons() {
  const page = await browser.newPage();
  const png = async (svg, size, path) => {
    await page.setViewport({ width: size, height: size });
    await page.setContent(
      `<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    await writeFile(path, await page.screenshot({ omitBackground: true }));
    console.log(path);
  };
  const rounded = iconSvg({ inset: 104, radius: 96 });
  // A phone cuts its own shape out of these, so they reach every corner and
  // keep the runways inside the part no shape removes.
  const square = iconSvg({ inset: 132, radius: 0 });
  await writeFile("public/icon.svg", rounded);
  console.log("public/icon.svg");
  await png(rounded, 192, "public/icon-192.png");
  await png(rounded, 512, "public/icon-512.png");
  await png(square, 512, "public/icon-maskable-512.png");
  await png(square, 180, "public/apple-touch-icon.png");
  await page.close();
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

const dataUrl = (bytes, type) =>
  `data:image/${type};base64,${Buffer.from(bytes).toString("base64")}`;

/** Cards that show the mapped city, which is built from OpenStreetMap data. */
const MAPPED = new Set(["live", "guide", "wall-test"]);

async function save(page, name) {
  if (MAPPED.has(name))
    await page.evaluate(() => {
      const credit = document.createElement("div");
      credit.textContent = "Map data © OpenStreetMap contributors";
      credit.style.cssText =
        "position:fixed;right:12px;bottom:10px;z-index:99;padding:3px 8px;border-radius:4px;background:rgb(17 14 10 / 78%);color:#f4efdf;font:400 15px/1.4 Inter,system-ui,sans-serif";
      document.body.append(credit);
    });
  const path = `public/share/${name}.jpg`;
  await writeFile(path, await page.screenshot({ type: "jpeg", quality: 82 }));
  console.log(path);
  await page.close();
}

/** Words over a picture, set the way the arrival sets them. */
async function compose(name, { image, place, title, line, basis }) {
  const page = await browser.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT });
  await page.setContent(`<!doctype html><style>
    * { margin: 0; box-sizing: border-box; }
    body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; color: #f4efdf; background: #14120e; }
    .picture { position: absolute; inset: 0; background: url("${image}") ${place}; }
    .shade { position: absolute; inset: 0; background:
      radial-gradient(980px 700px at 0% 100%, rgb(17 14 10 / 90%), rgb(17 14 10 / 74%) 42%, transparent),
      linear-gradient(0deg, rgb(17 14 10 / 60%), transparent 45%); }
    .words { position: absolute; left: 64px; right: 64px; bottom: 56px; }
    h1 { font: 400 132px/0.94 Georgia, "Times New Roman", serif; letter-spacing: -0.045em; }
    p { margin-top: 22px; max-width: 760px; font: 400 34px/1.35 Inter, system-ui, sans-serif; text-wrap: balance; }
    small { display: block; margin-top: 24px; font: 500 19px/1.4 "JetBrains Mono", ui-monospace, monospace;
      letter-spacing: 0.12em; text-transform: uppercase; color: rgb(244 239 223 / 82%); }
  </style><div class="picture"></div><div class="shade"></div>
  <div class="words"><h1>${title}</h1><p>${line}</p><small>${basis}</small></div>`);
  await save(page, name);
}

/** A page at the card's shape; a larger `zoom` shows less of it, bigger. */
async function open(path, zoom = 1) {
  const page = await browser.newPage();
  await page.setViewport({
    width: Math.round(WIDTH / zoom),
    height: Math.round(HEIGHT / zoom),
    deviceScaleFactor: zoom,
  });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.goto(origin + path, { waitUntil: "domcontentloaded", timeout: 60_000 });
  return page;
}
const settle = (ms) => new Promise((done) => setTimeout(done, ms));

if (wanted("icons")) await icons();

if (wanted("twin")) {
  const page = await open("/?tour=1&quality=3");
  await page.waitForSelector(".arrival", { timeout: 90_000 });
  await page.addStyleTag({ content: ".hud-dock { visibility: hidden !important; }" });
  await settle(8000);
  const image = dataUrl(await page.screenshot(), "png");
  await page.close();
  await compose("twin", {
    image,
    place: "center / cover",
    title: "Lop Nur",
    line: "A desert airfield, rebuilt in 3D from public sources.",
    basis: "A reconstruction, not operational data",
  });
}

if (wanted("noeterra")) {
  const page = await open("/noeterra?scenario=tarim-77bc&play=observe&seed=1");
  await page.waitForSelector("#nt-events", { timeout: 45_000 });
  // The map alone, without the panels around it: it is the page's largest drawing.
  await page.evaluate(() => {
    const area = (svg) => svg.clientWidth * svg.clientHeight;
    const drawings = [...document.querySelectorAll("main svg")];
    drawings.sort((a, b) => area(b) - area(a))[0]?.setAttribute("data-card-map", "");
  });
  await page.addStyleTag({
    content:
      "main * { visibility: hidden !important; } [data-card-map], [data-card-map] * { visibility: visible !important; }",
  });
  await settle(2500);
  const image = dataUrl(await page.screenshot(), "png");
  await page.close();
  await compose("noeterra", {
    image,
    place: "38% 42% / 1560px auto",
    title: "Noeterra",
    line: "Rule the kingdom of Loulan in 77 BC, or watch history take another turn.",
    basis: "An alternate-history simulation",
  });
}

const STILLS = {
  blacksite: {
    file: "docs/media/readme/gallery/blacksite.jpg",
    // The part of the frame between the match's own readouts.
    place: "-281px -93px / 1482px auto",
    title: "Blacksite",
    line: "Play a match on the airfield, in your browser.",
    basis: "A fictional first-person game",
  },
  live: {
    file: "docs/media/live-fly/clay-close.webp",
    place: "-100px -400px / 1800px auto",
    title: "One fly, live",
    line: "It has a life of its own, and everyone watches the same one.",
    basis: "A live simulation",
  },
};
for (const [name, { file, ...words }] of Object.entries(STILLS)) {
  if (!wanted(name)) continue;
  const type = file.endsWith(".webp") ? "webp" : "jpeg";
  await compose(name, { image: dataUrl(await readFile(file), type), ...words });
}

if (wanted("tour")) {
  const page = await browser.newPage();
  await page.setViewport({ width: WIDTH, height: HEIGHT });
  const poster = dataUrl(await readFile("film/tour/poster.webp"), "webp");
  await page.setContent(
    `<style>body{margin:0;height:100vh;background:url("${poster}") center/cover}</style>`,
  );
  await save(page, "tour");
}

/** Pages whose first screen is already a poster. */
const PAGES = {
  guide: { path: "/guide?tour=0", zoom: 1 },
  "wall-test": { path: "/collision-lab", zoom: 1 },
  "read-respond": { path: "/read-respond", zoom: 1.25 },
};
for (const [name, { path, zoom }] of Object.entries(PAGES)) {
  if (!wanted(name)) continue;
  const page = await open(path, zoom);
  await page.waitForSelector("h1", { timeout: 60_000 });
  await settle(3500);
  await save(page, name);
}

await browser.close();
