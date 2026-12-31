import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useTwinStore } from "@/lib/store";
import { getClimateMonth } from "@/lib/siteData";
import { game } from "../core/gameState";
import { useGameStore } from "../core/gameStore";
import { buildDesert, type Desert as Built } from "./desert";

/** Metres of lean at the top of a metre-high bush, per m/s of wind. */
const LEAN = 0.022;

/**
 * Mounts the desert's own scenery. Before `CollisionBaker` in the scene, for
 * the reason `GroundClutter` is: its rock has to exist to be baked.
 */
export function Desert() {
  const scene = useThree((s) => s.scene);
  const qualityTier = useTwinStore((s) => s.qualityTier);
  const battlefield = useGameStore((s) => s.battlefield);
  const active = useRef<Built | null>(null);

  useEffect(() => {
    const built = buildDesert({
      density: [0.15, 0.3, 0.6, 1][qualityTier] ?? 1,
      solids: battlefield === "live",
      shadows: qualityTier >= 1,
    });
    active.current = built;
    scene.add(built.group);
    return () => {
      active.current = null;
      scene.remove(built.group);
      built.dispose();
    };
  }, [scene, qualityTier, battlefield]);

  useFrame(() => {
    if (!active.current) return;
    const { sway } = active.current;
    const { x, z } = game.player.position;
    active.current.follow(x, z);
    const { reducedMotion, environmentMonth } = useTwinStore.getState();
    const { windDirectionDeg, windSpeedMps } = getClimateMonth(environmentMonth);
    const from = (windDirectionDeg * Math.PI) / 180;
    sway.time.value = reducedMotion ? 0 : game.time;
    sway.wind.value
      .set(-Math.sin(from), Math.cos(from))
      .multiplyScalar(windSpeedMps * LEAN);
  });

  return null;
}
