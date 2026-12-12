import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
import { compound, GROUND_OVERLOOK, STRUCTURES } from "@/lib/layout";
import { useTwinStore } from "@/lib/store";
import { useGameStore } from "../core/gameStore";
import { horizontalToVerticalFov } from "../core/types";

const tower = STRUCTURES.find((s) => s.type === "tower");

// Camera marks only. The sets, props, light and terrain are the live world.
export const MENU_VIEWS = [
  {
    name: "Central tower",
    from: compound(14, 63),
    height: 13,
    to: compound(46, -25),
    aim: 13,
    fov: 58,
  },
  {
    name: "Assembly hangar",
    from: compound(38, 66),
    height: 5.4,
    to: compound(-54, -10),
    aim: 10.4,
    fov: 69,
  },
  {
    name: "Flight line",
    from: GROUND_OVERLOOK.position,
    height: 4.6,
    to: GROUND_OVERLOOK.target,
    aim: 6,
    fov: 64,
  },
] as const;

/** Runs after the player rig has published its own pose, before presentation.
 * No preview writes a spawn point, player heading or gameplay field of view. */
export function MenuCamera() {
  const elapsed = useRef(0);
  useFrame(({ camera }, dt) => {
    const { screen, menuView } = useGameStore.getState();
    if (screen !== "menu" || !(camera instanceof PerspectiveCamera)) return;
    const view = MENU_VIEWS[menuView] ?? MENU_VIEWS[0];
    const [x, z] = view.from;
    const portrait = camera.aspect < 1;
    const [tx, tz] = portrait && menuView === 0 && tower ? tower.position : view.to;
    if (!useTwinStore.getState().reducedMotion) elapsed.current += Math.min(dt, 0.1);
    const track = Math.sin(elapsed.current * 0.1) * 3.5;
    const length = Math.hypot(tx - x, tz - z);
    camera.position.set(
      x - ((tz - z) * track) / length,
      view.height,
      z + ((tx - x) * track) / length,
    );
    camera.lookAt(tx, view.aim, tz);
    camera.fov = horizontalToVerticalFov(
      view.fov,
      Math.min(2, Math.max(1.12, camera.aspect)),
    );
    camera.updateProjectionMatrix();
  });
  return null;
}
