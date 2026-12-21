import * as THREE from "three";
import { Pass, RenderPass } from "postprocessing";

/**
 * Temporal antialiasing for the world.
 *
 * One frame has one sample a pixel, which is not enough for corrugated steel,
 * chain link or a ridge line: they crawl as the camera moves, and an edge
 * filter such as SMAA can only smooth what one frame shows. Here each frame
 * is drawn a fraction of a pixel aside from the last (`JitteredRenderPass`),
 * and `TemporalAAPass` averages it with what the previous frames found at the
 * same place in the world, so a still image converges on many samples a pixel
 * for the cost of one.
 *
 * Where a pixel was last frame comes from its depth and the two cameras. A
 * soldier's own motion is not in that, so the history is first clipped to the
 * colours the current frame has around the pixel: what no longer belongs is
 * pulled to what is there now, instead of trailing behind it.
 *
 * It runs on the scene's linear light, before the weapon, the bloom and the
 * grade. The weapon has a camera of its own and would be smeared by the
 * world's motion; SMAA at the end of the chain still covers it.
 */

const SAMPLES = 8;

function halton(index: number, base: number): number {
  let result = 0;
  let f = 1;
  let i = index;
  while (i > 0) {
    f /= base;
    result += f * (i % base);
    i = Math.floor(i / base);
  }
  return result;
}

/** Subpixel offsets in pixels, -0.5 to 0.5, evenly spread in any run. */
export const JITTER: readonly (readonly [number, number])[] = Array.from(
  { length: SAMPLES },
  (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5] as const,
);

/** What the render pass did to the camera, for the resolve to undo. */
export class CameraJitter {
  readonly offset = new THREE.Vector2();
  readonly clean = new THREE.Matrix4();
  private frame = 0;
  private applied = false;

  apply(camera: THREE.Camera, width: number, height: number): void {
    this.restore(camera);
    this.clean.copy(camera.projectionMatrix);
    const [x, y] = JITTER[this.frame % SAMPLES] ?? [0, 0];
    this.frame += 1;
    this.offset.set(x, y);
    const e = camera.projectionMatrix.elements;
    // A shift in clip space is added to the terms that multiply view z.
    e[8] = (e[8] ?? 0) - (2 * x) / width;
    e[9] = (e[9] ?? 0) - (2 * y) / height;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    this.applied = true;
  }

  restore(camera: THREE.Camera): void {
    if (!this.applied) return;
    camera.projectionMatrix.copy(this.clean);
    camera.projectionMatrixInverse.copy(this.clean).invert();
    this.applied = false;
  }
}

/** The composer's scene pass, drawn through a camera moved by under a pixel. */
export class JitteredRenderPass extends RenderPass {
  private readonly view: THREE.Camera;
  private readonly jitter: CameraJitter;

  constructor(scene: THREE.Scene, camera: THREE.Camera, jitter: CameraJitter) {
    super(scene, camera);
    this.view = camera;
    this.jitter = jitter;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    outputBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
    stencilTest?: boolean,
  ): void {
    this.jitter.apply(this.view, inputBuffer.width, inputBuffer.height);
    super.render(renderer, inputBuffer, outputBuffer, deltaTime, stencilTest);
  }
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4( position.xy, 1.0, 1.0 );
}
`;

const RESOLVE = /* glsl */ `
uniform sampler2D tCurrent;
uniform sampler2D tHistory;
uniform highp sampler2D tDepth;
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform mat4 uPreviousViewProjection;
uniform vec2 uTexel;
uniform vec2 uJitter;
uniform float uLogFar;
uniform float uReset;
varying vec2 vUv;

// Averaged in linear light one glint outweighs every dark sample around it and
// the edge stays jagged; compressed first, the average is what the eye sees.
vec3 squeeze( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
vec3 unsqueeze( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 1e-3 ); }

vec3 toYCoCg( vec3 c ) {
  return vec3( dot( c, vec3( 0.25, 0.5, 0.25 ) ), dot( c, vec3( 0.5, 0.0, -0.5 ) ), dot( c, vec3( -0.25, 0.5, -0.25 ) ) );
}
vec3 fromYCoCg( vec3 c ) {
  float t = c.x - c.z;
  return vec3( t + c.y, c.x + c.z, t - c.y );
}

// Catmull-Rom in five bilinear taps. Plain bilinear history loses a little
// sharpness every frame, which is the blur temporal filters are known for.
vec3 history( vec2 uv ) {
  vec2 size = 1.0 / uTexel;
  vec2 p = uv * size;
  vec2 c = floor( p - 0.5 ) + 0.5;
  vec2 f = p - c;
  vec2 w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) );
  vec2 w1 = 1.0 + f * f * ( -2.5 + 1.5 * f );
  vec2 w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
  vec2 w3 = f * f * ( -0.5 + 0.5 * f );
  vec2 w12 = w1 + w2;
  vec2 t0 = ( c - 1.0 ) * uTexel;
  vec2 t3 = ( c + 2.0 ) * uTexel;
  vec2 t12 = ( c + w2 / w12 ) * uTexel;
  vec4 sum = vec4( texture2D( tHistory, vec2( t12.x, t12.y ) ).rgb, 1.0 ) * w12.x * w12.y;
  sum += vec4( texture2D( tHistory, vec2( t12.x, t0.y ) ).rgb, 1.0 ) * w12.x * w0.y;
  sum += vec4( texture2D( tHistory, vec2( t0.x, t12.y ) ).rgb, 1.0 ) * w0.x * w12.y;
  sum += vec4( texture2D( tHistory, vec2( t3.x, t12.y ) ).rgb, 1.0 ) * w3.x * w12.y;
  sum += vec4( texture2D( tHistory, vec2( t12.x, t3.y ) ).rgb, 1.0 ) * w12.x * w3.y;
  return max( sum.rgb / sum.a, 0.0 );
}

void main() {
  vec3 mean = vec3( 0.0 );
  vec3 square = vec3( 0.0 );
  vec3 filtered = vec3( 0.0 );
  float weight = 0.0;
  float nearest = 1.0;
  vec2 nearestAt = vec2( 0.0 );
  for ( int y = -1; y <= 1; y ++ ) {
    for ( int x = -1; x <= 1; x ++ ) {
      vec2 o = vec2( float( x ), float( y ) );
      vec3 c = toYCoCg( squeeze( max( texture2D( tCurrent, vUv + o * uTexel ).rgb, 0.0 ) ) );
      mean += c;
      square += c * c;
      // This frame's sample sits uJitter off the pixel's centre.
      vec2 off = o + uJitter;
      float w = exp( -2.29 * dot( off, off ) );
      filtered += c * w;
      weight += w;
      // The nearest surface around decides the motion, so a moving edge
      // carries its own antialiased fringe with it.
      float z = texture2D( tDepth, vUv + o * uTexel ).r;
      if ( z < nearest ) { nearest = z; nearestAt = o; }
    }
  }
  filtered /= weight;
  mean /= 9.0;
  vec3 spread = sqrt( max( square / 9.0 - mean * mean, 0.0 ) );

  // Where this point of the world was on last frame's screen. The logarithmic
  // depth buffer stores log2( 1 + w ) / log2( 1 + far ).
  vec2 at = vUv + nearestAt * uTexel;
  vec4 far = uInverseProjection * vec4( at * 2.0 - 1.0, 1.0, 1.0 );
  vec3 ray = far.xyz / far.w;
  float w = exp2( nearest * uLogFar ) - 1.0;
  vec3 view = ray / max( -ray.z, 1e-5 ) * w;
  vec4 was = uPreviousViewProjection * uCameraWorld * vec4( view, 1.0 );
  vec2 motion = ( was.xy / was.w * 0.5 + 0.5 ) - at;
  vec2 from = vUv + motion;

  bool lost = was.w <= 0.0 || from.x < 0.0 || from.y < 0.0 || from.x > 1.0 || from.y > 1.0;
  if ( lost || uReset > 0.5 ) {
    gl_FragColor = vec4( unsqueeze( fromYCoCg( filtered ) ), 1.0 );
    return;
  }

  vec3 old = toYCoCg( squeeze( history( from ) ) );
  // Clip toward the mean, not clamp per channel, which would shift the hue.
  vec3 reach = spread * 1.15 + 0.0015;
  vec3 delta = old - mean;
  vec3 units = abs( delta / reach );
  float over = max( units.x, max( units.y, units.z ) );
  if ( over > 1.0 ) old = mean + delta / over;

  // A still pixel averages over about sixteen frames. A moving one forgets
  // faster: its history has been resampled every frame on the way here.
  float speed = length( motion / uTexel );
  float blend = mix( 0.06, 0.18, clamp( speed / 24.0, 0.0, 1.0 ) );
  vec3 color = unsqueeze( fromYCoCg( mix( old, filtered, blend ) ) );
  // A NaN in the history would live there for ever.
  if ( !( color.r + color.g + color.b >= 0.0 ) ) color = vec3( 0.0 );
  gl_FragColor = vec4( min( color, vec3( 64.0 ) ), 1.0 );
}
`;

/**
 * The copy back into the composer, with the sharpness the average cost put
 * back: a negative lobe that shrinks where the neighbourhood already spans a
 * wide range, so a hard edge does not ring (after AMD's CAS).
 */
const PRESENT = /* glsl */ `
uniform sampler2D tCurrent;
uniform vec2 uTexel;
uniform float uSharpness;
varying vec2 vUv;

vec3 squeeze( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
vec3 unsqueeze( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 1e-3 ); }

void main() {
  vec3 e = squeeze( texture2D( tCurrent, vUv ).rgb );
  vec3 b = squeeze( texture2D( tCurrent, vUv + vec2( 0.0, -uTexel.y ) ).rgb );
  vec3 d = squeeze( texture2D( tCurrent, vUv + vec2( -uTexel.x, 0.0 ) ).rgb );
  vec3 f = squeeze( texture2D( tCurrent, vUv + vec2( uTexel.x, 0.0 ) ).rgb );
  vec3 h = squeeze( texture2D( tCurrent, vUv + vec2( 0.0, uTexel.y ) ).rgb );
  vec3 lo = min( e, min( min( b, d ), min( f, h ) ) );
  vec3 hi = max( e, max( max( b, d ), max( f, h ) ) );
  vec3 amount = sqrt( clamp( min( lo, 1.0 - hi ) / max( hi, 1e-4 ), 0.0, 1.0 ) );
  vec3 w = -amount * mix( 0.0, 0.2, uSharpness );
  vec3 color = ( e + ( b + d + f + h ) * w ) / ( 1.0 + 4.0 * w );
  gl_FragColor = vec4( unsqueeze( clamp( color, 0.0, 0.985 ) ), 1.0 );
}
`;

function historyTarget(): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
  target.texture.generateMipmaps = false;
  return target;
}

/** A camera that moved further than this in a frame was cut, not walked. */
const CUT_METRES = 6;

export class TemporalAAPass extends Pass {
  private readonly resolve: THREE.ShaderMaterial;
  private readonly present: THREE.ShaderMaterial;
  private read = historyTarget();
  private write = historyTarget();
  private reset = true;
  private readonly jitter: CameraJitter;
  private readonly view: THREE.PerspectiveCamera;
  private readonly position = new THREE.Vector3();
  private readonly lastPosition = new THREE.Vector3(Infinity, 0, 0);

  constructor(jitter: CameraJitter, camera: THREE.PerspectiveCamera) {
    super("TemporalAAPass");
    this.jitter = jitter;
    this.view = camera;
    this.needsDepthTexture = true;
    this.needsSwap = true;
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
    const texel = { value: new THREE.Vector2(1, 1) };
    this.resolve = material(RESOLVE, {
      tCurrent: { value: null },
      tHistory: { value: null },
      tDepth: { value: null },
      uInverseProjection: { value: new THREE.Matrix4() },
      uCameraWorld: { value: new THREE.Matrix4() },
      uPreviousViewProjection: { value: new THREE.Matrix4() },
      uTexel: texel,
      uJitter: { value: new THREE.Vector2() },
      uLogFar: { value: 1 },
      uReset: { value: 1 },
    });
    this.present = material(PRESENT, {
      tCurrent: { value: null },
      uTexel: texel,
      uSharpness: { value: 0.7 },
    });
    this.fullscreenMaterial = this.resolve;
  }

  override setDepthTexture(depthTexture: THREE.Texture): void {
    this.resolve.uniforms.tDepth!.value = depthTexture;
  }

  override setSize(width: number, height: number): void {
    this.read.setSize(width, height);
    this.write.setSize(width, height);
    (this.resolve.uniforms.uTexel!.value as THREE.Vector2).set(1 / width, 1 / height);
    this.reset = true;
  }

  override render(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    outputBuffer: THREE.WebGLRenderTarget,
    deltaTime = 0,
  ): void {
    const u = this.resolve.uniforms;
    const { view: camera, jitter } = this;
    // Everything from here on draws through the camera as it really is.
    jitter.restore(camera);
    this.position.setFromMatrixPosition(camera.matrixWorld);
    if (this.lastPosition.distanceTo(this.position) > CUT_METRES) this.reset = true;
    this.lastPosition.copy(this.position);

    u.tCurrent!.value = inputBuffer.texture;
    u.tHistory!.value = this.read.texture;
    (u.uInverseProjection!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (u.uCameraWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    (u.uJitter!.value as THREE.Vector2).copy(jitter.offset);
    u.uLogFar!.value = Math.log2(camera.far + 1);
    u.uReset!.value = this.reset ? 1 : 0;
    this.fullscreenMaterial = this.resolve;
    renderer.setRenderTarget(this.write);
    renderer.render(this.scene, this.camera);

    this.present.uniforms.tCurrent!.value = this.write.texture;
    this.fullscreenMaterial = this.present;
    renderer.setRenderTarget(this.renderToScreen ? null : outputBuffer);
    renderer.render(this.scene, this.camera);

    [this.read, this.write] = [this.write, this.read];
    (u.uPreviousViewProjection!.value as THREE.Matrix4).multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    // The warmup walks a frame of no duration that compiles and draws nothing.
    this.reset = deltaTime === 0;
  }

  override dispose(): void {
    super.dispose();
    this.read.dispose();
    this.write.dispose();
    this.resolve.dispose();
    this.present.dispose();
  }
}
