/**
 * After the build: one real HTML file per route, plus robots.txt and the
 * sitemap (`page-head.ts`).
 *
 * Every file is the built `index.html` with its own head. The same script loads
 * and the router reads the address, so a route behaves as it did when they all
 * shared one file. An address with no file still falls back to `index.html`.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PAGES, SHARE_CARDS, type PagePath } from "../src/lib/pageMeta";
import {
  FILM_PAGES,
  filmHtml,
  pageHtml,
  robotsTxt,
  siteOrigin,
  sitemapXml,
} from "./page-head";

const dist = path.resolve(process.argv[3] ?? "dist");
const origin = siteOrigin(process.env);

for (const card of Object.keys(SHARE_CARDS))
  if (!existsSync(path.join(dist, "share", `${card}.jpg`)))
    throw new Error(
      `write-pages: no picture for the ${card} card; see tools/share-cards.mjs`,
    );

const built = readFileSync(path.join(dist, "index.html"), "utf8");
const paths = Object.keys(PAGES) as PagePath[];
for (const route of paths) {
  const folder = path.join(dist, route);
  mkdirSync(folder, { recursive: true });
  writeFileSync(path.join(folder, "index.html"), pageHtml(built, route, origin));
}

for (const film of FILM_PAGES) {
  const file = path.join(dist, film.path, "index.html");
  writeFileSync(file, filmHtml(readFileSync(file, "utf8"), film, origin));
}

writeFileSync(path.join(dist, "robots.txt"), robotsTxt(origin));
writeFileSync(path.join(dist, "sitemap.xml"), sitemapXml(origin));
console.log(`pages: ${paths.length} routes, robots.txt and sitemap.xml for ${origin}`);
