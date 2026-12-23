/**
 * What each address is called and how it introduces itself: the browser tab,
 * a search result, and the card a messaging app draws when someone pastes a
 * link. One entry per route, and the only place either is written.
 *
 * The routes read their titles from here. `scripts/write-pages.ts` writes the
 * rest into a real HTML file per route after the build, because the programs
 * that draw link cards do not run scripts, and until they could read a page of
 * their own every address on this site introduced itself as the same one.
 *
 * A description says what a visitor will find and what kind of thing it is.
 * These lines travel without the labels the pages carry, so a simulation or a
 * game has to say so here as well.
 */

export interface PageMeta {
  title: string;
  description: string;
  card: ShareCard;
  /** Reached only by a link someone was given: left out of the sitemap. */
  unlisted?: true;
}

/** The pictures in `public/share/`, made by `tools/share-cards.mjs`. */
export const SHARE_CARDS = {
  twin: "A desert airfield seen from the air: a control tower, two large halls and an apron, with the words Lop Nur",
  blacksite:
    "First-person view down a rifle across the airfield, with the words Blacksite, a fictional game",
  noeterra: "A relief map divided into coloured realms, with the word Noeterra",
  live: "A fly standing on the edge of a rooftop above a street, with the words One fly, live",
  guide: "The field guide's opening page: The day ECHO got out, beside a map of a path",
  "wall-test":
    "The wall test: a building footprint drawn as a wireframe, with probe results",
  "read-respond": "Read & Respond: can you tell when a fly is about to flee?",
  tour: "Opening frame of the film The World Kept the Record",
} as const;

export type ShareCard = keyof typeof SHARE_CARDS;

export const PAGES = {
  "/": {
    title: "Lop Nur Twin — public-source digital twin",
    description:
      "A desert airfield, rebuilt in 3D from public sources. Choose any building to see what is known, what is inferred and where the record runs out. A reconstruction, not operational data.",
    card: "twin",
  },
  "/guide": {
    title: "Field guide · Lop Nur Twin",
    description:
      "Start here. Follow a digital fly out of the building that trapped it, then choose a world to explore: an airfield, a city, a lab, a civilization or a game.",
    card: "guide",
  },
  "/play": {
    title: "Blacksite — illustrative simulation on the Lop Nur public-source model",
    description:
      "A fictional first-person game on a reconstructed desert airfield. Play a match against bots in your browser, with nothing to install.",
    card: "blacksite",
  },
  "/noeterra": {
    title: "Noeterra — autonomous civilizations · illustrative simulation",
    description:
      "Alternate histories played by rule-based nations: the Mediterranean in 264 BC, or the Tarim Basin in 77 BC, where you can rule the kingdom of Loulan. A simulation, not historical evidence.",
    card: "noeterra",
  },
  "/live": {
    title: "The Bethesda fly, live",
    description:
      "One simulated fly, living one continuous life in a model of Bethesda, Maryland. It is computed on one server whether or not anyone is watching, and everyone sees the same fly.",
    card: "live",
  },
  "/read-respond": {
    title: "Read & Respond · Lop Nur Twin",
    description:
      "Can you tell when a fly is about to flee? Read a trace, make a call, then see what changes when you feed a signal back in. A synthetic teaching model.",
    card: "read-respond",
  },
  "/collision-lab": {
    title: "ECHO collision lab · Lop Nur Twin",
    description:
      "A digital fly got trapped inside a building. Test a 3 mm step on its walls and see why a ray can miss a collision.",
    card: "wall-test",
  },
  "/analysis": {
    title: "Structure analysis table — Lop Nur Twin (public-source model)",
    description:
      "Every modeled structure with its evidence status, confidence, dates and sources, in a table that needs no 3D. A public-source reconstruction, not operational data.",
    card: "twin",
  },
  "/compare": {
    title: "Model manifest comparison — Lop Nur Twin (public-source model)",
    description:
      "Compare two recorded revisions of the model and see what changed, claim by claim, and what needs reviewing again.",
    card: "twin",
  },
  "/evaluation": {
    title: "Blacksite evaluation — illustrative simulation",
    description:
      "What part of a result came from the decision model, and what came from everything around it. Archived evaluations of a fictional game's players, with their episodes and files.",
    card: "blacksite",
  },
  "/metrology": {
    title: "ECHO intelligence metrology bench — research subjects only",
    description:
      "Pre-registered, paired comparisons of simulated flies' controllers, with every inconclusive result kept. Research subjects only, and no universal intelligence score.",
    card: "live",
    unlisted: true,
  },
} as const satisfies Record<string, PageMeta>;

export type PagePath = keyof typeof PAGES;

/** Names the browser tab after the route it is showing. */
export function titlePage(path: PagePath): void {
  document.title = PAGES[path].title;
}
