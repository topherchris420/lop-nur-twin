import { readEnumParam } from "@/lib/params";

/**
 * Which rules a match is fought under.
 *
 *  - `live`: a person's match. A convoy drives in, blasts hurt what is near
 *    them, and there are rocks and trucks in the desert to fight from.
 *  - `benchmark`: the match as it was before any of that. Every recorded result
 *    for a Jev, Glide, LLM, random or scripted player was measured on it, and a
 *    new truck to hide behind would make a new run incomparable with an old one.
 *
 * Decided when a match is set up and latched for its whole length
 * (`gameStore.ts`): taking the controls from a brain halfway through hands over
 * the seat, not a different battlefield.
 */
export const BATTLEFIELDS = ["live", "benchmark"] as const;
export type Battlefield = (typeof BATTLEFIELDS)[number];

/** `?battlefield=live|benchmark` pins the rules whoever plays. */
export function battlefieldOverride(): Battlefield | null {
  return readEnumParam<Battlefield>("battlefield", BATTLEFIELDS);
}

/** A person fights the live battlefield; anything that is measured does not. */
export function battlefieldFor(
  brain: string,
  override: Battlefield | null = null,
): Battlefield {
  return override ?? (brain === "human" ? "live" : "benchmark");
}

/**
 * The latched rules, for code on the frame loop that has no store: the weapon
 * runtime, the blast resolver. Written by the store and nothing else.
 */
export const battlefield = { rules: "live" as Battlefield };
