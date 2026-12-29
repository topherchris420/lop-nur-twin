import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";

/**
 * The body camera's lens and sensor, last in the stack.
 *
 * In the order light meets them: a wide lens bends the picture
 * (`bodycamLens.ts` has the mapping and why the crosshair does not move) and
 * splits its colours toward the rim; the sensor reads its rows one after
 * another, so a fast turn leans every upright, and adds noise that grows as
 * the exposure is pushed up; then the recorder sharpens what it has and keeps
 * colour at a lower resolution than light, the way every cheap video codec
 * does. The last two are why the picture reads as footage rather than as a
 * film: sharp, slightly ringing edges with colour that does not quite reach
 * them.
 *
 * It works in display-coded values, because that is where a recorder works and
 * where noise of one size looks the same in shade and in sun.
 */
const FRAGMENT = /* glsl */ `
uniform sampler2D adaptation;
uniform float distortion;
uniform float aberration;
uniform float sharpen;
uniform float softness;
uniform float chroma;
uniform float noise;
uniform float vignette;
uniform float skew;

vec3 bodycamHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}

vec3 bodycamEncode(vec3 c) {
  return pow(max(c, 0.0), vec3(1.0 / 2.2));
}

float bodycamLuma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec2 centred = uv - 0.5;
  vec2 p = centred * 2.0 * vec2(aspect, 1.0);
  float rho2 = dot(p, p) / (aspect * aspect + 1.0);

  // The same line as lensSourceScale() in bodycamLens.ts.
  vec2 bent = centred * (1.0 + distortion * rho2) / (1.0 + distortion);
  vec2 src = 0.5 + bent;
  src.x += skew * centred.y;

  vec2 fringe = bent * aberration * rho2;
  vec3 color = vec3(
    texture2D(inputBuffer, src + fringe).r,
    texture2D(inputBuffer, src).g,
    texture2D(inputBuffer, src - fringe).b
  );

  // A cheap lens is sharp in the middle only: the ring widens toward the rim.
  vec2 o = texelSize * (0.9 + softness * rho2);
  vec3 ring = 0.25 * (
    texture2D(inputBuffer, src + o * vec2(1.0, 1.0)).rgb +
    texture2D(inputBuffer, src + o * vec2(-1.0, 1.0)).rgb +
    texture2D(inputBuffer, src + o * vec2(1.0, -1.0)).rgb +
    texture2D(inputBuffer, src + o * vec2(-1.0, -1.0)).rgb
  );
  color = bodycamEncode(color);
  ring = bodycamEncode(ring);

  float luma = bodycamLuma(color);
  float ringLuma = bodycamLuma(ring);
  float rim = smoothstep(0.3, 1.0, rho2);
  // Bounded, so a bright edge gets a ring and not a black outline.
  float detail = clamp(luma - ringLuma, -0.06, 0.06);
  float sharp = luma + detail * mix(sharpen, -0.8 * min(softness, 1.0), rim);
  vec3 tone = mix(color - luma, ring - ringLuma, chroma);
  color = sharp + tone;

  // Noise is the sensor's, so it is fixed to its pixels, not to the scene, and
  // rises with the gain the exposure asked for. Two sizes: the fine one is the
  // sensor, the coarse one what compression makes of it.
  float gain = exp2(clamp(texture2D(adaptation, vec2(0.5)).r, -1.0, 2.0) * 0.8);
  float tick = floor(time * 30.0);
  vec2 cell = uv * resolution;
  vec3 fine = bodycamHash(vec3(cell, tick)) - 0.5;
  vec3 coarse = bodycamHash(vec3(floor(cell / 2.5), tick + 17.0)) - 0.5;
  vec3 grain = mix(fine, coarse, 0.45);
  grain = mix(vec3(grain.g), grain, 0.35);
  float shade = clamp(sharp, 0.0, 1.0);
  color += grain * noise * gain * mix(1.5, 0.45, shade) * smoothstep(0.0, 0.05, shade);

  // The barrel of the lens closes in on the corners.
  color *= 1.0 - vignette * smoothstep(0.45, 1.05, rho2);

  outputColor = vec4(pow(clamp(color, 0.0, 1.0), vec3(2.2)), inputColor.a);
}
`;

const LENS_SETTINGS = [
  "distortion",
  "aberration",
  "sharpen",
  "softness",
  "chroma",
  "noise",
  "vignette",
  "skew",
] as const;

export type BodycamLensSettings = Record<(typeof LENS_SETTINGS)[number], number>;

export class BodycamLensEffect extends Effect {
  /** `adaptation` is the eye-adaptation texel: its red channel is the stops in force. */
  constructor(adaptation: THREE.Uniform<THREE.Texture | null>) {
    super("BodycamLensEffect", FRAGMENT, {
      blendFunction: BlendFunction.SRC,
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ["adaptation", adaptation],
        ...LENS_SETTINGS.map((name) => [name, new THREE.Uniform(0)] as const),
      ]),
    });
  }

  set(settings: Partial<BodycamLensSettings>): void {
    for (const name of LENS_SETTINGS) {
      const value = settings[name];
      const uniform = this.uniforms.get(name);
      if (value !== undefined && uniform) uniform.value = value;
    }
  }
}
