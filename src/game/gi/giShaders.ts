import * as THREE from "three";
import { patchShader } from "@/gfx/shaderPatch";
import { ALPHA, BLOCK, SUPER, TILE, WINDOW_TILES } from "./voxelScene";

/**
 * The GLSL of the global illumination system: the voxel ray tracer, the pass
 * that folds its rays into probes, and the lookup every lit material does.
 *
 * Three quantities are carried per probe, all as averages over the sphere of
 * the incoming radiance L(w):
 *
 *   a0 = mean( L )          the average radiance
 *   a1 = mean( L w )        its first moment, one vector per colour channel
 *
 * which is the first two bands of spherical harmonics without the constants.
 * The cosine-weighted integral over a hemisphere around n is then
 * `E(n) = pi * ( a0 + 2 a1.n )`; `giIrradiance` uses a reconstruction that
 * agrees with it to first order and cannot go negative.
 */

/** Rays per probe per update. */
export const RAYS = 48;

/** Slabs of the atlas along its depth: a0, then a1 for x, y and z. */
export const SLABS = 4;

/* ------------------------------------------------------------------ */
/* Shared by the passes and the materials                              */
/* ------------------------------------------------------------------ */

const PROBE_GLSL = /* glsl */ `
// One probe grid's answer at a point: radiance moments, already divided by the
// weight of the probes that were allowed to answer. w is that weight.
struct GiSample {
  vec3 mean;
  vec3 mx;
  vec3 my;
  vec3 mz;
  float weight;
};

// The atlas is ( x, z, y + slab * ny ): height is the atlas's depth, because
// the grid has few layers and a render target is drawn one slice at a time.
GiSample giFetch( highp sampler3D atlas, vec3 gridMin, vec3 gridMax, vec3 res, vec3 p ) {
  vec3 uvw = ( p - gridMin ) / ( gridMax - gridMin );
  vec3 cell = clamp( uvw * res, vec3( 0.5 ), res - 0.5 );
  vec2 st = cell.xz / res.xz;
  float depth = res.y * ${SLABS}.0;
  vec4 s0 = textureLod( atlas, vec3( st, cell.y / depth ), 0.0 );
  vec4 s1 = textureLod( atlas, vec3( st, ( cell.y + res.y ) / depth ), 0.0 );
  vec4 s2 = textureLod( atlas, vec3( st, ( cell.y + res.y * 2.0 ) / depth ), 0.0 );
  vec4 s3 = textureLod( atlas, vec3( st, ( cell.y + res.y * 3.0 ) / depth ), 0.0 );
  // Everything is stored multiplied by the probe's validity, so the hardware's
  // trilinear blend is a weighted average once it is divided out again: a
  // probe buried in a wall contributes nothing instead of contributing black.
  float inv = 1.0 / max( s0.a, 1e-4 );
  GiSample g;
  g.mean = s0.rgb * inv;
  g.mx = s1.rgb * inv;
  g.my = s2.rgb * inv;
  g.mz = s3.rgb * inv;
  // Fade out over the last cell and a half, so walking never shows an edge.
  vec3 edge = min( uvw, 1.0 - uvw ) * res;
  vec3 fade = smoothstep( vec3( 0.0 ), vec3( 1.5, 1.0, 1.5 ), edge );
  g.weight = smoothstep( 0.02, 0.3, s0.a ) * fade.x * fade.y * fade.z;
  return g;
}

float giChannel( float mean, vec3 moment, vec3 n ) {
  // Irradiance / pi. The linear form rings below zero under a strong
  // directional light; this one (Hazel 2015) keeps its first two moments and
  // stays positive.
  float len = length( moment );
  if ( mean <= 1e-6 || len <= 1e-7 ) return max( mean, 0.0 );
  float r = min( len / mean, 0.98 );
  float q = 0.5 + 0.5 * dot( moment, n ) / len;
  float p = 1.0 + 2.0 * r;
  float a = ( 1.0 - r ) / ( 1.0 + r );
  return mean * ( a + ( 1.0 - a ) * ( p + 1.0 ) * pow( max( q, 0.0 ), p ) );
}

// Cosine-weighted average radiance around n: irradiance / pi.
vec3 giRadiance( GiSample g, vec3 n ) {
  return vec3(
    giChannel( g.mean.r, vec3( g.mx.r, g.my.r, g.mz.r ), n ),
    giChannel( g.mean.g, vec3( g.mx.g, g.my.g, g.mz.g ), n ),
    giChannel( g.mean.b, vec3( g.mx.b, g.my.b, g.mz.b ), n )
  );
}
`;

/* ------------------------------------------------------------------ */
/* Tracing                                                             */
/* ------------------------------------------------------------------ */

export const PASS_VERTEX = /* glsl */ `
void main() {
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}
`;

const RAY_GLSL = /* glsl */ `
#define GI_RAYS ${RAYS}
uniform mat3 giSpin;

// A Fibonacci spiral covers the sphere evenly with any number of rays. The
// whole set is turned by a new random rotation each update, so the average
// over updates converges on the integral and not on one pattern of rays.
vec3 giRay( int i ) {
  float k = float( i ) + 0.5;
  float y = 1.0 - 2.0 * k / float( GI_RAYS );
  float r = sqrt( max( 0.0, 1.0 - y * y ) );
  float phi = k * 2.39996323;
  return giSpin * vec3( cos( phi ) * r, y, sin( phi ) * r );
}
`;

const mid = (a: number, b: number): string => ((a + b) / 2 / 255).toFixed(4);

/**
 * One texel per ray: `x` is a column of probes, `y` a height layer times the
 * ray index. Writes the radiance arriving along the ray and, in alpha, what
 * the ray learned: -1 when the probe sits inside something, 0 when the ray hit
 * the world, 1 when it reached the sky.
 */
export const TRACE_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler3D;
${RAY_GLSL}
${PROBE_GLSL}

#define WINDOW ${TILE * WINDOW_TILES}
#define SKIP_SUPER ${SUPER}
#define SKIP_BLOCK ${BLOCK}

uniform sampler3D voxNear;
uniform sampler3D voxFar;
// Voxel edge, floor height, height in voxels.
uniform vec3 voxNearSpec;
uniform vec3 voxFarSpec;
// The trusted part of each window, in world metres: min x, min z, max x, max z.
uniform vec4 voxNearRect;
uniform vec4 voxFarRect;
// Ground height and the ground's albedo over the far window, toroidal.
uniform sampler2D giGround;

uniform sampler3D probesNear;
uniform sampler3D probesFar;
uniform vec3 probesNearMin;
uniform vec3 probesNearMax;
uniform vec3 probesNearRes;
uniform vec3 probesFarMin;
uniform vec3 probesFarMax;
uniform vec3 probesFarRes;

uniform vec3 gridMin;
uniform vec3 gridSpacing;
uniform ivec3 gridRes;

uniform samplerCube skyMap;
uniform float skyLod;
uniform float skyGain;
uniform vec3 hemiSky;
uniform vec3 hemiGround;
uniform vec3 sunDir;
uniform vec3 sunIrradiance;

out vec4 giOut;

int giWrap( int v, int n ) {
  int m = v % n;
  return m < 0 ? m + n : m;
}

vec4 groundAt( vec2 xz ) {
  if ( xz.x < voxFarRect.x || xz.y < voxFarRect.y || xz.x > voxFarRect.z || xz.y > voxFarRect.w ) {
    return vec4( 0.34, 0.27, 0.19, 0.0 );
  }
  return texture( giGround, xz / ( voxFarSpec.x * float( WINDOW ) ) );
}

vec4 voxelAt( sampler3D vox, vec3 spec, ivec3 v ) {
  return texelFetch( vox, ivec3( giWrap( v.x, WINDOW ), v.y, giWrap( v.z, WINDOW ) ), 0 );
}

/**
 * Walks one voxel grid from \`t\` to \`tEnd\`. Alpha says how big a block around
 * the current voxel is empty, so open air is crossed sixteen voxels at a time
 * and only the last few cells before a surface are taken one by one.
 * Returns true on a hit; otherwise leaves \`t\` where the ray left the grid.
 */
bool march(
  sampler3D vox, vec3 spec, vec4 rect, vec3 o, vec3 d, inout float t, float tEnd,
  out vec3 albedo, out vec3 normal
) {
  albedo = vec3( 0.0 );
  normal = vec3( 0.0, 1.0, 0.0 );
  if ( rect.z <= rect.x ) return false;
  vec3 lo = vec3( rect.x, spec.y, rect.y );
  vec3 hi = vec3( rect.z, spec.y + spec.z * spec.x, rect.w );
  vec3 inv = 1.0 / ( abs( d ) + 1e-7 ) * ( step( 0.0, d ) * 2.0 - 1.0 );
  vec3 ta = ( lo - o ) * inv;
  vec3 tb = ( hi - o ) * inv;
  vec3 tn = min( ta, tb );
  vec3 tf = max( ta, tb );
  float enter = max( max( tn.x, tn.y ), max( tn.z, t ) );
  float leave = min( min( tf.x, tf.y ), min( tf.z, tEnd ) );
  if ( enter >= leave ) return false;

  float eps = spec.x * 0.002;
  float at = enter;
  for ( int i = 0; i < 72; i ++ ) {
    vec3 p = o + d * ( at + eps );
    if ( at >= leave ) break;
    vec3 local = vec3( p.x, p.y - spec.y, p.z ) / spec.x;
    ivec3 v = ivec3( floor( local ) );
    if ( v.y < 0 || v.y >= int( spec.z ) ) break;
    vec4 texel = voxelAt( vox, spec, v );
    if ( texel.a > ${mid(ALPHA.empty, ALPHA.solid)} ) {
      albedo = texel.rgb * texel.rgb;
      t = at;
      return true;
    }
    float cell = texel.a < ${mid(ALPHA.superEmpty, ALPHA.blockEmpty)} ? float( SKIP_SUPER )
      : texel.a < ${mid(ALPHA.blockEmpty, ALPHA.empty)} ? float( SKIP_BLOCK ) : 1.0;
    vec3 base = floor( local / cell ) * cell;
    vec3 wall = ( base + step( 0.0, d ) * cell ) * spec.x + vec3( 0.0, spec.y, 0.0 );
    vec3 tw = ( wall - o ) * inv;
    float next = min( tw.x, min( tw.y, tw.z ) );
    // The face the ray leaves through is the face it enters the next cell by.
    normal = next == tw.x ? vec3( -sign( d.x ), 0.0, 0.0 )
      : next == tw.y ? vec3( 0.0, -sign( d.y ), 0.0 )
      : vec3( 0.0, 0.0, -sign( d.z ) );
    at = max( next, at + eps );
  }
  t = max( t, min( at, leave ) );
  return false;
}

/** Where a ray meets the ground, by two steps of refining a flat plane. */
float groundHit( vec3 o, vec3 d ) {
  if ( d.y > -1e-3 ) return 1e6;
  float t = max( ( groundAt( o.xz ).a - o.y ) / d.y, 0.0 );
  for ( int i = 0; i < 2; i ++ ) {
    t = max( ( groundAt( o.xz + d.xz * t ).a - o.y ) / d.y, 0.0 );
  }
  return t;
}

/** True when nothing solid lies along the ray. */
bool clearTo( vec3 o, vec3 d ) {
  float t = 0.0;
  vec3 a;
  vec3 n;
  bool inside = o.x > voxNearRect.x && o.z > voxNearRect.y && o.x < voxNearRect.z && o.z < voxNearRect.w;
  if ( inside && march( voxNear, voxNearSpec, voxNearRect, o, d, t, 1e5, a, n ) ) return false;
  return !march( voxFar, voxFarSpec, voxFarRect, o, d, t, 1e5, a, n );
}

vec3 skyRadiance( vec3 d ) {
  return textureLod( skyMap, d, skyLod ).rgb * skyGain
    + mix( hemiGround, hemiSky, d.y * 0.5 + 0.5 ) * 0.31830989;
}

/** Light already in the probes at a surface: last update's answer, so every update adds a bounce. */
vec3 bounced( vec3 p, vec3 n ) {
  GiSample far = giFetch( probesFar, probesFarMin, probesFarMax, probesFarRes,
    p + n * ( probesFarMax - probesFarMin ) / probesFarRes * 0.35 );
  GiSample near = giFetch( probesNear, probesNearMin, probesNearMax, probesNearRes,
    p + n * ( probesNearMax - probesNearMin ) / probesNearRes * 0.5 );
  vec3 light = skyRadiance( n ) * step( 0.0, n.y ) * 0.6;
  if ( far.weight > 0.0 ) light = mix( light, giRadiance( far, n ), far.weight );
  if ( near.weight > 0.0 ) light = mix( light, giRadiance( near, n ), near.weight );
  return light;
}

void main() {
  ivec2 px = ivec2( gl_FragCoord.xy );
  int ray = px.y % GI_RAYS;
  ivec3 probe = ivec3( px.x % gridRes.x, px.y / GI_RAYS, px.x / gridRes.x );
  vec3 o = gridMin + ( vec3( probe ) + 0.5 ) * gridSpacing;
  vec3 d = giRay( ray );

  // A probe under the ground or inside a wall must not answer for the light
  // outside it.
  bool buried = o.y < groundAt( o.xz ).a + 0.05;
  bool inNear = o.x > voxNearRect.x && o.z > voxNearRect.y && o.x < voxNearRect.z && o.z < voxNearRect.w;
  vec3 spec = inNear ? voxNearSpec : voxFarSpec;
  vec3 local = vec3( o.x, o.y - spec.y, o.z ) / spec.x;
  ivec3 cell = ivec3( floor( local ) );
  if ( cell.y >= 0 && cell.y < int( spec.z ) ) {
    float a = inNear ? voxelAt( voxNear, spec, cell ).a : voxelAt( voxFar, spec, cell ).a;
    buried = buried || a > ${mid(ALPHA.empty, ALPHA.solid)};
  }
  if ( buried ) {
    giOut = vec4( 0.0, 0.0, 0.0, -1.0 );
    return;
  }

  float tGround = groundHit( o, d );
  float t = 0.0;
  vec3 albedo;
  vec3 normal;
  float voxel = spec.x;
  bool hit = false;
  if ( inNear ) {
    hit = march( voxNear, voxNearSpec, voxNearRect, o, d, t, tGround, albedo, normal );
  }
  if ( !hit ) {
    voxel = voxFarSpec.x;
    hit = march( voxFar, voxFarSpec, voxFarRect, o, d, t, tGround, albedo, normal );
  }
  if ( !hit && tGround < 900.0 ) {
    hit = true;
    t = tGround;
    albedo = groundAt( o.xz + d.xz * t ).rgb;
    normal = vec3( 0.0, 1.0, 0.0 );
    voxel = 0.1;
  }
  if ( !hit ) {
    giOut = vec4( skyRadiance( d ), 1.0 );
    return;
  }

  // Lambert: what leaves the surface is its albedo times what arrives, over pi.
  // The sun arrives if a second ray reaches it; everything else is the probes.
  vec3 p = o + d * t + normal * voxel * 0.55;
  float facing = max( dot( normal, sunDir ), 0.0 );
  vec3 arriving = bounced( p, normal );
  if ( facing > 0.0 && clearTo( p + sunDir * voxel, sunDir ) ) {
    arriving += sunIrradiance * facing * 0.31830989;
  }
  giOut = vec4( min( albedo * arriving, vec3( 30.0 ) ), 0.0 );
}
`;

/* ------------------------------------------------------------------ */
/* Folding rays into probes                                            */
/* ------------------------------------------------------------------ */

/**
 * One atlas slice: one height layer of one slab. Blends this update's rays
 * into the previous atlas, read at the position the probe had before the grid
 * scrolled, so a probe keeps what it has learned when the player walks.
 */
export const FOLD_FRAGMENT = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler3D;
${RAY_GLSL}
uniform sampler2D rays;
uniform sampler3D previous;
uniform ivec3 gridRes;
uniform ivec3 gridShift;
uniform int layer;
uniform int slab;
uniform float memory;

out vec4 giOut;

void main() {
  ivec2 px = ivec2( gl_FragCoord.xy );
  int column = px.x + px.y * gridRes.x;

  vec4 moment = vec4( 0.0 );
  float open = 0.0;
  bool buried = false;
  for ( int i = 0; i < GI_RAYS; i ++ ) {
    vec4 r = texelFetch( rays, ivec2( column, layer * GI_RAYS + i ), 0 );
    if ( r.a < -0.5 ) { buried = true; break; }
    vec3 d = giRay( i );
    float w = slab == 0 ? 1.0 : slab == 1 ? d.x : slab == 2 ? d.y : d.z;
    moment.rgb += r.rgb * w;
    open += r.a;
  }
  moment.rgb /= float( GI_RAYS );
  open /= float( GI_RAYS );
  // A probe that sees no sky at all is sealed inside a hollow building, whose
  // darkness must not seep out through its wall.
  float valid = buried ? 0.0 : smoothstep( 0.0, 0.05, open );

  ivec3 was = ivec3( px.x, layer, px.y ) + gridShift;
  bool known = all( greaterThanEqual( was, ivec3( 0 ) ) ) && all( lessThan( was, gridRes ) );
  float count = 0.0;
  vec4 old = vec4( 0.0 );
  if ( known ) {
    count = texelFetch( previous, ivec3( was.x, was.z, was.y + gridRes.y ), 0 ).a;
    old = texelFetch( previous, ivec3( was.x, was.z, was.y + gridRes.y * slab ), 0 );
  }
  // A running average while the probe is young, an exponential one after.
  float blend = max( 1.0 / ( count + 1.0 ), 1.0 / memory );
  vec4 result = mix( old, vec4( moment.rgb * valid, valid ), blend );
  if ( slab == 1 ) result.a = min( count + 1.0, 4096.0 );
  giOut = result;
}
`;

/* ------------------------------------------------------------------ */
/* The lookup in every lit material                                    */
/* ------------------------------------------------------------------ */

/** three's own probe-grid chunk is replaced; the uniforms it declares are kept. */
const PARS_GLSL = /* glsl */ `
#if NUM_LIGHT_PROBE_GRIDS > 0
uniform highp sampler3D probesSH[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMin[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesMax[ NUM_LIGHT_PROBE_GRIDS ];
uniform vec3 probesResolution[ NUM_LIGHT_PROBE_GRIDS ];
uniform float probesIntensity[ NUM_LIGHT_PROBE_GRIDS ];
${PROBE_GLSL}

// What the last lit surface received, for '?giview=1'.
vec3 giReceived = vec3( 0.0 );
#endif
`;

/**
 * three answers with one grid, the last that contains the point, and adds it
 * to the environment map's light. Both are wrong here: these probes already
 * hold the sky, seen through whatever stands in front of it, so they replace
 * the environment's diffuse light rather than adding to it, and the two grids
 * have to fade into each other. Its loop goes; the blend is below.
 */
const STOCK_GRID_LOOP = `		int probeGrid = - 1;
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( isInsideLightProbeGrid( probeWorldPos, probeWorldNormal, probesMin[ i ], probesMax[ i ], probesResolution[ i ] ) ) probeGrid = UNROLLED_LOOP_INDEX;
		}
		#pragma unroll_loop_end
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_LIGHT_PROBE_GRIDS; i ++ ) {
			if ( probeGrid == UNROLLED_LOOP_INDEX ) irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];
		}
		#pragma unroll_loop_end
`;

const STOCK_IBL_DIFFUSE = `			irradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
`;

/**
 * Grid 0 is the far one and grid 1 the near one (`probeVolume.ts` sets their
 * order). A surface asks from half a cell off itself, which keeps the probes
 * behind a thin wall from having the larger say.
 *
 * `giOpen` is how the light arriving along the mirror direction compares with
 * what the unobstructed sky map would give. The environment map cannot know
 * that a wall stands in front of its horizon, so a reflection takes that much
 * of it: a steel door under a roof stops mirroring open sky.
 */
const GI_DIFFUSE = `${STOCK_IBL_DIFFUSE}
	float giOpen = 1.0;
	#if NUM_LIGHT_PROBE_GRIDS > 1
	{
		vec3 giP = probeWorldPos;
		vec3 giN = probeWorldNormal;
		vec3 giCellFar = ( probesMax[ 0 ] - probesMin[ 0 ] ) / probesResolution[ 0 ];
		vec3 giCellNear = ( probesMax[ 1 ] - probesMin[ 1 ] ) / probesResolution[ 1 ];
		GiSample giFar = giFetch( probesSH[ 0 ], probesMin[ 0 ], probesMax[ 0 ], probesResolution[ 0 ], giP + giN * giCellFar * 0.35 );
		GiSample giNear = giFetch( probesSH[ 1 ], probesMin[ 1 ], probesMax[ 1 ], probesResolution[ 1 ], giP + giN * giCellNear * 0.5 );
		float giWeight = 1.0 - ( 1.0 - giFar.weight ) * ( 1.0 - giNear.weight );
		if ( giWeight > 0.0 ) {
			vec3 giLight = giRadiance( giFar, giN ) * probesIntensity[ 0 ];
			giLight = giFar.weight > 0.0 ? mix( giLight, giRadiance( giNear, giN ) * probesIntensity[ 1 ], giNear.weight ) : giRadiance( giNear, giN ) * probesIntensity[ 1 ];
			// r188 accumulates sky and ambient light together. Fade that sum only once.
			irradiance = mix( irradiance, giLight * PI, giWeight );
			#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM ) && defined( RE_IndirectSpecular )
				vec3 giMirrorView = reflect( - geometryViewDir, geometryNormal );
				vec3 giMirror = transformNormalByInverseViewMatrix( giMirrorView, viewMatrix );
				vec3 giSeen = giFar.weight > 0.0 ? mix( giRadiance( giFar, giMirror ) * probesIntensity[ 0 ], giRadiance( giNear, giMirror ) * probesIntensity[ 1 ], giNear.weight ) : giRadiance( giNear, giMirror ) * probesIntensity[ 1 ];
				vec3 giAssumed = getIBLIrradiance( giMirrorView ) * RECIPROCAL_PI;
				vec3 giLuma = vec3( 0.2126, 0.7152, 0.0722 );
				float giRatio = dot( giSeen, giLuma ) / max( dot( giAssumed, giLuma ), 1e-4 );
				giOpen = mix( 1.0, clamp( giRatio, 0.0, 1.4 ), giWeight );
			#endif
		}
		// With what the sky still supplies past the grids' edge.
		giReceived = irradiance;
	}
	#endif
`;

/** The replacement for each chunk, from the text the installed three ships. */
export function giChunks(): Record<
  "lightprobes_pars_fragment" | "lights_fragment_begin" | "lights_fragment_maps",
  string
> {
  const { ShaderChunk } = THREE;
  return {
    lightprobes_pars_fragment: PARS_GLSL,
    lights_fragment_begin: patchShader(
      "gi (light loop)",
      ShaderChunk.lights_fragment_begin,
      [[STOCK_GRID_LOOP, ""]],
    ),
    lights_fragment_maps: patchShader(
      "gi (indirect light)",
      ShaderChunk.lights_fragment_maps,
      [
        [STOCK_IBL_DIFFUSE, GI_DIFFUSE],
        ["\tradiance += iblRadiance;", "\tradiance += iblRadiance * giOpen;"],
      ],
    ),
  };
}

let installed: boolean | null = null;

/**
 * Patches three's chunks, once. Every program that draws without probe grids,
 * which is every other route, compiles to what it was: the new code sits
 * behind `NUM_LIGHT_PROBE_GRIDS`.
 *
 * If three has reworded an anchor this returns false and the caller leaves the
 * grids unmounted, which is the sky-only light the game had before.
 */
export function installGlobalIllumination(view = false): boolean {
  if (installed !== null) return installed;
  try {
    // All three first: if any anchor is gone, none of them is replaced.
    const chunks = giChunks();
    const { ShaderChunk } = THREE;
    ShaderChunk.lightprobes_pars_fragment = chunks.lightprobes_pars_fragment;
    ShaderChunk.lights_fragment_begin = chunks.lights_fragment_begin;
    ShaderChunk.lights_fragment_maps = chunks.lights_fragment_maps;
    if (view) {
      ShaderChunk.opaque_fragment = `#if NUM_LIGHT_PROBE_GRIDS > 0 && defined( RE_IndirectDiffuse )
	outgoingLight = giReceived * 0.31830989;
#endif
${ShaderChunk.opaque_fragment}`;
    }
    installed = true;
  } catch (error) {
    if (import.meta.env.DEV) console.warn("[gi]", error);
    installed = false;
  }
  return installed;
}
