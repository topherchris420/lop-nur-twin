/**
 * The places a visitor can go, in one list. The Worlds menu and the arrival
 * (`Arrival.tsx`) both read it, so a world is described once and invited to in
 * the same words wherever it is offered.
 *
 * `invitation` says what the visitor will do there. `basis` says what kind of
 * thing the place is, and is always shown beside the invitation: each world
 * makes a different claim about reality (`docs/EXPERIENCE_DESIGN.md`), and an
 * inviting line must not be the reason someone mistakes one for another.
 */

/** Worlds that open as a layer over the twin, through `AnomalyGate`. */
export type LayerWorld = "lop-nur" | "bethesda" | "rain-lab";

export type WorldEntry =
  | { kind: "layer"; layer: LayerWorld }
  | { kind: "route"; to: "/noeterra" | "/play" | "/live" | "/read-respond" }
  | { kind: "external"; href: string };

export type WorldId =
  LayerWorld | "noeterra" | "blacksite" | "eva" | "echo" | "read-respond";

export interface World {
  id: WorldId;
  title: string;
  invitation: string;
  basis: string;
  entry: WorldEntry;
}

export const WORLDS: readonly World[] = Object.freeze([
  {
    id: "lop-nur",
    title: "Lop Nur",
    invitation: "Trace each building back to its evidence",
    basis: "Public-source reconstruction",
    entry: { kind: "layer", layer: "lop-nur" },
  },
  {
    id: "bethesda",
    title: "Bethesda",
    invitation: "Start a parade and watch the city react",
    basis: "Mapped streets, simulated events",
    entry: { kind: "layer", layer: "bethesda" },
  },
  {
    id: "rain-lab",
    title: "R.A.I.N. Lab",
    invitation: "Walk into a research lab and run an experiment",
    basis: "Simulated lab",
    entry: { kind: "layer", layer: "rain-lab" },
  },
  {
    id: "noeterra",
    title: "Noeterra",
    invitation: "Rule the kingdom of Loulan in 77 BC",
    basis: "Alternate history",
    entry: { kind: "route", to: "/noeterra" },
  },
  {
    id: "blacksite",
    title: "Blacksite",
    invitation: "Play a match on this airfield",
    basis: "Fictional first-person game",
    entry: { kind: "route", to: "/play" },
  },
  {
    id: "eva",
    title: "Eva's garden",
    invitation: "Look in on a digital fly at home",
    basis: "Live simulation · opens a new tab",
    entry: {
      kind: "external",
      href: "https://bethesda-garden-viewer.ciao-chris.chatgpt.site/",
    },
  },
  {
    id: "echo",
    title: "ECHO",
    invitation: "Watch one digital fly live its life",
    basis: "Live simulation · watch only",
    entry: { kind: "route", to: "/live" },
  },
  {
    id: "read-respond",
    title: "Read & Respond",
    invitation: "Guess when a fly is about to flee",
    basis: "Toy model",
    entry: { kind: "route", to: "/read-respond" },
  },
] satisfies World[]);

/** What the arrival offers beside the twin itself: four, so they fit a phone. */
export const ARRIVAL_WORLD_IDS: readonly WorldId[] = Object.freeze([
  "blacksite",
  "bethesda",
  "noeterra",
  "echo",
]);

export function getWorld(id: WorldId): World {
  const world = WORLDS.find((candidate) => candidate.id === id);
  if (world === undefined) throw new Error(`Unknown world: ${id}`);
  return world;
}
