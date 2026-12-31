import { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { useTwinStore } from "@/lib/store";
import { game } from "../core/gameState";
import { useGameStore } from "../core/gameStore";
import { buildGroundClutter, type ClutterResult } from "./clutter";
import { convoyRoad } from "./convoy/route";

/**
 * Mounts the ground clutter.
 *
 * Deliberately mounted *before* `CollisionBaker` in the scene, because effects
 * run in mount order and the baker has to be able to see the cover props in
 * the graph in order to bake colliders out of them.
 */
export function GroundClutter() {
  const scene = useThree((s) => s.scene);
  const qualityTier = useTwinStore((s) => s.qualityTier);

  // Trucks drive through a person's match, so their road is kept clear in it,
  // and Tower Yard is laid out for them. A measured match has neither.
  const battlefield = useGameStore((s) => s.battlefield);

  const active = useRef<ClutterResult | null>(null);
  useFrame(({ camera }) => active.current?.updateDetail(camera.position));

  useEffect(() => {
    const density =
      qualityTier >= 3 ? 1 : qualityTier >= 2 ? 0.82 : qualityTier >= 1 ? 0.58 : 0.34;
    // Full prop detail and surface shading on the top tier only; the lower
    // tiers keep the lighter builds so they do not get heavier.
    const clutter = buildGroundClutter({
      density,
      detailed: qualityTier >= 3,
      keepOut: battlefield === "live" ? convoyRoad(3.4) : undefined,
      towerYard: battlefield === "live",
    });
    active.current = clutter;
    scene.add(clutter.group);
    game.stats.clutter = clutter.instances;
    return () => {
      active.current = null;
      scene.remove(clutter.group);
      clutter.dispose();
      game.stats.clutter = 0;
    };
  }, [scene, qualityTier, battlefield]);

  return null;
}
