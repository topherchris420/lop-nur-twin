import { readEnumParam } from "@/lib/params";

/**
 * Which rules a match is fought under.
 *
 *  - `live`: a person's match. A convoy drives in, blasts hurt what is near
 *    them, and there is cover in Tower Yard and rock in the desert to fight from.
 *  - `benchmark`: the match without any of that. The recorded results for a Jev,
 *    Glide, LLM, random or scripted player were measured with its cover where it
 *    stands now, and a new truck to hide behind would change what is compared.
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
