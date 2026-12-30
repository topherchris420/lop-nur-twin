import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PAGES, SHARE_CARDS, type PagePath } from "../src/lib/pageMeta";
import { RUNWAYS, STRIPS } from "../src/lib/layout";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  DEFAULT_ORIGIN,
  FILM_PAGES,
  filmHtml,
  pageHtml,
  robotsTxt,
  siteOrigin,
  sitemapXml,
  withTags,
} from "./page-head";

const read = (path: string) => readFileSync(path, "utf8");
const index = read("index.html");
const paths = Object.keys(PAGES) as PagePath[];
const ORIGIN = "https://twin.test";

/** Width and height from a JPEG's frame header. */
function jpegSize(path: string): [number, number] {
  const bytes = readFileSync(path);
  for (let i = 2; i < bytes.length;) {
    const marker = bytes.readUInt16BE(i);
    if (marker >= 0xffc0 && marker <= 0xffc2)
      return [bytes.readUInt16BE(i + 7), bytes.readUInt16BE(i + 5)];
    i += 2 + bytes.readUInt16BE(i + 2);
  }
  throw new Error(`${path} has no frame header`);
}

describe("how each page introduces itself", () => {
  it("covers every route, and nothing that is not one", () => {
    const routes = readdirSync("src/routes")
      .filter((file) => file.endsWith(".tsx") && !file.startsWith("__"))
      .map((file) => (file === "index.tsx" ? "/" : `/${file.replace(/\.tsx$/, "")}`));
    expect([...paths].sort()).toEqual(routes.sort());
  });

  it("gives every page its own words, short enough to be shown whole", () => {
    const of = (key: "title" | "description") => paths.map((p) => PAGES[p][key]);
    expect(new Set(of("title")).size).toBe(paths.length);
    expect(new Set(of("description")).size).toBe(paths.length);
    for (const path of paths) {
      expect(PAGES[path].title.length, path).toBeLessThanOrEqual(75);
      expect(PAGES[path].description.length, path).toBeLessThanOrEqual(200);
    }
  });

  it("calls a simulation, a game or a reconstruction what it is", () => {
    const says = (path: PagePath, what: RegExp) =>
      expect(PAGES[path].description, path).toMatch(what);
    says("/", /reconstruction, not operational data/i);
    says("/analysis", /reconstruction, not operational data/i);
    says("/play", /fictional/i);
    says("/evaluation", /fictional/i);
    says("/noeterra", /simulation, not historical evidence/i);
    says("/live", /simulated/i);
    says("/metrology", /simulated/i);
    says("/read-respond", /synthetic/i);
    says("/collision-lab", /digital/i);
    says("/guide", /digital/i);
  });

  it("has a picture of the right size for every card, and no others", () => {
    const made = readdirSync("public/share").map((file) => file.replace(/\.jpg$/, ""));
    expect(made.sort()).toEqual(Object.keys(SHARE_CARDS).sort());
    for (const card of made)
      expect(jpegSize(`public/share/${card}.jpg`), card).toEqual([
        CARD_WIDTH,
        CARD_HEIGHT,
      ]);
    const films = FILM_PAGES.flatMap(
      ({ image }) => /share\/(.*)\.jpg/.exec(image)?.[1] ?? [],
    );
    const used = new Set<string>([...paths.map((path) => PAGES[path].card), ...films]);
    expect([...used].sort()).toEqual(made.sort());
  });
});

describe("the written pages", () => {
  it.each(paths)("%s carries its own title, description, address and card", (path) => {
    const html = pageHtml(index, path, ORIGIN);
    const count = (text: string) => html.split(text).length - 1;
    expect(count("<title>")).toBe(1);
    expect(count('name="description"')).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}${path}" />`);
    expect(html).toContain(
      `<meta property="og:image" content="${ORIGIN}/share/${PAGES[path].card}.jpg" />`,
    );
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
    expect(html.indexOf('property="og:')).toBeLessThan(html.indexOf("</head>"));
    // Everything after the head is the one app, whichever page this is.
    expect(html.slice(html.indexOf("</head>"))).toBe(
      index.slice(index.indexOf("</head>")),
    );
  });

  it("gives the films a card in their own words", () => {
    const sources = [
      "docs/media/fly-film/watch.html",
      "film/tour/index.html",
      "public/film/sleeve/index.html",
      "public/film/tower-yard/index.html",
    ];
    FILM_PAGES.forEach((film, i) => {
      const source = read(sources[i]!);
      const title = /<title>([^<]*)</.exec(source)![1]!;
      const html = filmHtml(source, film, ORIGIN);
      expect(html).toContain(`<meta property="og:title" content="${title}" />`);
      expect(html).toContain(`content="${ORIGIN}${film.image}"`);
    });
  });

  it.each([
    ["/film/sleeve/", "what-the-sleeve-heard.mp4"],
    ["/film/tower-yard/", "tower-yard.mp4"],
  ])("ships the film, caption track and poster for %s", (address, file) => {
    const film = FILM_PAGES.find(({ path }) => path === address)!;
    const dir = `public${film.path}`;
    const player = read(`${dir}index.html`);
    expect(film.image).toBe(`${film.path}poster.jpg`);
    expect(jpegSize(`public${film.image}`)).toEqual([film.width, film.height]);
    expect(player).toMatch(/<video\b[^>]*\sposter="\.\/poster\.jpg"/);
    expect(/<(?:video|source)\b[^>]*\ssrc="([^"]+)"/.exec(player)?.[1]).toBe(`./${file}`);
    expect(statSync(`${dir}${file}`).size).toBeGreaterThan(0);
    expect(player).toMatch(/<track\b[^>]*\ssrc="\.\/captions\.vtt"/);
    expect(read(`${dir}captions.vtt`)).toMatch(/^WEBVTT\s/);
  });

  it("escapes what the words contain", () => {
    expect(pageHtml(index, "/read-respond", ORIGIN)).toContain(
      "<title>Read &amp; Respond · Lop Nur Twin</title>",
    );
  });

  it("starts from a page that already names the twin", () => {
    // `index.html` is what `bun run dev` serves and what an unknown address gets.
    expect(index).toContain(`<title>${PAGES["/"].title}</title>`);
    expect(index.replace(/\s+/g, " ")).toContain(`content="${PAGES["/"].description}"`);
  });

  it("refuses to write a page it does not understand", () => {
    expect(() => pageHtml("<html><head></head></html>", "/", ORIGIN)).toThrow(/title/);
    const once = pageHtml(index, "/", ORIGIN);
    expect(() => withTags(once, "")).toThrow(/already/);
  });
});

describe("the address the pages call their own", () => {
  it("is the one given, then Vercel's production domain, then the public demo", () => {
    expect(siteOrigin({})).toBe(DEFAULT_ORIGIN);
    // The container's build argument is an empty string when nobody passes one.
    expect(siteOrigin({ SITE_ORIGIN: "" })).toBe(DEFAULT_ORIGIN);
    expect(siteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "twin.example" })).toBe(
      "https://twin.example",
    );
    expect(
      siteOrigin({
        SITE_ORIGIN: "https://own.example/path/",
        VERCEL_PROJECT_PRODUCTION_URL: "twin.example",
      }),
    ).toBe("https://own.example");
    expect(() => siteOrigin({ SITE_ORIGIN: "javascript:alert(1)" })).toThrow();
  });

  it("is what robots.txt and the sitemap use, for every listed route", () => {
    expect(robotsTxt(ORIGIN)).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    const map = sitemapXml(ORIGIN);
    for (const path of paths)
      expect(map.includes(`<loc>${ORIGIN}${path}</loc>`), path).toBe(
        path !== "/metrology",
      );
    for (const film of FILM_PAGES)
      expect(map).toContain(`<loc>${ORIGIN}${film.path}</loc>`);
  });
});

describe("the servers and the installed app", () => {
  it("nginx answers a route with its page and a folder with a redirect", () => {
    const nginx = read("deploy/nginx.conf");
    expect(nginx).toContain("try_files $uri $uri/index.html /index.html;");
    // Documents that load their files by relative address need the final slash;
    // a route served from a folder must not be sent to one.
    const folders = /location ~ \^\/\(([^)]*)\)\(\/\|\$\)/.exec(nginx)?.[1]?.split("|");
    const documents = readdirSync("public").filter((name) =>
      existsSync(`public/${name}/index.html`),
    );
    expect(folders?.sort()).toEqual([...documents, "film"].sort());
    for (const folder of folders ?? []) expect(paths).not.toContain(`/${folder}`);
  });

  it("the app manifest names icons that exist and routes that are real", () => {
    const manifest = JSON.parse(read("public/app-manifest.json")) as {
      icons: { src: string }[];
      shortcuts: { url: string }[];
    };
    for (const { src } of manifest.icons)
      expect(existsSync(`public${src}`), src).toBe(true);
    for (const { url } of manifest.shortcuts) expect(paths).toContain(url);
    for (const [, href] of index.matchAll(/<link rel="[^"]*icon"[^>]*href="([^"]+)"/g))
      expect(existsSync(`public${href}`), href).toBe(true);
    expect(index).toContain('<link rel="manifest" href="/app-manifest.json" />');
  });

  it("the icon and the loading mark draw the site's runways, all three", () => {
    const drawn = (text: string) =>
      [...text.matchAll(/ d="(M[^"]+)"/g)].map((match) => match[1]);
    const icon = drawn(read("public/icon.svg"));
    expect(icon).toHaveLength(RUNWAYS.length + STRIPS.length);
    expect(drawn(index)).toEqual(icon);
  });
});
