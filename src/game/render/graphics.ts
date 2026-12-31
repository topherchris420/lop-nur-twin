import { getQualityProfile } from "@/lib/quality";
import type { QualityTier } from "@/lib/store";

export const GRAPHICS_PRESETS = ["standard", "performance"] as const;
export type GraphicsPreset = (typeof GRAPHICS_PRESETS)[number];

/**
 * A rendering choice over the existing tier. Changing tiers would regenerate
 * solid clutter, bake a different world and restart the match. Atmosphere
 * uses the base tier to decide whether the composer owns tone mapping.
 */
export function blacksiteGraphics(tier: QualityTier, preset: GraphicsPreset) {
  const base = getQualityProfile(tier);
  const standard = preset === "standard";
  // A cap of 1 saves nothing on a 1x display. Only the 3D canvas scales down.
  const dpr: [number, number] | number = standard ? [1, base.dprMax] : 0.8;
  return {
    tier,
    dpr,
    globalIllumination: standard && base.globalIllumination,
    nearShadowMapSize: standard && tier > 0 ? base.shadowMapSize : 0,
    weaponShadows: standard && tier >= 3,
    postprocessing: base.postprocessing,
    // Keep the lens, heat haze, combat feedback and HDR pipeline on Ultra.
    occlusionAndGlare: standard && base.postprocessing,
  };
}

export type BlacksiteGraphics = ReturnType<typeof blacksiteGraphics>;
