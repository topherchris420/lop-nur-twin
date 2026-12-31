import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createActor, game } from "../core/gameState";
import { MatchDirector } from "../modes/match";
import { CollisionWorld } from "../physics/collisionWorld";
import { CharacterManager } from "./manager";

// Sample the outermost cloth in the bind pose. Counting coloured vertices
// alone would pass even if the tape were buried under the pack or sleeves.
function surfaceColor(body: THREE.Mesh, x: number, y: number, z: number): number {
  const from = new THREE.Vector3(x, y, z);
  const direction = new THREE.Vector3(-Math.sign(x), 0, -Math.sign(z));
  const ray = new THREE.Raycaster(from, direction);
  const vertex = ray.intersectObject(body, false)[0]?.face?.a;
  if (vertex === undefined) throw new Error("Missed the uniform");
  const c = body.geometry.getAttribute("color");
  return new THREE.Color(c.getX(vertex), c.getY(vertex), c.getZ(vertex)).getHex();
}

describe("Blacksite identification tape", () => {
  const cases = [
    { mode: "tdm", team: "blue", ally: true },
    { mode: "tdm", team: "red", ally: false },
    { mode: "ffa", team: "blue", ally: false },
    { mode: "ffa", team: "red", ally: false },
  ] as const;
  it.each(cases)("marks a $mode $team bot by hostility", ({ mode, team, ally }) => {
    const previous = game.matchDirector;
    const characters = new CharacterManager(new CollisionWorld(() => 0));
    try {
      game.matchDirector = new MatchDirector(mode);
      characters.add(game.player);
      characters.add(createActor(42, "bot", team));
      expect(characters.group.children).toHaveLength(1);
      const mesh = characters.group.getObjectByProperty("type", "SkinnedMesh");
      if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error("Missing soldier");
      expect(mesh.material).toMatchObject({
        vertexColors: true,
        depthTest: true,
        depthWrite: true,
        depthFunc: THREE.LessEqualDepth,
        transparent: false,
      });
      expect(mesh.userData.noCollide).toBe(true);
      const body = new THREE.Mesh(mesh.geometry, mesh.material);
      for (const [x, y, z] of [
        [0, 1.287, -1], // chest
        [0, 1.262, 1], // pack
        [-1, 1.196, 0],
        [1, 1.196, 0],
      ] as const) {
        const color = ally ? 0x219aff : 0xff5624;
        expect(surfaceColor(body, x, y - 0.029, z)).toBe(color);
        expect(surfaceColor(body, x, y + 0.029, z)).toBe(color);
        // Two narrow blue bands have a gap. One broad orange band has none.
        expect(surfaceColor(body, x, y, z) === color).toBe(!ally);
      }
    } finally {
      characters.dispose();
      game.matchDirector = previous;
    }
  });
});
