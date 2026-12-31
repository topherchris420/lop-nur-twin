import { Color, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { getQualityProfile } from "@/lib/quality";
import { useGameStore } from "../core/gameStore";
import { ViewmodelStage } from "../player/viewmodelStage";
import { blacksiteGraphics } from "./graphics";

describe("Blacksite graphics", () => {
  it("defaults to the existing look and leaves other display choices intact", () => {
    const before = useGameStore.getState();
    expect(before.graphicsPreset).toBe("standard");
    try {
      before.setGraphicsPreset("performance");
      expect(useGameStore.getState()).toEqual({
        ...before,
        graphicsPreset: "performance",
      });
    } finally {
      before.setGraphicsPreset("standard");
    }
    expect(useGameStore.getState()).toEqual(before);
  });

  it.each([0, 1, 2, 3] as const)("keeps the tier %i world and tone mapper", (tier) => {
    const base = getQualityProfile(tier);
    const standard = blacksiteGraphics(tier, "standard");
    expect(standard).toEqual({
      tier,
      dpr: [1, base.dprMax],
      globalIllumination: base.globalIllumination,
      nearShadowMapSize: tier === 0 ? 0 : base.shadowMapSize,
      weaponShadows: tier === 3,
      postprocessing: base.postprocessing,
      occlusionAndGlare: tier === 3,
    });

    const reduced = blacksiteGraphics(tier, "performance");
    expect(reduced.tier).toBe(tier);
    expect(reduced.postprocessing).toBe(standard.postprocessing);
    // Fewer fragments even at a device pixel ratio of one.
    expect(reduced.dpr).toBeGreaterThan(0);
    expect(reduced.dpr).toBeLessThan(1);
    expect(reduced.globalIllumination).toBe(false);
    expect(reduced.nearShadowMapSize).toBe(0);
    expect(reduced.weaponShadows).toBe(false);
    expect(reduced.occlusionAndGlare).toBe(false);
    expect(blacksiteGraphics(tier, "standard")).toEqual(standard);
  });

  it("restores standalone weapon lighting when probes are switched off", () => {
    const stage = new ViewmodelStage();
    const sun = new Vector3(0, 1, 0);
    const color = new Color(0xffffff);
    try {
      stage.setEnvironment(null);
      const original = stage.scene.environmentIntensity;
      stage.setWorldLight(sun, color, 1, 1, 0.22);
      expect(stage.scene.environmentIntensity).toBe(0.22);
      stage.setSun(sun, color, 1);
      expect(stage.scene.environmentIntensity).toBe(original);
    } finally {
      stage.dispose();
    }
  });
});
