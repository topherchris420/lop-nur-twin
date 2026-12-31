import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { patchShader } from "@/gfx/shaderPatch";
import { mulberry32, seededNoise2D } from "@/lib/noise";
import { terrainHeight } from "@/lib/terrain";
import { normalizeForMerge } from "../weapons/geometry";
import { layoutDesert, type Boulder, type Pole, type Shrub } from "./desertLayout";

/** What stands in the open desert: dry shrubs that move, rock, and a pole line. */

type Rand = () => number;

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler(0, 0, 0, "YXZ");

function coloured(
  geometry: THREE.BufferGeometry,
  shade: (y: number) => THREE.Color,
): THREE.BufferGeometry {
  const g = normalizeForMerge(geometry);
  const p = g.getAttribute("position");
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) shade(p.getY(i)).toArray(colors, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return g;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  if (!merged) throw new Error("desert parts do not share attributes");
  for (const p of parts) p.dispose();
  return merged;
}

/* ------------------------------------------------------------------ */
/* Shrubs                                                              */
/* ------------------------------------------------------------------ */

const STEM = new THREE.Color(0x5a4a34);
const TIPS = [0xa59a63, 0x8f8a55, 0xb7a56c].map((c) => new THREE.Color(c));

/** A stem as one triangle: wide at the foot, nothing at the tip. */
function sliver(length: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const at = [-0.02, 0, 0, 0.02, 0, 0, 0, length, 0];
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  return g;
}

/**
 * A knee-high thorn bush: bent stems, each ending in a spray of narrow leaves.
 * Solid triangles, so there is nothing to sort and nothing to test for alpha.
 *
 * The `far` one is the same bush, stem for stem, with three wide leaves to a
 * stem in place of ten narrow ones: the same mass from where it is seen, at a
 * quarter of the triangles.
 */
function shrubGeometry(kind: number, far = false): THREE.BufferGeometry {
  const rand = mulberry32(0x51b + kind * 97);
  const tip = TIPS[kind % TIPS.length]!;
  const parts: THREE.BufferGeometry[] = [];
  const stems = 12;
  const shade = new THREE.Color();
  const leaves: number[] = [];
  const at = new THREE.Vector3();
  const out = new THREE.Vector3();
  const across = new THREE.Vector3();
  for (let i = 0; i < stems; i += 1) {
    const angle = (i / stems) * Math.PI * 2 + rand() * 0.6;
    const lean = 0.2 + Math.sqrt(rand()) * 0.85;
    const length = 0.55 + rand() * 0.45;
    const g = far
      ? sliver(length)
      : new THREE.CylinderGeometry(0.003, 0.014, length, 3, 1, true).translate(
          0,
          length / 2,
          0,
        );
    g.rotateX(lean).rotateY(angle);
    parts.push(coloured(g, (y) => shade.copy(STEM).lerp(tip, y * 0.5)));
    // The spray: leaves up the outer half of the stem, folded along it.
    for (let k = 0; k < 10; k += 1) {
      const t = 0.36 + (k / 10) * 0.64;
      at.set(0, length * t, 0);
      out.set((rand() - 0.5) * 1.5, 0.75, (rand() - 0.5) * 1.5).normalize();
      const reach = 0.1 + rand() * 0.13;
      across
        .set(rand() - 0.5, 0, rand() - 0.5)
        .normalize()
        .multiplyScalar((0.011 + rand() * 0.011) * (far ? 3 : 1));
      if (far && k % 4 !== 1) continue;
      const turn = (v: THREE.Vector3): THREE.Vector3 =>
        v
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP.clone().set(1, 0, 0), lean)
          .applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
      const a = turn(at.clone().sub(across));
      const b = turn(at.clone().add(across));
      const c = turn(at.clone().addScaledVector(out, reach));
      leaves.push(...a.toArray(), ...b.toArray(), ...c.toArray());
    }
  }
  const spray = new THREE.BufferGeometry();
  spray.setAttribute("position", new THREE.Float32BufferAttribute(leaves, 3));
  parts.push(coloured(spray, (y) => shade.copy(STEM).lerp(tip, 0.45 + y * 0.6)));
  const g = merge(parts);
  // Lit as a rounded mass, not as a hundred flat chips.
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal");
  for (let i = 0; i < p.count; i += 1) {
    at.fromBufferAttribute(p, i)
      .setY(p.getY(i) * 0.7 + 0.22)
      .normalize();
    n.setXYZ(i, at.x, at.y, at.z);
  }
  g.computeBoundingSphere();
  return g;
}

export interface Sway {
  time: { value: number };
  /** Metres of lean per metre of height squared, downwind, world x and z. */
  wind: { value: THREE.Vector2 };
}

const SWAY_HEAD = /* glsl */ `
uniform float uSwayTime;
uniform vec2 uSwayWind;
#include <common>`;

/**
 * Bend after the instance has been placed, so every bush leans the same way
 * whatever way it was turned, and each on its own beat.
 */
const SWAY_BODY = /* glsl */ `
#include <begin_vertex>
#ifdef USE_INSTANCING
{
  vec3 root = vec3(instanceMatrix[3]);
  float beat = dot(root.xz, vec2(0.11, 0.17));
  float gust = 0.55 + 0.45 * sin(uSwayTime * 0.63 - beat * 0.35);
  float shiver = sin(uSwayTime * 5.3 + beat * 7.0 + position.x * 5.0) * 0.22
    + sin(uSwayTime * 2.1 + beat * 3.0) * 0.4;
  float bend = position.y * position.y * (gust + shiver * gust);
  // The instance is a turn and one scale: undo the turn by its transpose.
  vec3 push = vec3(uSwayWind.x, 0.0, uSwayWind.y) * bend;
  transformed += (transpose(mat3(instanceMatrix)) * push) / dot(instanceMatrix[1], instanceMatrix[1]);
}
#endif`;

export function createShrubMaterial(): {
  material: THREE.MeshStandardMaterial;
  sway: Sway;
} {
  const sway: Sway = { time: { value: 0 }, wind: { value: new THREE.Vector2() } };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  material.name = "desert-shrub";
  material.onBeforeCompile = (shader) => {
    shader.uniforms["uSwayTime"] = sway.time;
    shader.uniforms["uSwayWind"] = sway.wind;
    shader.vertexShader = patchShader("shrub sway", shader.vertexShader, [
      ["#include <common>", SWAY_HEAD],
      ["#include <begin_vertex>", SWAY_BODY],
    ]);
  };
  material.customProgramCacheKey = () => "desert-shrub";
  return { material, sway };
}

/* ------------------------------------------------------------------ */
/* Rock                                                                */
/* ------------------------------------------------------------------ */

/**
 * A block of bedded sandstone, one metre each way about its middle.
 *
 * A box pushed toward round, cut back unevenly bed by bed. It stays blocky on
 * purpose: what stops a bullet is a box, and the rock has to fill it.
 */
function boulderGeometry(kind: number): THREE.BufferGeometry {
  const rand: Rand = mulberry32(0xb0d + kind * 131);
  const wide = seededNoise2D(0xb0d + kind);
  const fine = seededNoise2D(0xe11 + kind);
  const beds = Array.from({ length: 6 }, () => 0.82 + rand() * 0.18);
  const g = new THREE.BoxGeometry(1, 1, 1, 9, 9, 9);
  const p = g.getAttribute("position");
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).multiplyScalar(2);
    const r = (Math.abs(v.x) ** 5 + Math.abs(v.y) ** 5 + Math.abs(v.z) ** 5) ** (1 / 5);
    v.divideScalar(Math.max(r, 1e-3)).multiplyScalar(Math.max(r, 0.2));
    const pull = r > 0 ? 1 / r : 1;
    v.multiplyScalar(THREE.MathUtils.lerp(1, pull, 0.85));
    const height = (v.y * 0.5 + 0.5) * beds.length + wide(v.x * 0.7, v.z * 0.7) * 0.4;
    const bed = beds[THREE.MathUtils.clamp(Math.floor(height), 0, beds.length - 1)]!;
    const chew =
      1 +
      wide(v.x * 1.3 + v.y, v.z * 1.3 - v.y) * 0.1 +
      fine(v.x * 4 + v.y * 3, v.z * 4) * 0.04;
    p.setXYZ(
      i,
      (v.x * bed * chew) / 2,
      (v.y * (1 + wide(v.x * 1.1, v.z * 1.1) * 0.12)) / 2,
      (v.z * bed * chew) / 2,
    );
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  // The solid a bullet meets: inside the corners the rock has lost.
  const solid = new THREE.Vector3(0.44, 0.47, 0.44);
  g.boundingBox = new THREE.Box3(solid.clone().negate(), solid);
  return g;
}

const ROCK_VERTEX = /* glsl */ `
#include <begin_vertex>
#ifdef USE_INSTANCING
vRock = (instanceMatrix * vec4(position, 1.0)).xyz;
vRockUp = normalize(mat3(instanceMatrix) * normal).y;
#else
vRock = position;
vRockUp = normal.y;
#endif`;

const ROCK_COLOR = /* glsl */ `
#include <color_fragment>
{
  float broad = rockNoise(vRock * 0.9);
  float grain = rockNoise(vRock * 9.0);
  float grit = rockNoise(vRock * 47.0);
  // Beds a hand or two thick, warped, some redder than others.
  float bed = vRock.y * 3.1 + broad * 1.7 + rockNoise(vRock * 2.7) * 1.1 + grain * 0.5;
  float layer = rockNoise(vec3(floor(bed) * 7.3, 0.5, 0.5));
  // Seams open here and close there; a line all the way round reads as grain.
  float open = smoothstep(0.42, 0.72, rockNoise(vRock * vec3(1.9, 6.0, 1.9) + 3.0));
  float seam = 1.0 - open * (1.0 - smoothstep(0.0, 0.16, fract(bed)));
  vec3 stone = mix(vec3(0.33, 0.235, 0.155), vec3(0.5, 0.385, 0.265), layer);
  stone *= 0.78 + 0.3 * broad + 0.22 * (grain - 0.5) + 0.2 * (grit - 0.5);
  stone *= mix(0.6, 1.0, seam);
  // Dark varnish on the weathered faces, blown sand on every ledge.
  stone = mix(stone, stone * vec3(0.5, 0.44, 0.4), smoothstep(0.55, 0.8, broad) * 0.7);
  float ledge = smoothstep(0.55, 0.9, vRockUp + (grain - 0.5) * 0.5);
  stone = mix(stone, vec3(0.56, 0.45, 0.31), ledge * 0.75);
  diffuseColor.rgb = stone;
  rockBump = (grain - 0.5) * 0.7 + (grit - 0.5) * 0.3 + seam * 0.5;
}`;

const ROCK_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
{
  // Relief from the same field, by its screen derivatives; gone before it shimmers.
  vec3 dx = dFdx(vViewPosition);
  vec3 dy = dFdy(vViewPosition);
  vec3 r1 = cross(dy, normal);
  vec3 r2 = cross(normal, dx);
  float det = dot(dx, r1);
  float fade = 1.0 - smoothstep(10.0, 45.0, length(vViewPosition));
  vec3 grad = sign(det) * (dFdx(rockBump) * r1 + dFdy(rockBump) * r2);
  normal = normalize(max(abs(det), 1e-9) * normal - grad * 0.035 * fade);
}`;

export function createRockMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
  material.name = "desert-rock";
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = patchShader("desert rock (vertex)", shader.vertexShader, [
      [
        "#include <common>",
        "varying vec3 vRock;\nvarying float vRockUp;\n#include <common>",
      ],
      ["#include <begin_vertex>", ROCK_VERTEX],
    ]);
    shader.fragmentShader = patchShader("desert rock (fragment)", shader.fragmentShader, [
      [
        "#include <common>",
        /* glsl */ `
varying vec3 vRock;
varying float vRockUp;
float rockHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float rockNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(rockHash(i), rockHash(i + vec3(1, 0, 0)), f.x),
        mix(rockHash(i + vec3(0, 1, 0)), rockHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(rockHash(i + vec3(0, 0, 1)), rockHash(i + vec3(1, 0, 1)), f.x),
        mix(rockHash(i + vec3(0, 1, 1)), rockHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
float rockBump = 0.0;
#include <common>`,
      ],
      ["#include <color_fragment>", ROCK_COLOR],
      ["#include <normal_fragment_maps>", ROCK_NORMAL],
    ]);
  };
  material.customProgramCacheKey = () => "desert-rock";
  return material;
}

/* ------------------------------------------------------------------ */
/* Poles                                                               */
/* ------------------------------------------------------------------ */

const POLE_HEIGHT_M = 7.4;
/** Insulators along the arm, metres from the pole. */
const INSULATORS = [-0.82, 0.82] as const;
const ARM_Y = POLE_HEIGHT_M - 0.42;

function poleShaft(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.085, 0.135, POLE_HEIGHT_M + 0.6, 9);
  g.translate(0, POLE_HEIGHT_M / 2 - 0.3, 0);
  const wood = new THREE.Color();
  return coloured(g, (y) =>
    wood.setHex(0x6d5a45).multiplyScalar(0.62 + (y / POLE_HEIGHT_M) * 0.4),
  );
}

function poleArm(): THREE.BufferGeometry {
  const wood = new THREE.Color(0x59493a);
  const glass = new THREE.Color(0xb9b6a4);
  const steel = new THREE.Color(0x3b3835);
  const parts = [
    coloured(
      new THREE.BoxGeometry(1.95, 0.11, 0.09).translate(0, ARM_Y, -0.11),
      () => wood,
    ),
  ];
  for (const side of [-1, 1]) {
    const brace = new THREE.BoxGeometry(0.72, 0.035, 0.02);
    brace.rotateZ(side * 0.72).translate(side * 0.27, ARM_Y - 0.26, -0.13);
    parts.push(coloured(brace, () => steel));
  }
  for (const x of INSULATORS) {
    const pin = new THREE.CylinderGeometry(0.03, 0.045, 0.13, 7);
    pin.translate(x, ARM_Y + 0.12, -0.11);
    parts.push(coloured(pin, () => glass));
  }
  return merge(parts);
}

function poleMatrix(pole: Pole, out: THREE.Matrix4): THREE.Matrix4 {
  _euler.set(pole.lean[0], pole.yaw, pole.lean[1]);
  return out.compose(
    _position.set(pole.x, terrainHeight(pole.x, pole.z), pole.z),
    _turn.setFromEuler(_euler),
    _scale.setScalar(1),
  );
}

/** Two wires a span, hanging by their own weight. */
function wires(poles: readonly Pole[]): THREE.BufferGeometry {
  const points: number[] = [];
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const last = new THREE.Matrix4();
  const STEPS = 12;
  for (const [i, pole] of poles.entries()) {
    poleMatrix(pole, _matrix);
    if (pole.wired && i > 0) {
      for (const x of INSULATORS) {
        from.set(x, ARM_Y + 0.17, -0.11).applyMatrix4(last);
        to.set(x, ARM_Y + 0.17, -0.11).applyMatrix4(_matrix);
        const sag = (from.distanceTo(to) / 46) ** 2 * (0.85 + Math.abs(x) * 0.2);
        for (let k = 0; k < STEPS; k += 1) {
          for (const [out, t] of [
            [a, k / STEPS],
            [b, (k + 1) / STEPS],
          ] as const) {
            out.lerpVectors(from, to, t);
            out.y -= 4 * t * (1 - t) * sag;
          }
          points.push(...a.toArray(), ...b.toArray());
        }
      }
    }
    last.copy(_matrix);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return g;
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

export interface DesertOptions {
  /** Scales the shrubs; solid things are the same on every device. */
  density: number;
  /** Rock and poles: cover changes a match, so only a person's match has it. */
  solids: boolean;
  shadows: boolean;
}

export interface Desert {
  group: THREE.Group;
  sway: Sway;
  /** Draw in full what is near this point, and lightly what is not. */
  follow(x: number, z: number): void;
  dispose(): void;
}

/** Side of the squares shrubs are drawn in, so the ones behind you are not. */
const PATCH_M = 100;
/** Past this a leaf is under a pixel, and so is the shadow of one. */
const DETAIL_M = 70;

export function buildDesert({ density, solids, shadows }: DesertOptions): Desert {
  const layout = layoutDesert(density, solids);
  const group = new THREE.Group();
  group.name = "desert";
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T): T => {
    trash.push(thing);
    return thing;
  };
  const instances = <T>(
    items: readonly T[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    place: (item: T, out: THREE.Matrix4) => void,
  ): THREE.InstancedMesh => {
    const mesh = keep(new THREE.InstancedMesh(geometry, material, items.length));
    for (const [i, item] of items.entries()) {
      place(item, _matrix);
      mesh.setMatrixAt(i, _matrix);
    }
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };

  /* shrubs */
  const { material: leaf, sway } = createShrubMaterial();
  keep(leaf);
  const bushes = [0, 1, 2].map((k) => ({
    near: keep(shrubGeometry(k)),
    far: keep(shrubGeometry(k, true)),
  }));
  const thickets: { mesh: THREE.InstancedMesh; kind: number }[] = [];
  const patches = new Map<string, Shrub[]>();
  for (const shrub of layout.shrubs) {
    const key = `${shrub.kind}:${Math.floor(shrub.x / PATCH_M)}:${Math.floor(shrub.z / PATCH_M)}`;
    const patch = patches.get(key);
    if (patch) patch.push(shrub);
    else patches.set(key, [shrub]);
  }
  for (const patch of patches.values()) {
    const kind = patch[0]!.kind;
    const mesh = instances(patch, bushes[kind]!.near, leaf, (s, out) => {
      _euler.set(0, s.yaw, 0);
      out.compose(
        _position.set(s.x, terrainHeight(s.x, s.z) - 0.02, s.z),
        _turn.setFromEuler(_euler),
        _scale.setScalar(s.scale),
      );
    });
    mesh.name = "desert-shrubs";
    mesh.userData["noCollide"] = true;
    thickets.push({ mesh, kind });
  }

  /* rock */
  if (layout.boulders.length > 0) {
    const stone = keep(createRockMaterial());
    for (const kind of [0, 1, 2]) {
      const blocks: Boulder[] = layout.boulders.filter((b) => b.kind === kind);
      if (blocks.length === 0) continue;
      const mesh = instances(blocks, keep(boulderGeometry(kind)), stone, (b, out) => {
        const [w, h, d] = b.size;
        // A third of it is under the sand.
        const full = h * 1.5;
        _euler.set(b.lean[0], b.yaw, b.lean[1]);
        out.compose(
          _position.set(b.x, terrainHeight(b.x, b.z) + h - full / 2, b.z),
          _turn.setFromEuler(_euler),
          _scale.set(w, full, d),
        );
      });
      mesh.name = "desert-rock";
      mesh.userData["surface"] = "concrete";
    }
  }

  /* poles */
  if (layout.poles.length > 0) {
    const wood = keep(
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    );
    wood.name = "desert-pole-wood";
    const shafts = instances(layout.poles, keep(poleShaft()), wood, poleMatrix);
    shafts.name = "desert-pole";
    shafts.userData["surface"] = "wood";
    const arms = instances(layout.poles, keep(poleArm()), wood, poleMatrix);
    arms.name = "desert-pole-arm";
    arms.userData["noCollide"] = true;
    const line = new THREE.LineSegments(
      keep(wires(layout.poles)),
      keep(
        new THREE.LineBasicMaterial({
          color: 0x1d1a17,
          transparent: true,
          opacity: 0.45,
        }),
      ),
    );
    line.name = "desert-wires";
    line.userData["noCollide"] = true;
    group.add(line);
  }

  return {
    group,
    sway,
    follow: (x, z) => {
      for (const { mesh, kind } of thickets) {
        const { center, radius } = mesh.boundingSphere!;
        const near = Math.hypot(center.x - x, center.z - z) - radius < DETAIL_M;
        mesh.geometry = near ? bushes[kind]!.near : bushes[kind]!.far;
        mesh.castShadow = near && shadows;
      }
    },
    dispose: () => {
      for (const thing of trash) thing.dispose();
    },
  };
}
