import type { QualityTier } from "@/lib/store";
import type { BlacksiteGraphics } from "./graphics";

/**
 * How `/play` holds its frame rate: by drawing fewer pixels.
 *
 * The twin steps down a whole quality tier when frames run long. A match
 * cannot: a tier decides which clutter is solid, so stepping one bakes another
 * world and starts the match again. Resolution is the part of a tier's cost
 * that can change between two frames without touching the simulation, linking
 * a program or moving a wall. The HUD is not on the canvas and stays sharp.
 *
 * `QualityLadder` decides when to step, by the same rules as the twin's tiers;
 * here its four rungs are these scales.
 */
const SCALES: Record<QualityTier, number> = { 3: 1, 2: 0.8, 1: 0.65, 0: 0.5 };

/** Canvas pixels per CSS pixel below which a distant soldier is a smudge. */
const MIN_DPR = 0.6;

export type ResolutionStep = QualityTier;
export const FULL_RESOLUTION: ResolutionStep = 3;

/** The canvas's `dpr` at a step. At full resolution it is the preset's own. */
export function dprAtStep(
  dpr: BlacksiteGraphics["dpr"],
  step: ResolutionStep,
  devicePixelRatio: number,
): BlacksiteGraphics["dpr"] {
  if (step === FULL_RESOLUTION) return dpr;
  const full = Array.isArray(dpr)
    ? Math.min(Math.max(devicePixelRatio, dpr[0]), dpr[1])
    : dpr;
  return Math.max(MIN_DPR, full * SCALES[step]);
}
