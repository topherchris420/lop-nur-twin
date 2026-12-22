import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  ALPHA,
  collectVoxelSources,
  TILE,
  TileVoxelizer,
  TileWindow,
  WINDOW_TILES,
  wrap,
  type GridSpec,
} from "./voxelScene";

const SPEC: GridSpec = { size: 0.5, height: 32, floor: -2 };

function box(
  size: readonly [number, number, number],
  at: readonly [number, number, number],
  material: THREE.Material = new THREE.MeshStandardMaterial({ color: 0xffffff }),
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...at);
  mesh.updateMatrixWorld(true);
  return mesh;
}

function voxelize(objects: THREE.Object3D[], tileX = 0, tileZ = 0): TileVoxelizer {
  const root = new THREE.Group();
  root.add(...objects);
  root.updateMatrixWorld(true);
  const voxelizer = new TileVoxelizer(SPEC);
  for (const _ of voxelizer.run(
    collectVoxelSources([root], () => null),
    tileX,
    tileZ,
  ));
  return voxelizer;
}

/** The alpha of the voxel a world point is in, for tile 0, 0. */
function alphaAt(v: TileVoxelizer, x: number, y: number, z: number): number {
  const i = v.index(
    Math.floor(x / SPEC.size),
    Math.floor((y - SPEC.floor) / SPEC.size),
    Math.floor(z / SPEC.size),
  );
  return v.data[i * 4 + 3]!;
}

describe("TileVoxelizer", () => {
  it("leaves no hole in a wall, whichever way it faces", () => {
    for (const turn of [0, 0.4, Math.PI / 4, 1.2]) {
      const wall = box([10, 6, 0.6], [8, 3, 8]);
      wall.rotation.y = turn;
      const v = voxelize([wall]);
      // March across the wall at many points: every ray has to meet it.
      const across = new THREE.Vector3(Math.sin(turn), 0, Math.cos(turn));
      const along = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
      for (let u = -4; u <= 4; u += 0.37) {
        for (let y = 0.3; y < 5.8; y += 0.41) {
          let hit = false;
          for (let t = -1.5; t <= 1.5; t += 0.05) {
            const p = new THREE.Vector3(8, y, 8)
              .addScaledVector(along, u)
              .addScaledVector(across, t);
            if (alphaAt(v, p.x, p.y, p.z) === ALPHA.solid) hit = true;
          }
          expect(hit, `turn ${turn}, u ${u}, y ${y}`).toBe(true);
        }
      }
    }
  });

  it("marks empty space with the largest block a ray can skip", () => {
    const v = voxelize([box([1, 1, 1], [4.25, 1.25, 4.25])]);
    expect(alphaAt(v, 3.8, 1, 4)).toBe(ALPHA.solid);
    // Beside it, inside the same 4-voxel block: nothing to skip.
    expect(alphaAt(v, 5.6, 1, 5.6)).toBe(ALPHA.empty);
    // The same 16-voxel super block, another block.
    expect(alphaAt(v, 0.2, 1, 0.2)).toBe(ALPHA.blockEmpty);
    // The far corner of the tile.
    expect(alphaAt(v, 14, 10, 14)).toBe(ALPHA.superEmpty);
  });

  it("stores the surface's colour, square-rooted", () => {
    const red = new THREE.MeshStandardMaterial();
    red.color.setRGB(0.25, 0.04, 0);
    const v = voxelize([box([2, 2, 2], [4, 1, 4], red)]);
    const i = v.index(8, Math.floor((1 - SPEC.floor) / SPEC.size), 6);
    expect(v.data[i * 4 + 3]).toBe(ALPHA.solid);
    expect(v.data[i * 4]! / 255).toBeCloseTo(0.5, 1);
    expect(v.data[i * 4 + 1]! / 255).toBeCloseTo(0.2, 1);
  });

  it("ignores what is too thin to block light, and what asks to be", () => {
    const cable = box([0.05, 0.05, 12], [4, 3, 8]);
    const skipped = box([2, 2, 2], [10, 1, 10]);
    skipped.userData.noGi = true;
    const glass = box(
      [2, 2, 2],
      [4, 1, 10],
      new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2 }),
    );
    const v = voxelize([cable, skipped, glass]);
    let solid = 0;
    for (let i = 3; i < v.data.length; i += 4) if (v.data[i] === ALPHA.solid) solid += 1;
    expect(solid).toBe(0);
  });

  it("puts a wall that crosses two tiles in both", () => {
    const edge = TILE * SPEC.size;
    const wall = box([4, 4, 1], [edge, 2, 8]);
    for (const tile of [0, 1]) {
      const v = voxelize([wall], tile, 0);
      expect(v.data.some((value, i) => i % 4 === 3 && value === ALPHA.solid)).toBe(true);
    }
  });
});

describe("TileWindow", () => {
  it("builds the tile underfoot first, and is complete once all are in", () => {
    const window = new TileWindow();
    window.focus(10, -4);
    expect(window.next()).toEqual([10, -4]);
    let built = 0;
    while (window.next()) {
      expect(window.complete).toBe(false);
      window.done();
      built += 1;
    }
    expect(built).toBe(WINDOW_TILES * WINDOW_TILES);
    expect(window.complete).toBe(true);
  });

  it("keeps what still applies when it moves by a tile", () => {
    const window = new TileWindow();
    window.focus(0, 0);
    while (window.next()) window.done();
    expect(window.focus(0, 0)).toBe(false);
    expect(window.focus(1, 0)).toBe(true);
    let built = 0;
    while (window.next()) {
      window.done();
      built += 1;
    }
    expect(built).toBe(WINDOW_TILES);
  });
});

it("wraps negative tiles into the texture", () => {
  expect([-6, -1, 0, 5, 7].map((v) => wrap(v, 5))).toEqual([4, 4, 0, 0, 2]);
});
