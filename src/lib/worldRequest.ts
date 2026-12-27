import type { LayerWorld } from "./worlds";

/**
 * A world chosen on a page other than the twin. Bethesda and the lab are layers
 * over `/`, so the choice waits here while the router goes there, and
 * `AnomalyGate` opens it on arrival. It lives in memory and is taken once: no
 * address reopens a layer, and neither does a reload (`historyLayers.ts`).
 */
let requested: Exclude<LayerWorld, "lop-nur"> | null = null;

/** Asks for `world` on the next arrival at the twin, which itself needs no opening. */
export function requestWorld(world: LayerWorld): void {
  requested = world === "lop-nur" ? null : world;
}

/** The waiting choice, left where it is: safe to read while rendering. */
export function peekWorldRequest(): typeof requested {
  return requested;
}

export function takeWorldRequest(): typeof requested {
  const world = requested;
  requested = null;
  return world;
}
