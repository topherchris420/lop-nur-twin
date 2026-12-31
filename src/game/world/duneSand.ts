import type * as THREE from "three";
import { patchShader } from "@/gfx/shaderPatch";

/**
 * Wind-drifted sand over the lakebed, for a camera at head height.
 *
 * The twin draws the ground as surveyed, a grey-khaki crust. `/play` stands on
 * it under a low sun, where what reads is relief: ripples a few metres apart,
 * lit on one side and shaded on the other, in drifts with bare crust between.
 * They are shading only. The heightfield, and so every footstep, bullet and
 * path, is the one the twin uses.
 */

const VERTEX_HEAD = /* glsl */ `
#ifndef GD_COMPACT
attribute float gdCompact;
#endif
varying vec3 vDune;
#include <common>`;

/** The terrain sits at the world origin, so its own position is the world's. */
const VERTEX_BODY = /* glsl */ `
#include <begin_vertex>
vDune = vec3(position.xz, gdCompact);`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec3 vDune;
float duneHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float duneNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(duneHash(i), duneHash(i + vec2(1.0, 0.0)), f.x),
    mix(duneHash(i + vec2(0.0, 1.0)), duneHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/**
 * A train of ripples: slope along the wind in x, height 0..1 in y. The crest
 * leans downwind: a long back and a short slip face.
 */
vec2 duneTrain(float along, float period) {
  float t = fract(along / period);
  const float CREST = 0.7;
  float up = step(t, CREST);
  float s = mix((1.0 - t) / (1.0 - CREST), t / CREST, up);
  float slope = 6.0 * s * (1.0 - s) * mix(-1.0 / (1.0 - CREST), 1.0 / CREST, up);
  return vec2(slope * 0.36, s * s * (3.0 - 2.0 * s));
}
vec3 duneRelief = vec3(0.0);
#include <common>`;

const FRAGMENT_COLOR = /* glsl */ `
#include <color_fragment>
{
  const vec2 WIND = vec2(0.42, 0.9075);
  const vec2 CROSS = vec2(0.9075, -0.42);
  vec2 at = vDune.xy;
  float near = length(vViewPosition);
  // Graded ground round the pavement holds a film of it; open desert, drifts.
  float open = 1.0 - smoothstep(0.86, 1.0, vDune.z);
  float drift = smoothstep(0.34, 0.68, duneNoise(at / 46.0) * 0.65 + duneNoise(at / 17.0 + 9.0) * 0.35);
  float cover = drift * mix(0.4, 1.0, open);

  vec2 frame = vec2(dot(at, WIND), dot(at, CROSS));
  // Crests wander and fork instead of running ruler-straight.
  float wander = duneNoise(frame / vec2(13.0, 21.0)) * 7.0 + duneNoise(frame / vec2(3.1, 5.3) + 5.0) * 0.9;
  float along = frame.x + wander;
  float texel = max(length(dFdx(at)), length(dFdy(at)));
  vec2 big = duneTrain(along, 4.6) * (1.0 - smoothstep(0.9, 2.4, texel));
  vec2 small = duneTrain(along * 1.13 + wander * 0.4, 0.62) * (1.0 - smoothstep(0.1, 0.32, texel));
  float slope = (big.x * 0.26 + small.x * 0.12) * cover * (1.0 - smoothstep(180.0, 420.0, near));
  duneRelief = vec3(WIND.x, 0.0, WIND.y) * slope;

  // Warmer and paler than the crust: quartz, not salt and silt.
  float warm = mix(0.55, 1.0, cover) * (1.0 - smoothstep(900.0, 2600.0, near));
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.02, 0.78), warm);
  // Coarse dark grit is left in the troughs, bright fines on the crests.
  diffuseColor.rgb *= 1.0 + cover * ((big.y - 0.5) * 0.16 + (small.y - 0.5) * 0.12);
}`;

const FRAGMENT_NORMAL = /* glsl */ `
#include <normal_fragment_maps>
normal = normalize(normal - mat3(viewMatrix) * duneRelief);`;

const finished = new WeakSet<THREE.Material>();

/** Lay drifted sand over a lakebed material, on top of whatever patches it has. */
export function applyDuneSand(
  material: THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  if (finished.has(material)) return material;
  finished.add(material);
  const before = material.onBeforeCompile.bind(material);
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    shader.vertexShader = patchShader("dune sand (vertex)", shader.vertexShader, [
      ["#include <common>", VERTEX_HEAD],
      ["#include <begin_vertex>", VERTEX_BODY],
    ]);
    shader.fragmentShader = patchShader("dune sand (fragment)", shader.fragmentShader, [
      ["#include <common>", FRAGMENT_HEAD],
      ["#include <color_fragment>", FRAGMENT_COLOR],
      ["#include <normal_fragment_maps>", FRAGMENT_NORMAL],
    ]);
  };
  material.customProgramCacheKey = () => `${key}|dune1`;
  material.needsUpdate = true;
  return material;
}
