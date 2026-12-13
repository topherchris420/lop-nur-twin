import * as THREE from "three";
import { mulberry32, SITE_SEED } from "@/lib/noise";

// A repeating 4.8 × 4.8 km air mass with a 540 m vertical extent. Density
// and sun visibility share one filtered fetch. Only wind phase changes per
// frame, so a stationary viewer gets stable silhouettes without temporal noise.
const SIDE = 128;
const LEVELS = 24;
const SLICE = SIDE * SIDE;
const WIDTH = 4.8;
const DEPTH = 0.54;
const blend = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => x * x * (3 - 2 * x);

function lattice(random: () => number, cells: number) {
  const n = Math.ceil((cells * DEPTH) / WIDTH) + 1;
  const values = Float32Array.from({ length: cells * cells * n }, random);
  return (x: number, z: number, h: number) => {
    const u = x * cells,
      v = z * cells,
      w = (h * cells * DEPTH) / WIDTH;
    const a = Math.floor(u),
      b = Math.floor(v),
      level = Math.floor(w);
    const ax = (a + 1) % cells,
      bz = (b + 1) % cells;
    const fx = smooth(u - a),
      fz = smooth(v - b);
    function slice(l: number) {
      const row = l * cells * cells + b * cells,
        next = l * cells * cells + bz * cells;
      return blend(
        blend(values[row + a]!, values[row + ax]!, fx),
        blend(values[next + a]!, values[next + ax]!, fx),
        fz,
      );
    }
    return blend(slice(level), slice(level + 1), smooth(w - level));
  };
}

export function bakeCloudVolume(azimuth: number, elevation: number) {
  const random = mulberry32(SITE_SEED + 591);
  const weather = lattice(random, 4),
    body = lattice(random, 9),
    lobes = lattice(random, 18);
  const erosion = lattice(random, 38),
    fringe = lattice(random, 78);
  const data = new Uint8Array(SLICE * LEVELS * 2);
  // Integrate downward from open sky. Reproject the previous slice one
  // step toward the key so overhangs shade lower layers, including at seams.
  const reach = ((DEPTH / (LEVELS - 1)) * SIDE) / WIDTH / Math.tan(elevation);
  const dx = Math.sin(azimuth) * reach,
    dz = -Math.cos(azimuth) * reach;
  const ix = Math.floor(dx),
    iz = Math.floor(dz);
  const fx = dx - ix,
    fz = dz - iz;
  let previous = new Float32Array(SLICE),
    current = new Float32Array(SLICE);
  const sample = (x: number, z: number) =>
    previous[(z & (SIDE - 1)) * SIDE + (x & (SIDE - 1))]!;
  for (let k = LEVELS - 1; k >= 0; k--) {
    const h = k / (LEVELS - 1);
    for (let z = 0; z < SIDE; z++)
      for (let x = 0; x < SIDE; x++) {
        const u = x / SIDE,
          v = z / SIDE;
        const form =
          0.28 * weather(u, v, h) +
          0.4 * body(u, v, h) +
          0.2 * lobes(u, v, h) +
          0.085 * erosion(u, v, h) +
          0.035 * fringe(u, v, h);
        const base = THREE.MathUtils.smoothstep(h, 0, 0.1);
        const cap = 0.18 * h * h + 0.22 * h ** 6;
        const density = base * THREE.MathUtils.smoothstep(form - cap, 0.529, 0.635);
        const a = x + ix,
          b = z + iz;
        const optical = blend(
          blend(sample(a, b), sample(a + 1, b), fx),
          blend(sample(a, b + 1), sample(a + 1, b + 1), fx),
          fz,
        );
        const i = z * SIDE + x;
        current[i] = optical + density * 0.44;
        const offset = 2 * (k * SLICE + i);
        data[offset] = Math.round(density * 255);
        data[offset + 1] = Math.round(Math.exp(-optical) * 255);
      }
    [previous, current] = [current, previous];
  }
  return data;
}

// Keep one immutable CPU volume across menu tier changes. Each material
// owns its GPU upload and releases it on unmount.
let field: ReturnType<typeof bakeCloudVolume> | undefined;
let fieldKey = "";
export function createCloudVolume(azimuthDeg: number, elevationDeg: number) {
  const key = azimuthDeg + "," + elevationDeg;
  if (!field || key !== fieldKey) {
    field = bakeCloudVolume(
      THREE.MathUtils.degToRad(azimuthDeg),
      THREE.MathUtils.degToRad(elevationDeg),
    );
    fieldKey = key;
  }
  const map = new THREE.Data3DTexture(field, SIDE, SIDE, LEVELS);
  map.format = THREE.RGFormat;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export const VOLUME_GLSL = /* glsl */ `
#if defined(CLOUD_STEPS)
uniform highp sampler3D cloudDeck;
vec4 cumulusVolume(vec3 ray, vec3 sky) {
  if(ray.y<0.009) return vec4(0.);
  float lift=ray.y+0.115;
  vec2 origin=ray.xz/lift+vec2(0.011,0.003)*skyTime;
  vec2 stepXZ=ray.xz*(${DEPTH}/(lift+.105));
  float sun=clamp(dot(ray,skySunDir),-1.,1.);
  float highlight=pow(max(0.,sun),12.);
  float silver=pow(max(0.,sun),64.);
  float moon=pow(max(0.,dot(ray,skyMoonDir)),14.);
  vec3 bottom=vec3(0.165,0.224,0.35);
  vec3 top=vec3(0.62,0.78,1.02);
  vec3 light=skySunColor*(2.15+1.9*highlight+3.6*silver);
  float alpha=0.;
  vec3 sum=vec3(0.);
  float opacity=7.8/(float(CLOUD_STEPS)*max(0.38,lift));
  // Warp the boundary at a shorter wavelength than the baked cells.
  vec2 coord=origin*18.;
  float curl=skyFbm5(coord*.51)*.15;
  float detail=skyFbm3(coord*2.37+curl*19.);
  // A small decorrelated offset smooths the sampling at grazing angles.
  // A regular Bayer or interleaved grid can alias against bright edges.
  float phase=.5+.155*skyGrad(gl_FragCoord.xy).x;
  for(int i=0;i<CLOUD_STEPS;i++){
    float h=(float(i)+phase)/float(CLOUD_STEPS);
    vec2 uv=(origin+h*stepXZ+vec2(curl+.03*detail,curl*.83-.022*detail))/${WIDTH};
    vec2 cloud=texture(cloudDeck,vec3(uv,h)).rg;
    float d=smoothstep(clamp(.074+.21*detail,.01,.29),.86,cloud.r);
    float a=(1.-exp(-d*opacity))*(1.-alpha);
    vec3 day=mix(bottom,top,h)+light*cloud.g*(1.-0.38*d+.16*detail);
    vec3 night=vec3(.012,.018,.028)*(0.6+cloud.g*(1.1+moon*3.3));
    sum+=a*mix(night,day,skyDay);
    alpha+=a;
    if(alpha>0.993) break;
  }
  float horizon=smoothstep(.009,.135,ray.y);
  float haze=exp(-.105/lift);
  return vec4(mix(sky*alpha,sum,haze),alpha)*horizon;
}
#endif
`;
