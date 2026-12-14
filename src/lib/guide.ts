import { hasParam, readBooleanParam } from "./params";

/**
 * What every first-visit guide shares, whichever world it teaches: when to
 * offer it, and what this browser remembers about it. Each world keeps its own
 * steps, its own storage key and its own idea of a purposeful arrival, and
 * keeps them in its own folder (the Lop Nur guide's are `onboarding.ts`), so a
 * world that is removed takes its guide with it.
 *
 * A key is versioned (`…:v1`), so a guide that changes what it teaches is
 * offered again. Outcomes stay in this browser; nothing is sent anywhere.
 */

export type GuideOutcome = "finished" | "dismissed";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Some private modes throw on access; the guide then simply re-offers.
    return null;
  }
}

export function readGuideOutcome(key: string): GuideOutcome | null {
  try {
    const value = storage()?.getItem(key) ?? null;
    return value === "finished" || value === "dismissed" ? value : null;
  } catch {
    return null;
  }
}

export function writeGuideOutcome(key: string, outcome: GuideOutcome): void {
  try {
    storage()?.setItem(key, outcome);
  } catch {
    // A full or blocked store only means the guide may be offered again.
  }
}

export interface GuideOfferContext {
  /** `?tour=1` forces the guide, `?tour=0` suppresses it, null leaves it to us. */
  tourParam: boolean | null;
  /** What this browser recorded last time. */
  outcome: GuideOutcome | null;
  /** The visitor arrived to see something specific; the guide would talk over it. */
  deepLinked: boolean;
  /** Automated browsers (the repository's own checks and captures). */
  automated: boolean;
}

/** Whether to offer the guide on arrival. Explicit wishes win, then history. */
export function shouldOfferGuide(context: GuideOfferContext): boolean {
  if (context.tourParam !== null) return context.tourParam;
  if (context.automated || context.deepLinked) return false;
  return context.outcome === null;
}

/**
 * Reads the arrival context from the page. Browser-only. `purposeful` names the
 * URL parameters that mean "I came to see something specific" for this world.
 */
export function readGuideOfferContext(
  key: string,
  purposeful: readonly string[] = [],
): GuideOfferContext {
  return {
    tourParam: readBooleanParam("tour"),
    outcome: readGuideOutcome(key),
    deepLinked: purposeful.some(hasParam),
    automated: typeof navigator !== "undefined" && navigator.webdriver === true,
  };
}
