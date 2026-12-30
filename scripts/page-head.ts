/**
 * The head of each page as a search engine or a messaging app reads it, and the
 * two files that tell a crawler what is here. Pure functions over text, so the
 * tests can hold them to `src/lib/pageMeta.ts` without a build;
 * `write-pages.ts` does the reading and writing.
 */
import { PAGES, SHARE_CARDS, type PagePath } from "../src/lib/pageMeta";

/** Where the site is published when the build is not told otherwise. */
export const DEFAULT_ORIGIN = "https://lop-nur-twin.vercel.app";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/**
 * The address the pages call their own. `SITE_ORIGIN` is for anyone hosting the
 * build elsewhere; Vercel supplies the production domain itself, on previews
 * too, so a preview never asks to be indexed under its own address.
 */
export function siteOrigin(env: Record<string, string | undefined>): string {
  const vercel = env["VERCEL_PROJECT_PRODUCTION_URL"];
  const given = env["SITE_ORIGIN"] || (vercel ? `https://${vercel}` : DEFAULT_ORIGIN);
  const url = new URL(given);
  if (url.protocol !== "https:" && url.protocol !== "http:")
    throw new Error(`SITE_ORIGIN must be a web address, got ${given}`);
  return url.origin;
}

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The tags a link card is drawn from. */
export function cardTags(page: {
  title: string;
  description: string;
  url: string;
  image: string;
  alt: string;
  width: number;
  height: number;
}): string {
  const property = (name: string, value: string | number) =>
    `    <meta property="${name}" content="${escape(String(value))}" />`;
  return [
    `    <link rel="canonical" href="${escape(page.url)}" />`,
    property("og:type", "website"),
    property("og:site_name", "Lop Nur Twin"),
    property("og:title", page.title),
    property("og:description", page.description),
    property("og:url", page.url),
    property("og:image", page.image),
    property("og:image:width", page.width),
    property("og:image:height", page.height),
    property("og:image:alt", page.alt),
    `    <meta name="twitter:card" content="summary_large_image" />`,
    "",
  ].join("\n");
}

/** Replaces exactly one match, or stops the build: a silent miss is a wrong page. */
function replaceOnce(html: string, pattern: RegExp, to: string, what: string): string {
  const found = html.match(new RegExp(pattern, "g"))?.length ?? 0;
  if (found !== 1) throw new Error(`expected one ${what} in the page, found ${found}`);
  return html.replace(pattern, () => to);
}

/** `html`, the built `index.html`, as the page at `path` introduces itself. */
export function pageHtml(html: string, path: PagePath, origin: string): string {
  const { title, description, card } = PAGES[path];
  let page = replaceOnce(
    html,
    /<title>[^<]*<\/title>/,
    `<title>${escape(title)}</title>`,
    "title",
  );
  page = replaceOnce(
    page,
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escape(description)}" />`,
    "description",
  );
  return withTags(
    page,
    cardTags({
      title,
      description,
      url: `${origin}${path}`,
      image: `${origin}/share/${card}.jpg`,
      alt: SHARE_CARDS[card],
      width: CARD_WIDTH,
      height: CARD_HEIGHT,
    }),
  );
}

/** Adds `tags` to the end of a page's head, once. */
export function withTags(html: string, tags: string): string {
  if (html.includes('property="og:')) throw new Error("the page already has card tags");
  return replaceOnce(html, /[ \t]*<\/head>/, `${tags}  </head>`, "end of head");
}

/**
 * The films' pages. They are documents of their own, outside the app, so they
 * keep the title and description they were written with and gain only a card.
 */
export const FILM_PAGES = [
  {
    path: "/film/",
    image: "/film/poster.jpg",
    alt: "Title card of the film A Life Three Millimeters Long",
    width: 1920,
    height: 1080,
  },
  {
    path: "/film/tour/",
    image: "/share/tour.jpg",
    alt: SHARE_CARDS.tour,
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  {
    path: "/film/sleeve/",
    image: "/film/sleeve/poster.jpg",
    alt: "Beneath a gold moon, a young woman closes her eyes and holds a coat sleeve embroidered with waves to her ear.",
    width: 1280,
    height: 720,
  },
  {
    path: "/film/tower-yard/",
    image: "/film/tower-yard/poster.jpg",
    alt: "Blacksite gameplay from the player's chest camera below the striped control tower.",
    width: 1280,
    height: 720,
  },
] as const;

/** A film page as built, with a card made of its own words. */
export function filmHtml(
  html: string,
  film: (typeof FILM_PAGES)[number],
  origin: string,
): string {
  const own = (pattern: RegExp, what: string) => {
    const value = pattern.exec(html)?.[1];
    if (value === undefined) throw new Error(`${film.path} has no ${what}`);
    return value;
  };
  return withTags(
    html,
    cardTags({
      ...film,
      title: own(/<title>([^<]*)<\/title>/, "title"),
      description: own(/name="description"\s+content="([^"]*)"/, "description"),
      url: `${origin}${film.path}`,
      image: `${origin}${film.image}`,
    }),
  );
}

export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
}

/** Every route that is not `unlisted`, and all the films. */
export function sitemapXml(origin: string): string {
  const listed = Object.entries(PAGES).filter(([, page]) => !("unlisted" in page));
  const urls = [...listed.map(([path]) => path), ...FILM_PAGES.map((film) => film.path)]
    .map((path) => `  <url><loc>${escape(origin + path)}</loc></url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
