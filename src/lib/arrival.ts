import { compound } from "./layout";

/**
 * The arrival: what an undirected first visit opens on. The camera comes down
 * from the plan-like overview the twin has always loaded at to a low view over
 * the north-east apron, with the tower and both hangars against the horizon,
 * and then drifts slowly around the compound until the visitor takes hold.
 *
 * Only the framing lives here. `FirstVisitGuide` decides when it happens,
 * `OrbitRig` performs it, and `Arrival` is what is written over it. The points
 * are in the compound's own frame, so moving the compound moves the shot.
 */

export interface ArrivalView {
  position: [number, number, number];
  target: [number, number, number];
}

/** How long the descent takes: long enough to be watched, short enough to sit through. */
export const ARRIVAL_SECONDS = 5;

/** The point the drift turns about: the middle of the compound. */
export const ARRIVAL_PIVOT: readonly [number, number] = compound(20, -10);

/** Radians per second. A full turn takes about eight minutes. */
export const ARRIVAL_DRIFT_RATE = 0.013;

function at([u, v]: readonly [number, number], y: number): [number, number, number] {
  const [x, z] = compound(u, v);
  return [x, y, z];
}

/**
 * The shot for a screen of this shape. The words sit at the bottom left of a
 * wide screen and across the bottom of a tall one, so the wide shot aims left
 * of the hangars and the tall one stands further back and looks down past them,
 * which lifts them into the half of the screen the words leave free.
 */
export function arrivalView(aspect: number): ArrivalView {
  if (aspect < 1) return { position: at([392, -104], 92), target: at([190, -56], 0) };
  return { position: at([262, -92], 58), target: at([10, 6], 0) };
}
