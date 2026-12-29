import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";

/**
 * The mosaic a released recording has over every face.
 *
 * Each head near enough to have a face is projected to the screen, and the
 * picture inside its oval is replaced by blocks. The blocks are a fraction of
 * the head, not of the screen, so a face is six blocks across at two metres
 * and at twenty; past the range where one block is about a pixel there is no
 * face left to hide, and nothing is drawn.
 *
 * It runs on the world before the weapon is composited, so a rifle held across
 * a head is never blocked up with it, and it reads depth, so a wall in front
 * of a head stays a wall. It changes pixels only: hitboxes, perception and
 * the bots know nothing about it.
 */

/** Heads covered at once: the nearest. More than this in 40 m is a crowd. */
export const MOSAIC_HEADS = 8;
/** Blocks from the top of a head to the chin. */
export const MOSAIC_BLOCKS = 6;
/** Half the height of the oval, metres: a head and what it wears. */
export const MOSAIC_RADIUS_M = 0.17;
/** Below this many pixels of radius there is nothing to recognise. */
export const MOSAIC_MIN_PX = 4;

const FRAGMENT = /* glsl */ `
uniform vec4 heads[${MOSAIC_HEADS}];
uniform int headCount;

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  outputColor = inputColor;
  if (headCount == 0) return;
  float range = -getViewZ(depth);

  for (int i = 0; i < ${MOSAIC_HEADS}; i++) {
    if (i >= headCount) break;
    vec4 head = heads[i];
    // Something nearer than the head is in front of it.
    if (range < head.w - 0.4) continue;

    float side = head.z * 2.0 / ${MOSAIC_BLOCKS}.0;
    vec2 block = vec2(side / aspect, side);
    vec2 at = floor((uv - head.xy) / block) + 0.5;
    // Whole blocks, in or out, so the edge of the oval is a staircase.
    vec2 oval = at * 2.0 / ${MOSAIC_BLOCKS}.0 / vec2(0.86, 1.0);
    if (dot(oval, oval) > 1.0) continue;

    vec2 middle = head.xy + at * block;
    vec3 sum = vec3(0.0);
    float weight = 0.0;
    for (int y = 0; y < 3; y++) {
      for (int x = 0; x < 3; x++) {
        vec2 tap = middle + vec2(float(x) - 1.0, float(y) - 1.0) * 0.33 * block;
        // A tap that lands on whatever is in front would smear it over the face.
        float w = -getViewZ(readDepth(tap)) < head.w - 0.4 ? 0.0 : 1.0;
        sum += min(texture2D(inputBuffer, tap).rgb, vec3(8.0)) * w;
        weight += w;
      }
    }
    if (weight > 0.0) outputColor = vec4(sum / weight, inputColor.a);
    return;
  }
}
`;

const _view = new THREE.Vector3();
const _up = new THREE.Vector3();

/**
 * Where a head is on screen: centre in 0..1, half-height as a fraction of the
 * picture's height, and range along the view in metres. False when it is behind
 * the camera, off the picture or too small to have a face.
 */
export function projectHead(
  centre: THREE.Vector3,
  camera: THREE.PerspectiveCamera,
  viewportHeight: number,
  out: THREE.Vector4,
): boolean {
  _view.copy(centre).applyMatrix4(camera.matrixWorldInverse);
  const range = -_view.z;
  if (range < camera.near) return false;
  const halfHeight =
    MOSAIC_RADIUS_M / (2 * range * Math.tan((camera.fov * Math.PI) / 360));
  if (halfHeight * viewportHeight < MOSAIC_MIN_PX) return false;
  _up.copy(_view).applyMatrix4(camera.projectionMatrix);
  const x = _up.x * 0.5 + 0.5;
  const y = _up.y * 0.5 + 0.5;
  if (x < -halfHeight || x > 1 + halfHeight) return false;
  if (y < -halfHeight || y > 1 + halfHeight) return false;
  out.set(x, y, halfHeight, range);
  return true;
}

export class FaceMosaicEffect extends Effect {
  private readonly found: THREE.Vector4[] = [];
  private used = 0;
  private height = 1;

  constructor() {
    super("FaceMosaicEffect", FRAGMENT, {
      blendFunction: BlendFunction.SRC,
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        [
          "heads",
          new THREE.Uniform(
            Array.from({ length: MOSAIC_HEADS }, () => new THREE.Vector4()),
          ),
        ],
        ["headCount", new THREE.Uniform(0)],
      ]),
    });
  }

  override setSize(_width: number, height: number): void {
    this.height = Math.max(1, height);
  }

  /** Start a frame's list. Follow with `add` for each head, then `commit`. */
  begin(): void {
    this.used = 0;
  }

  add(centre: THREE.Vector3, camera: THREE.PerspectiveCamera): void {
    const slot = (this.found[this.used] ??= new THREE.Vector4());
    if (projectHead(centre, camera, this.height, slot)) this.used += 1;
  }

  /** Hand the shader the nearest heads, nearest first. */
  commit(): void {
    const seen = this.found.slice(0, this.used).sort((a, b) => a.w - b.w);
    const count = Math.min(MOSAIC_HEADS, seen.length);
    const heads = this.uniforms.get("heads")?.value as THREE.Vector4[];
    for (let i = 0; i < count; i += 1) heads[i]!.copy(seen[i]!);
    const uniform = this.uniforms.get("headCount");
    if (uniform) uniform.value = count;
  }
}
