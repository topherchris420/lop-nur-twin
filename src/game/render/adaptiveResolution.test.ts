import { describe, expect, it } from "vitest";
import { QualityLadder } from "@/lib/qualityLadder";
import { blacksiteGraphics } from "./graphics";
import { FULL_RESOLUTION, dprAtStep, type ResolutionStep } from "./adaptiveResolution";

const STEPS = [3, 2, 1, 0] as const;
const { dpr } = blacksiteGraphics(2, "standard");

/** The step a machine ends on after `seconds` at a steady frame rate. */
function settle(fps: number, seconds: number, from: ResolutionStep = FULL_RESOLUTION) {
  const ladder = new QualityLadder();
  let step = from;
  for (let t = 0; t < seconds; t += 1 / fps) step = ladder.sample(1 / fps, step) ?? step;
  return step;
}

describe("Blacksite's adaptive resolution", () => {
  it("leaves the preset's own resolution alone until frames run long", () => {
    expect(dprAtStep(dpr, FULL_RESOLUTION, 2)).toBe(dpr);
    expect(settle(60, 30)).toBe(FULL_RESOLUTION);
  });

  it.each([1, 1.5, 2, 3])("draws fewer pixels at each step on a %fx display", (ratio) => {
    const full = Math.min(Math.max(ratio, 1), 1.5);
    const ladder = STEPS.slice(1).map((step) => dprAtStep(dpr, step, ratio) as number);
    expect(ladder[0]).toBeLessThan(full);
    for (let i = 1; i < ladder.length; i += 1)
      expect(ladder[i]).toBeLessThan(ladder[i - 1]!);
    expect(Math.min(...ladder)).toBeGreaterThanOrEqual(0.6);
  });

  it("goes below the performance preset's resolution too, never above it", () => {
    const preset = blacksiteGraphics(2, "performance").dpr as number;
    for (const step of STEPS) {
      const scaled = dprAtStep(preset, step, 2) as number;
      expect(scaled).toBeLessThanOrEqual(preset);
      expect(scaled).toBeGreaterThanOrEqual(0.6);
    }
  });

  it("reaches the lowest step within ten seconds of a slow match", () => {
    expect(settle(30, 10)).toBe(0);
  });
});
