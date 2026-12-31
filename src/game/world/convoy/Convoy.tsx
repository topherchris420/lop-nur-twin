import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { game } from "../../core/gameState";
import { useGameStore } from "../../core/gameStore";
import type { FxManager } from "../../fx/combatFx";
import type { CollisionWorld } from "../../physics/collisionWorld";
import { ConvoyHost } from "./convoyHost";
import { CONVOY_PATHS } from "./route";
import { buildTruckViews } from "./truckView";

interface ConvoyProps {
  world: CollisionWorld | null;
  fx: FxManager | null;
}

/**
 * Three trucks that drive into a person's match.
 *
 * Mounted only on the live battlefield. The meshes go into the scene at once,
 * so their shaders are linked with everybody else's before the first frame;
 * they start moving when a match does.
 */
export function Convoy({ world, fx }: ConvoyProps) {
  const matchSeed = useGameStore((s) => s.matchSeed);
  const matchNonce = useGameStore((s) => s.matchNonce);
  // A new match is a new set of trucks: a wreck is not put back together.
  const trucks = useMemo(() => {
    void matchNonce;
    void matchSeed;
    return buildTruckViews(CONVOY_PATHS.length);
  }, [matchSeed, matchNonce]);
  const scene = useThree((s) => s.scene);
  const host = useRef<ConvoyHost | null>(null);
  const effects = useRef(fx);

  useEffect(() => {
    effects.current = fx;
  }, [fx]);

  useEffect(() => {
    for (const view of trucks.views) scene.add(view.group, view.debris);
    return () => {
      for (const view of trucks.views) scene.remove(view.group, view.debris);
      trucks.dispose();
    };
  }, [scene, trucks]);

  useEffect(() => {
    if (!world) return;
    const held = new ConvoyHost(matchSeed, world, trucks.views);
    host.current = held;
    if (import.meta.env.DEV) (globalThis as { __convoy?: unknown }).__convoy = held;
    return () => {
      host.current = null;
      held.dispose(effects.current);
      if (import.meta.env.DEV)
        (globalThis as { __convoy?: unknown }).__convoy = undefined;
    };
  }, [world, trucks, matchSeed]);

  useFrame((_, rawDelta) => {
    if (useGameStore.getState().screen !== "playing") return;
    host.current?.update(Math.min(0.05, rawDelta), game.time, effects.current);
  });

  return null;
}
