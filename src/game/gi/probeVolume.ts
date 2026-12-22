import * as THREE from "three";
import { mulberry32 } from "@/lib/noise";
import {
  TILE,
  TileVoxelizer,
  TileWindow,
  WINDOW_TILES,
  rectIsEmpty,
  type GridSpec,
  type VoxelSource,
} from "./voxelScene";
import { FOLD_FRAGMENT, PASS_VERTEX, RAYS, SLABS, TRACE_FRAGMENT } from "./giShaders";

/**
 * Dynamic diffuse global illumination, from the voxels up.
 *
 * Around the camera sit two grids of light probes: a fine one a room's width
 * apart from the next building, and a coarse one that reaches across the
 * apron. Every update fires `RAYS` rays from each probe of one grid through
 * the voxel scene (`voxelScene.ts`), lights what they hit with the sun and
 * with the probes' own previous answer, and folds the result into two bands of
 * spherical harmonics. Reading last update's probes at every hit is what makes
 * the light bounce without limit: each update carries it one surface further.
 *
 * Every lit material then reads the grids through the uniforms three already
 * binds for its own probe grids (`LightProbeGridWebGL`), so nothing has to be
 * registered: see `giShaders.ts`.
 *
 * The cost follows change. The world and the sun stand still, so once a grid
 * has averaged `SETTLED` updates its probes hold the answer to within what can
 * be seen, and it stops tracing until the player walks a cell or the sun moves.
 */

/** Updates after which a grid that nothing has disturbed goes to sleep. */
const SETTLED = 160;
/** Updates run at once when there is no light yet, so the first frame has it. */
const PRIME = 6;
/** The longest history, in updates: old light is forgotten over this many. */
const MEMORY = 96;
/**
 * After the light itself changes, this many updates remember only the last few.
 * Night is a hundredth of day: averaged in at the usual pace, what is left of
 * the day outshines the moon for seconds.
 */
const RELIGHT = 24;
const RELIGHT_MEMORY = 4;

const NEAR_VOXELS: GridSpec = { size: 0.5, height: 64, floor: -8 };
const FAR_VOXELS: GridSpec = { size: 2.5, height: 32, floor: -8 };

export interface GroundSample {
  height: number;
  r: number;
  g: number;
  b: number;
}

export type GroundFn = (x: number, z: number, out: GroundSample) => void;

export interface GiLight {
  /** Toward the sun or moon. */
  keyDirection: THREE.Vector3;
  keyColor: THREE.Color;
  keyIntensity: number;
  /** Hemisphere light, colour times intensity. */
  skyFill: THREE.Color;
  groundFill: THREE.Color;
  /** The pre-filtered sky, `scene.environment`, and its intensity. */
  sky: THREE.Texture | null;
  skyIntensity: number;
}

/* ------------------------------------------------------------------ */
/* Voxel clipmap                                                       */
/* ------------------------------------------------------------------ */

const _tileAt = new THREE.Vector3();

class VoxelClipmap {
  readonly texture: THREE.Data3DTexture;
  readonly spec: GridSpec;
  /** World-space trusted rectangle for the shader. */
  readonly rect = new THREE.Vector4(0, 0, 0, 0);
  private readonly window = new TileWindow();
  private readonly voxelizer: TileVoxelizer;
  private readonly upload: THREE.Data3DTexture;
  private job: Generator<void, void, void> | null = null;
  private jobTile: readonly [number, number] | null = null;

  constructor(spec: GridSpec) {
    this.spec = spec;
    this.voxelizer = new TileVoxelizer(spec);
    const side = TILE * WINDOW_TILES;
    this.texture = new THREE.Data3DTexture(null, side, spec.height, side);
    this.texture.name = "gi-voxels";
    this.texture.format = THREE.RGBAFormat;
    this.texture.type = THREE.UnsignedByteType;
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    // Allocate it, upload nothing: WebGL hands it over zeroed, which is empty.
    this.texture.source.dataReady = false;
    this.texture.needsUpdate = true;
    this.upload = new THREE.Data3DTexture(this.voxelizer.data, TILE, spec.height, TILE);
  }

  /**
   * Follows the camera and spends up to `budgetMs` building tiles. True when
   * a tile went in, which is new geometry for the light to react to.
   */
  update(
    renderer: THREE.WebGLRenderer,
    sources: readonly VoxelSource[],
    x: number,
    z: number,
    budgetMs: number,
    onTile?: (tileX: number, tileZ: number) => void,
  ): boolean {
    const span = TILE * this.spec.size;
    // `lost` and `complete` are asked before the first update of a frame, so
    // a teleport is noticed one frame late and rushed from the next.
    if (this.window.focus(Math.floor(x / span), Math.floor(z / span))) {
      this.job = null;
      this.syncRect();
    }
    let changed = false;
    const start = performance.now();
    for (;;) {
      if (!this.job) {
        const tile = this.window.next();
        if (!tile) break;
        this.jobTile = tile;
        this.job = this.voxelizer.run(sources, tile[0], tile[1]);
      }
      const step = this.job.next();
      if (step.done && this.jobTile) {
        const [tx, tz] = this.jobTile;
        const slot = (tile: number): number =>
          (((tile % WINDOW_TILES) + WINDOW_TILES) % WINDOW_TILES) * TILE;
        renderer.copyTextureToTexture(
          this.upload,
          this.texture,
          null,
          _tileAt.set(slot(tx), 0, slot(tz)),
        );
        onTile?.(tx, tz);
        this.window.done();
        this.syncRect();
        this.job = null;
        changed = true;
      }
      if (performance.now() - start > budgetMs) break;
    }
    return changed;
  }

  get complete(): boolean {
    return this.window.complete;
  }

  /** Nothing around the camera is in the texture yet. */
  get lost(): boolean {
    return rectIsEmpty(this.window.valid);
  }

  private syncRect(): void {
    const span = TILE * this.spec.size;
    const { minX, minZ, maxX, maxZ } = this.window.valid;
    this.rect.set(minX * span, minZ * span, maxX * span, maxZ * span);
  }

  dispose(): void {
    this.texture.dispose();
    this.upload.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Probe grid                                                          */
/* ------------------------------------------------------------------ */

function atlasTarget(res: THREE.Vector3, name: string): THREE.WebGL3DRenderTarget {
  const target = new THREE.WebGL3DRenderTarget(res.x, res.z, res.y * SLABS, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });
  target.texture.name = name;
  target.texture.generateMipmaps = false;
  return target;
}

/**
 * A probe grid, in the shape three's renderer looks for. `isLightProbeGrid`
 * makes it collect the object with the lights; `texture`, `boundingBox` and
 * `resolution` are what it then hands to every lit material.
 */
export class ProbeGrid extends THREE.Light {
  readonly isLightProbeGrid = true;
  readonly boundingBox = new THREE.Box3();
  readonly resolution: THREE.Vector3;
  readonly spacing: THREE.Vector3;
  /** three sorts grids by this; the shader relies on far first, near second. */
  readonly priority: number;
  texture: THREE.Data3DTexture;
  /** Whole cells between the world origin and the grid's corner. */
  readonly corner = new THREE.Vector3(NaN, NaN, NaN);
  readonly shift = new THREE.Vector3();
  readonly rays: THREE.WebGLRenderTarget;
  settled = 0;
  /** Updates left to forget the old light in. */
  relight = 0;
  private read: THREE.WebGL3DRenderTarget;
  private write: THREE.WebGL3DRenderTarget;

  constructor(
    name: string,
    resolution: THREE.Vector3,
    spacing: THREE.Vector3,
    priority: number,
  ) {
    super(0xffffff, 1);
    this.name = name;
    this.resolution = resolution;
    this.spacing = spacing;
    this.priority = priority;
    this.read = atlasTarget(resolution, `${name}-a`);
    this.write = atlasTarget(resolution, `${name}-b`);
    this.texture = this.read.texture;
    this.rays = new THREE.WebGLRenderTarget(
      resolution.x * resolution.z,
      resolution.y * RAYS,
      {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: false,
      },
    );
  }

  /** Centres the grid on a point, in whole cells. True when it moved. */
  follow(point: THREE.Vector3, groundY: number): boolean {
    const { x: sx, y: sy, z: sz } = this.spacing;
    const { x: nx, z: nz } = this.resolution;
    const cx = Math.round(point.x / sx - nx / 2);
    const cz = Math.round(point.z / sz - nz / 2);
    // The bottom layer sits half a cell over the ground underfoot. A player on
    // a roof lifts the grid once they are well above the ground, no sooner.
    const lift = Math.max(0, point.y - groundY - 8);
    const cy = Math.round((groundY + lift) / sy);
    const { corner } = this;
    // Follow with a cell of slack, or standing on a boundary would scroll the
    // grid back and forth.
    const far = !(
      Math.abs(cx - corner.x) <= 1 &&
      Math.abs(cz - corner.z) <= 1 &&
      Math.abs(cy - corner.y) < 1
    );
    if (!far) return false;
    // A scroll that has not been traced yet adds to this one.
    if (Number.isFinite(corner.x)) {
      this.shift.x += cx - corner.x;
      this.shift.y += cy - corner.y;
      this.shift.z += cz - corner.z;
    } else this.shift.set(1e4, 1e4, 1e4);
    corner.set(cx, cy, cz);
    return true;
  }

  /** The bounds the atlas in `texture` was traced for. */
  commitBounds(): void {
    this.boundingBox.min.copy(this.corner).multiply(this.spacing);
    this.boundingBox.max
      .copy(this.resolution)
      .multiply(this.spacing)
      .add(this.boundingBox.min);
    this.shift.set(0, 0, 0);
  }

  get target(): THREE.WebGL3DRenderTarget {
    return this.write;
  }

  swap(): void {
    [this.read, this.write] = [this.write, this.read];
    this.texture = this.read.texture;
  }

  override dispose(): void {
    super.dispose();
    this.read.dispose();
    this.write.dispose();
    this.rays.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* The system                                                          */
/* ------------------------------------------------------------------ */

const _spin = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _sun = new THREE.Vector3();

export class GlobalIllumination {
  /** Far first: `giShaders.ts` indexes them by this order. */
  readonly far = new ProbeGrid(
    "gi-far",
    new THREE.Vector3(28, 6, 28),
    new THREE.Vector3(11, 5, 11),
    0,
  );
  readonly near = new ProbeGrid(
    "gi-near",
    new THREE.Vector3(24, 8, 24),
    new THREE.Vector3(2.5, 2, 2.5),
    1,
  );
  private readonly voxNear = new VoxelClipmap(NEAR_VOXELS);
  private readonly voxFar = new VoxelClipmap(FAR_VOXELS);
  private readonly ground: THREE.DataTexture;
  private readonly groundTile: THREE.DataTexture;
  private readonly groundFn: GroundFn;
  private sources: readonly VoxelSource[] = [];

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly trace: THREE.ShaderMaterial;
  private readonly fold: THREE.ShaderMaterial;
  private readonly random = mulberry32(0x61a17);
  private turn = 0;
  private lightKey = "";
  private primed = false;
  private programs: "none" | "linking" | "ready" = "none";
  private disposed = false;
  /** Updates traced since the start, for tools and tests. */
  updates = 0;

  constructor(groundFn: GroundFn) {
    this.groundFn = groundFn;
    const side = TILE * WINDOW_TILES;
    const groundTexture = (size: number, data: Uint16Array | null): THREE.DataTexture => {
      const texture = new THREE.DataTexture(
        data,
        size,
        size,
        THREE.RGBAFormat,
        THREE.HalfFloatType,
      );
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.minFilter = texture.magFilter = THREE.LinearFilter;
      return texture;
    };
    this.ground = groundTexture(side, new Uint16Array(side * side * 4));
    this.ground.name = "gi-ground";
    this.ground.needsUpdate = true;
    this.groundTile = groundTexture(TILE, new Uint16Array(TILE * TILE * 4));

    const pass = (
      fragmentShader: string,
      uniforms: Record<string, THREE.IUniform>,
    ): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader: PASS_VERTEX,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      });
    const spin = { value: new THREE.Matrix3() };
    const spec = (s: GridSpec): THREE.IUniform => ({
      value: new THREE.Vector3(s.size, s.floor, s.height),
    });
    this.trace = pass(TRACE_FRAGMENT, {
      giSpin: spin,
      voxNear: { value: this.voxNear.texture },
      voxFar: { value: this.voxFar.texture },
      voxNearSpec: spec(NEAR_VOXELS),
      voxFarSpec: spec(FAR_VOXELS),
      voxNearRect: { value: this.voxNear.rect },
      voxFarRect: { value: this.voxFar.rect },
      giGround: { value: this.ground },
      probesNear: { value: null },
      probesFar: { value: null },
      probesNearMin: { value: this.near.boundingBox.min },
      probesNearMax: { value: this.near.boundingBox.max },
      probesNearRes: { value: this.near.resolution },
      probesFarMin: { value: this.far.boundingBox.min },
      probesFarMax: { value: this.far.boundingBox.max },
      probesFarRes: { value: this.far.resolution },
      gridMin: { value: new THREE.Vector3() },
      gridSpacing: { value: new THREE.Vector3() },
      gridRes: { value: new THREE.Vector3() },
      skyMap: { value: null },
      skyLod: { value: 2.5 },
      skyGain: { value: 1 },
      hemiSky: { value: new THREE.Color() },
      hemiGround: { value: new THREE.Color() },
      sunDir: { value: new THREE.Vector3(0, 1, 0) },
      sunIrradiance: { value: new THREE.Color() },
    });
    this.fold = pass(FOLD_FRAGMENT, {
      giSpin: spin,
      rays: { value: null },
      previous: { value: null },
      gridRes: { value: new THREE.Vector3() },
      gridShift: { value: new THREE.Vector3() },
      layer: { value: 0 },
      slab: { value: 0 },
      memory: { value: MEMORY },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.trace);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    for (const grid of [this.near, this.far]) {
      // An empty box until the first trace; the lookup's weight is zero there.
      grid.boundingBox.min.set(0, -1000, 0);
      grid.boundingBox.max.set(1, -999, 1);
    }
  }

  /** The static world. Call again if it changes; every tile is rebuilt. */
  setSources(sources: readonly VoxelSource[]): void {
    this.sources = sources;
  }

  /** True while there is still something to trace. */
  get awake(): boolean {
    return this.near.settled < SETTLED || this.far.settled < SETTLED;
  }

  /**
   * Once a frame, before the scene is drawn. Builds voxels within a time
   * budget and traces one grid, or none when both have settled.
   */
  update(
    renderer: THREE.WebGLRenderer,
    eye: THREE.Vector3,
    light: GiLight,
    frameMs: number,
  ): void {
    if (!light.sky || !this.link(renderer)) return;

    // Keeping up with a walking player must not cost them a frame. Standing
    // somewhere new, on load or after a respawn, is worth a slower one: until
    // the voxels are in, the light around the player is the open sky's. Both
    // budgets follow the frame time, so a slow machine is not left behind.
    const stroll = Math.max(1.5, Math.min(40, frameMs * 0.06));
    const rush = Math.max(12, Math.min(600, frameMs * 0.35));
    const farChanged = this.voxFar.update(
      renderer,
      this.sources,
      eye.x,
      eye.z,
      this.voxFar.lost ? rush : stroll,
      (tx, tz) => this.uploadGround(renderer, tx, tz),
    );
    const nearChanged =
      this.voxFar.complete &&
      this.voxNear.update(
        renderer,
        this.sources,
        eye.x,
        eye.z,
        this.voxNear.lost ? rush : stroll,
      );
    if (farChanged) this.far.settled = Math.min(this.far.settled, SETTLED / 2);
    if (farChanged || nearChanged) {
      this.near.settled = Math.min(this.near.settled, SETTLED / 2);
    }
    if (!this.voxFar.complete || (!this.primed && !this.voxNear.complete)) return;

    this.setLight(light);
    const groundY = this.groundAt(eye.x, eye.z);
    for (const grid of [this.near, this.far]) {
      if (grid.follow(eye, groundY)) grid.settled = Math.min(grid.settled, SETTLED / 2);
    }
    if (!this.awake) return;

    const target = renderer.getRenderTarget();
    const slice = renderer.getActiveCubeFace();
    const autoClear = renderer.autoClear;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.autoClear = false;
    renderer.shadowMap.autoUpdate = false;
    if (!this.primed) {
      for (let i = 0; i < PRIME; i += 1) {
        this.updateGrid(renderer, this.far);
        this.updateGrid(renderer, this.near);
      }
      this.primed = true;
    } else {
      // Take turns, but never wait for a grid that is asleep.
      this.turn += 1;
      const first = this.turn % 2 === 0 ? this.near : this.far;
      const other = first === this.near ? this.far : this.near;
      this.updateGrid(renderer, first.settled < SETTLED ? first : other);
    }
    renderer.autoClear = autoClear;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(target, slice);
  }

  /** Links both programs without blocking; false until they are ready. */
  private link(renderer: THREE.WebGLRenderer): boolean {
    if (this.programs === "ready") return true;
    if (this.programs === "linking") return false;
    this.programs = "linking";
    const target = renderer.getRenderTarget();
    const jobs = [this.trace, this.fold].map((material) => {
      this.quad.material = material;
      // The target's colour space is part of a program's key.
      renderer.setRenderTarget(this.near.rays);
      return renderer.compileAsync(this.scene, this.camera);
    });
    renderer.setRenderTarget(target);
    void Promise.all(jobs).then(() => {
      if (!this.disposed) this.programs = "ready";
    });
    return false;
  }

  private setLight(light: GiLight): void {
    const u = this.trace.uniforms;
    _sun.copy(light.keyDirection).normalize();
    const key = [
      ..._sun.toArray().map((v) => v.toFixed(3)),
      light.keyIntensity.toFixed(2),
      light.keyColor.getHexString(),
      light.skyIntensity.toFixed(3),
      light.sky?.uuid,
    ].join("|");
    if (key === this.lightKey) return;
    this.lightKey = key;
    // New light: the old average is a different place's. Forget most of it.
    for (const grid of [this.near, this.far]) {
      grid.settled = 0;
      // The first light has nothing to forget.
      grid.relight = this.primed ? RELIGHT : 0;
    }
    (u.sunDir!.value as THREE.Vector3).copy(_sun);
    (u.sunIrradiance!.value as THREE.Color)
      .copy(light.keyColor)
      .multiplyScalar(light.keyIntensity);
    (u.hemiSky!.value as THREE.Color).copy(light.skyFill);
    (u.hemiGround!.value as THREE.Color).copy(light.groundFill);
    u.skyMap!.value = light.sky;
    u.skyGain!.value = light.skyIntensity;
  }

  private groundAt(x: number, z: number): number {
    this.groundFn(x, z, _ground);
    return _ground.height;
  }

  private uploadGround(
    renderer: THREE.WebGLRenderer,
    tileX: number,
    tileZ: number,
  ): void {
    const data = this.groundTile.image.data as Uint16Array;
    const half = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < TILE; j += 1) {
      for (let i = 0; i < TILE; i += 1) {
        this.groundFn(
          (tileX * TILE + i + 0.5) * FAR_VOXELS.size,
          (tileZ * TILE + j + 0.5) * FAR_VOXELS.size,
          _ground,
        );
        const at = (j * TILE + i) * 4;
        data[at] = half(_ground.r);
        data[at + 1] = half(_ground.g);
        data[at + 2] = half(_ground.b);
        data[at + 3] = half(_ground.height);
      }
    }
    const slot = (tile: number): number =>
      (((tile % WINDOW_TILES) + WINDOW_TILES) % WINDOW_TILES) * TILE;
    renderer.copyTextureToTexture(
      this.groundTile,
      this.ground,
      null,
      _groundTo.set(slot(tileX), slot(tileZ)),
    );
  }

  /** One update of one grid: fire the rays, fold them in, swap. */
  private updateGrid(renderer: THREE.WebGLRenderer, grid: ProbeGrid): void {
    // Shoemake's uniform random rotation, from the seeded generator.
    const u1 = this.random();
    const u2 = this.random() * Math.PI * 2;
    const u3 = this.random() * Math.PI * 2;
    const s1 = Math.sqrt(1 - u1);
    const s2 = Math.sqrt(u1);
    _quat.set(s1 * Math.sin(u2), s1 * Math.cos(u2), s2 * Math.sin(u3), s2 * Math.cos(u3));
    const t = this.trace.uniforms;
    (t.giSpin!.value as THREE.Matrix3).setFromMatrix4(
      _spin.makeRotationFromQuaternion(_quat),
    );
    t.probesNear!.value = this.near.texture;
    t.probesFar!.value = this.far.texture;
    (t.gridMin!.value as THREE.Vector3).copy(grid.corner).multiply(grid.spacing);
    (t.gridSpacing!.value as THREE.Vector3).copy(grid.spacing);
    (t.gridRes!.value as THREE.Vector3).copy(grid.resolution);
    this.quad.material = this.trace;
    renderer.setRenderTarget(grid.rays);
    renderer.render(this.scene, this.camera);

    const f = this.fold.uniforms;
    f.rays!.value = grid.rays.texture;
    f.previous!.value = grid.texture;
    (f.gridRes!.value as THREE.Vector3).copy(grid.resolution);
    (f.gridShift!.value as THREE.Vector3).copy(grid.shift);
    f.memory!.value =
      grid.relight > 0 ? RELIGHT_MEMORY : grid.settled < SETTLED / 4 ? 16 : MEMORY;
    if (grid.relight > 0) grid.relight -= 1;
    this.quad.material = this.fold;
    for (let slab = 0; slab < SLABS; slab += 1) {
      for (let layer = 0; layer < grid.resolution.y; layer += 1) {
        f.slab!.value = slab;
        f.layer!.value = layer;
        this.fold.uniformsNeedUpdate = true;
        renderer.setRenderTarget(grid.target, layer + slab * grid.resolution.y);
        renderer.render(this.scene, this.camera);
      }
    }
    grid.swap();
    grid.commitBounds();
    grid.settled += 1;
    this.updates += 1;
  }

  dispose(): void {
    this.disposed = true;
    this.near.dispose();
    this.far.dispose();
    this.voxNear.dispose();
    this.voxFar.dispose();
    this.ground.dispose();
    this.groundTile.dispose();
    this.trace.dispose();
    this.fold.dispose();
    this.quad.geometry.dispose();
  }
}

const _ground: GroundSample = { height: 0, r: 0, g: 0, b: 0 };
const _groundTo = new THREE.Vector2();
