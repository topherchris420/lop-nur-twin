import * as THREE from "three";
import { Pass } from "postprocessing";

/**
 * Eye adaptation: exposure that follows what the player is looking at.
 *
 * A fixed exposure has to be right for the brightest thing in the game, so a
 * shaded wall three metres away sits in the toe of the film curve for as long
 * as you stand there. An eye does not do that. This meters the frame the way a
 * camera does, as the average of its log luminance weighted to the centre, and
 * moves the exposure part of the way toward showing that average as mid-grey,
 * quickly when the view gets brighter and slowly when it gets darker.
 *
 * Part of the way, and within a stop or so: the authored exposure stays the
 * look of the place, and shade still reads as shade. The result is a single
 * texel the tone mapper reads, so nothing is ever read back to the CPU.
 */

const SIDE = 64;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}
`;

const METER = /* glsl */ `
uniform sampler2D tCurrent;
varying vec2 vUv;
void main() {
  // Four bilinear taps spread over the block this texel stands for.
  vec3 c = vec3( 0.0 );
  vec2 s = vec2( 0.25 / ${SIDE}.0 );
  c += texture2D( tCurrent, vUv + s * vec2( -1.0, -1.0 ) ).rgb;
  c += texture2D( tCurrent, vUv + s * vec2( 1.0, -1.0 ) ).rgb;
  c += texture2D( tCurrent, vUv + s * vec2( -1.0, 1.0 ) ).rgb;
  c += texture2D( tCurrent, vUv + s * vec2( 1.0, 1.0 ) ).rgb;
  // The sun's disc is not what the eye adapts to.
  float luma = clamp( dot( c * 0.25, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-4, 4.0 );
  vec2 d = ( vUv - vec2( 0.5, 0.48 ) ) * vec2( 1.7, 2.0 );
  float w = 0.08 + exp( -dot( d, d ) * 2.2 );
  gl_FragColor = vec4( log2( luma ) * w, w, 0.0, 1.0 );
}
`;

const ADAPT = /* glsl */ `
uniform sampler2D tMeter;
uniform sampler2D tPrevious;
uniform float uKey;
uniform float uStrength;
uniform vec2 uRange;
uniform vec2 uRates;
uniform float uDelta;
uniform float uReset;
void main() {
  vec4 meter = textureLod( tMeter, vec2( 0.5 ), ${Math.log2(SIDE)}.0 );
  float scene = meter.r / max( meter.g, 1e-4 );
  float target = clamp( ( log2( uKey ) - scene ) * uStrength, uRange.x, uRange.y );
  float held = texture2D( tPrevious, vec2( 0.5 ) ).r;
  // Falling exposure is the eye meeting light, which it does in a moment;
  // opening up in the dark takes seconds.
  float rate = target < held ? uRates.x : uRates.y;
  float stops = uReset > 0.5 ? target : mix( held, target, 1.0 - exp( -uDelta * rate ) );
  if ( !( stops >= uRange.x && stops <= uRange.y ) ) stops = 0.0;
  gl_FragColor = vec4( stops, scene, 0.0, 1.0 );
}
`;

export interface EyeAdaptationSettings {
  /** Scene-linear luminance the authored exposure was made for. */
  key: number;
  /** 0 leaves the authored exposure alone; 1 would render every view mid-grey. */
  strength: number;
  /** Stops below and above the authored exposure. */
  range: readonly [number, number];
  /** How fast exposure falls and rises, per second. An eye's, unless given. */
  rates?: readonly [number, number];
}

/** An eye meets light in a moment and opens up in the dark over seconds. */
const EYE_RATES = [3.2, 1.1] as const;

export class EyeAdaptationPass extends Pass {
  private readonly meter: THREE.ShaderMaterial;
  private readonly adapt: THREE.ShaderMaterial;
  private readonly metered: THREE.WebGLRenderTarget;
  private read: THREE.WebGLRenderTarget;
  private write: THREE.WebGLRenderTarget;
  private reset = true;
  private gl: THREE.WebGLRenderer | null = null;
  /** The uniform the tone mapper shares: red is the stops to add. */
  readonly output: THREE.Uniform<THREE.Texture | null> = new THREE.Uniform(null);

  constructor() {
    super("EyeAdaptationPass");
    this.needsSwap = false;
    const target = (size: number, mipmaps: boolean): THREE.WebGLRenderTarget =>
      new THREE.WebGLRenderTarget(size, size, {
        type: THREE.HalfFloatType,
        minFilter: mipmaps ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter,
        magFilter: mipmaps ? THREE.LinearFilter : THREE.NearestFilter,
        generateMipmaps: mipmaps,
        depthBuffer: false,
      });
    this.metered = target(SIDE, true);
    this.read = target(1, false);
    this.write = target(1, false);
    const material = (
      fragmentShader: string,
      uniforms: Record<string, THREE.IUniform>,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    this.meter = material(METER, {
      tCurrent: { value: null },
    });
    this.adapt = material(ADAPT, {
      tMeter: { value: this.metered.texture },
      tPrevious: { value: null },
      uKey: { value: 0.3 },
      uStrength: { value: 0.5 },
      uRange: { value: new THREE.Vector2(-1, 1) },
      uRates: { value: new THREE.Vector2(...EYE_RATES) },
      uDelta: { value: 0 },
      uReset: { value: 1 },
    });
    this.fullscreenMaterial = this.meter;
    this.output.value = this.read.texture;
  }

  configure(settings: EyeAdaptationSettings): void {
    const u = this.adapt.uniforms;
    u.uKey!.value = settings.key;
    u.uStrength!.value = settings.strength;
    (u.uRange!.value as THREE.Vector2).set(...settings.range);
    (u.uRates!.value as THREE.Vector2).set(...(settings.rates ?? EYE_RATES));
    this.reset = true;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    _outputBuffer: THREE.WebGLRenderTarget,
    deltaTime = 0,
  ): void {
    this.gl = renderer;
    this.meter.uniforms.tCurrent!.value = inputBuffer.texture;
    this.fullscreenMaterial = this.meter;
    renderer.setRenderTarget(this.metered);
    renderer.render(this.scene, this.camera);

    const u = this.adapt.uniforms;
    u.tPrevious!.value = this.read.texture;
    u.uDelta!.value = Math.min(0.25, deltaTime);
    u.uReset!.value = this.reset ? 1 : 0;
    this.fullscreenMaterial = this.adapt;
    renderer.setRenderTarget(this.write);
    renderer.render(this.scene, this.camera);
    [this.read, this.write] = [this.write, this.read];
    this.output.value = this.read.texture;
    // The warmup walks a frame of no duration that compiles and draws nothing.
    this.reset = deltaTime === 0;
  }

  /** The scene's metered log2 luminance and the stops applied. Tools only. */
  inspect(): { stops: number; scene: number } | null {
    if (this.gl === null) return null;
    const pixel = new Uint16Array(4);
    this.gl.readRenderTargetPixels(this.read, 0, 0, 1, 1, pixel);
    const value = (i: number): number => THREE.DataUtils.fromHalfFloat(pixel[i] ?? 0);
    return { stops: value(0), scene: value(1) };
  }

  override dispose(): void {
    super.dispose();
    this.metered.dispose();
    this.read.dispose();
    this.write.dispose();
    this.meter.dispose();
    this.adapt.dispose();
  }
}
