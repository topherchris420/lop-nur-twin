import * as THREE from "three";

/**
 * The scene as the light tracer sees it: solid voxels with a colour.
 *
 * Global illumination needs to ask "what does a ray leaving this point hit,
 * and what colour is it?" some hundreds of thousands of times a frame. A
 * fragment shader cannot walk the scene graph, so the static world is turned
 * into voxels here and uploaded as a 3D texture (`probeVolume.ts`).
 *
 * The source is the rendered scene graph, as it is for collision: a wall is a
 * light blocker because it was drawn, not because someone listed it. Two grids
 * cover the space around the camera, a fine one for the walls and crates near
 * the player and a coarse one for the hangars behind them.
 *
 * A grid is built from tiles, columns of `TILE` x `TILE` voxels at full
 * height, addressed by whole-number tile coordinates. The texture is toroidal:
 * a tile always lives at its coordinate modulo the window, so walking sixteen
 * metres uploads one new row of tiles and moves nothing else.
 *
 * Each voxel is four bytes. RGB is the square root of the linear albedo, which
 * keeps eight bits enough for dark paint. Alpha says how far the tracer may
 * jump: see `ALPHA`.
 */

/** Voxels along a tile's horizontal edges. A multiple of the largest skip. */
export const TILE = 32;
/** Tiles along each horizontal edge of a window. */
export const WINDOW_TILES = 5;
/** Skip sizes, in voxels: a small and a large empty block. */
export const BLOCK = 4;
export const SUPER = 16;

/** What a voxel's alpha tells the tracer. The shader compares at midpoints. */
export const ALPHA = {
  /** Nothing in the 16-voxel block around this one. */
  superEmpty: 0,
  /** Nothing in the 4-voxel block. */
  blockEmpty: 85,
  /** This voxel is empty; a neighbour in its block is not. */
  empty: 170,
  solid: 255,
} as const;

export interface GridSpec {
  /** Voxel edge, metres. */
  size: number;
  /** Voxels of height. A multiple of `SUPER`. */
  height: number;
  /** World height of the bottom of the grid, metres. */
  floor: number;
}

/**
 * One thing that can block light: a mesh, or one instance of an instanced
 * mesh, with its world bounds and one average colour.
 */
export interface VoxelSource {
  positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  colors: THREE.BufferAttribute | THREE.InterleavedBufferAttribute | null;
  index: THREE.BufferAttribute | null;
  matrix: THREE.Matrix4;
  /** Linear albedo, the material's colour times its map's average. */
  albedo: THREE.Color;
  bounds: THREE.Box3;
  /** The middle of the three extents: how wide a thing is, whatever its length. */
  breadth: number;
}

/** The linear average of a texture, or null when it cannot be read. */
export type AverageColor = (texture: THREE.Texture) => THREE.Color | null;

/* ------------------------------------------------------------------ */
/* Collecting                                                          */
/* ------------------------------------------------------------------ */

const _size = new THREE.Vector3();
const _instance = new THREE.Matrix4();
const _tint = new THREE.Color();

function surfaceMaterial(mesh: THREE.Mesh): THREE.Material | null {
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!material || !material.visible) return null;
  // A decal, a dust sheet or a chain-link fence lets most light through, and
  // as a solid half-metre voxel it would block all of it.
  if (material.transparent || material.alphaTest > 0) return null;
  return material;
}

/**
 * Walks `roots` and lists every opaque surface in them. `userData.noGi` opts a
 * subtree out, and so does being hidden, with one exception: a prop batch that
 * `splitPropDetail` hides and draws through two copies carries its light build
 * in `userData.giGeometry`, and is read from here whatever the copies show.
 */
export function collectVoxelSources(
  roots: readonly THREE.Object3D[],
  averageColor: AverageColor,
): VoxelSource[] {
  const sources: VoxelSource[] = [];

  const add = (
    mesh: THREE.Mesh,
    matrix: THREE.Matrix4,
    albedo: THREE.Color,
    useVertexColors: boolean,
  ): void => {
    const geometry =
      (mesh.userData["giGeometry"] as THREE.BufferGeometry | undefined) ?? mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox || geometry.boundingBox.isEmpty()) return;
    const bounds = geometry.boundingBox.clone().applyMatrix4(matrix);
    bounds.getSize(_size);
    const { x, y, z } = _size;
    sources.push({
      positions: geometry.attributes.position as THREE.BufferAttribute,
      colors: useVertexColors
        ? ((geometry.attributes.color as THREE.BufferAttribute | undefined) ?? null)
        : null,
      index: geometry.index,
      matrix,
      albedo,
      bounds,
      breadth: x + y + z - Math.max(x, y, z) - Math.min(x, y, z),
    });
  };

  const walk = (object: THREE.Object3D): void => {
    if (object.userData["noGi"] === true) return;
    if (!object.visible && !object.userData["giGeometry"]) return;
    if (object instanceof THREE.Mesh) {
      const mesh = object as THREE.Mesh;
      const material = surfaceMaterial(mesh);
      if (material && mesh.geometry?.attributes.position) {
        const lit = material as THREE.MeshStandardMaterial;
        const base = new THREE.Color(1, 1, 1);
        if (lit.color?.isColor) base.copy(lit.color);
        const mapped = lit.map ? averageColor(lit.map) : null;
        if (mapped) base.multiply(mapped);
        if (mesh instanceof THREE.InstancedMesh) {
          for (let i = 0; i < mesh.count; i += 1) {
            mesh.getMatrixAt(i, _instance);
            const matrix = new THREE.Matrix4().multiplyMatrices(
              mesh.matrixWorld,
              _instance,
            );
            const albedo = base.clone();
            if (mesh.instanceColor) {
              mesh.getColorAt(i, _tint);
              albedo.multiply(_tint);
            }
            add(mesh, matrix, albedo, material.vertexColors);
          }
        } else {
          add(mesh, mesh.matrixWorld.clone(), base, material.vertexColors);
        }
      }
    }
    for (const child of object.children) walk(child);
  };

  for (const root of roots) {
    root.updateWorldMatrix(true, true);
    walk(root);
  }
  return sources;
}

/* ------------------------------------------------------------------ */
/* Tiles                                                               */
/* ------------------------------------------------------------------ */

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

/** Work between checks of the clock: triangles, or a big triangle's cells. */
const YIELD_EVERY = 512;

/**
 * Rasterises sources into one tile at a time.
 *
 * `run` is a generator so the work can be spread over frames: it yields every
 * few hundred triangles and the caller decides whether there is time left.
 */
export class TileVoxelizer {
  readonly data: Uint8Array;
  private readonly sum: Float32Array;
  private readonly hits: Uint16Array;
  private readonly spec: GridSpec;

  constructor(spec: GridSpec) {
    if (spec.height % SUPER !== 0) {
      throw new Error(`grid height ${spec.height} is not a multiple of ${SUPER}`);
    }
    this.spec = spec;
    const cells = TILE * TILE * spec.height;
    this.data = new Uint8Array(cells * 4);
    this.sum = new Float32Array(cells * 3);
    this.hits = new Uint16Array(cells);
  }

  /** Index of a voxel in the tile's arrays; x fastest, then height, then z. */
  index(x: number, y: number, z: number): number {
    return x + TILE * (y + this.spec.height * z);
  }

  *run(
    sources: readonly VoxelSource[],
    tileX: number,
    tileZ: number,
  ): Generator<void, void, void> {
    const { size, height, floor } = this.spec;
    this.sum.fill(0);
    this.hits.fill(0);

    const originX = tileX * TILE * size;
    const originZ = tileZ * TILE * size;
    const extent = TILE * size;
    let work = 0;

    for (const source of sources) {
      const { min, max } = source.bounds;
      // Anything much thinner than a voxel would block far more light than it
      // does: a mast, a cable, a handrail.
      if (source.breadth < size * 0.6) continue;
      if (min.x > originX + extent || max.x < originX) continue;
      if (min.z > originZ + extent || max.z < originZ) continue;
      if (max.y < floor || min.y > floor + height * size) continue;

      const { positions, colors, index, matrix, albedo } = source;
      const count = index ? index.count : positions.count;
      for (let i = 0; i + 2 < count; i += 3) {
        const ia = index ? index.getX(i) : i;
        const ib = index ? index.getX(i + 1) : i + 1;
        const ic = index ? index.getX(i + 2) : i + 2;
        _a.fromBufferAttribute(positions, ia).applyMatrix4(matrix);
        _b.fromBufferAttribute(positions, ib).applyMatrix4(matrix);
        _c.fromBufferAttribute(positions, ic).applyMatrix4(matrix);
        let r = albedo.r;
        let g = albedo.g;
        let b = albedo.b;
        if (colors) {
          r *= (colors.getX(ia) + colors.getX(ib) + colors.getX(ic)) / 3;
          g *= (colors.getY(ia) + colors.getY(ib) + colors.getY(ic)) / 3;
          b *= (colors.getZ(ia) + colors.getZ(ib) + colors.getZ(ic)) / 3;
        }
        // Into voxel units, relative to the tile.
        for (const p of [_a, _b, _c]) {
          p.x = (p.x - originX) / size;
          p.y = (p.y - floor) / size;
          p.z = (p.z - originZ) / size;
        }
        work += 1 + this.triangle(r, g, b) / 16;
        if (work > YIELD_EVERY) {
          work = 0;
          yield;
        }
      }
    }
    this.resolve();
  }

  private mark(x: number, y: number, z: number, r: number, g: number, b: number): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const iz = Math.floor(z);
    if (ix < 0 || iy < 0 || iz < 0) return;
    if (ix >= TILE || iy >= this.spec.height || iz >= TILE) return;
    const i = this.index(ix, iy, iz);
    if (this.hits[i] === 0xffff) return;
    this.hits[i] = (this.hits[i] ?? 0) + 1;
    this.sum[i * 3] = (this.sum[i * 3] ?? 0) + r;
    this.sum[i * 3 + 1] = (this.sum[i * 3 + 1] ?? 0) + g;
    this.sum[i * 3 + 2] = (this.sum[i * 3 + 2] ?? 0) + b;
  }

  /**
   * Marks the voxels a triangle passes through: its interior by projection
   * along its dominant axis, one mark per cell of the projection, and its
   * edges by stepping, which is what catches slivers no cell centre falls in.
   * Returns the number of cells visited.
   */
  private triangle(r: number, g: number, b: number): number {
    const limit = [TILE, this.spec.height, TILE] as const;
    const A = [_a.x, _a.y, _a.z] as const;
    const B = [_b.x, _b.y, _b.z] as const;
    const C = [_c.x, _c.y, _c.z] as const;
    for (const k of [0, 1, 2] as const) {
      if (Math.max(A[k], B[k], C[k]) < 0) return 0;
      if (Math.min(A[k], B[k], C[k]) > limit[k]) return 0;
    }
    this.edge(A, B, r, g, b);
    this.edge(B, C, r, g, b);
    this.edge(C, A, r, g, b);

    const e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]] as const;
    const e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]] as const;
    const n = [
      e1[1] * e2[2] - e1[2] * e2[1],
      e1[2] * e2[0] - e1[0] * e2[2],
      e1[0] * e2[1] - e1[1] * e2[0],
    ] as const;
    const ax = Math.abs(n[0]);
    const ay = Math.abs(n[1]);
    const az = Math.abs(n[2]);
    const w = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2;
    const u = w === 0 ? 1 : 0;
    const v = w === 2 ? 1 : 2;
    const area = e1[u] * e2[v] - e1[v] * e2[u];
    if (Math.abs(area) < 1e-9) return 1;

    const u0 = Math.max(0, Math.floor(Math.min(A[u], B[u], C[u])));
    const u1 = Math.min(limit[u] - 1, Math.floor(Math.max(A[u], B[u], C[u])));
    const v0 = Math.max(0, Math.floor(Math.min(A[v], B[v], C[v])));
    const v1 = Math.min(limit[v] - 1, Math.floor(Math.max(A[v], B[v], C[v])));
    const p = [0, 0, 0];
    for (let iv = v0; iv <= v1; iv += 1) {
      for (let iu = u0; iu <= u1; iu += 1) {
        const du = iu + 0.5 - A[u];
        const dv = iv + 0.5 - A[v];
        const s = (du * e2[v] - dv * e2[u]) / area;
        const t = (e1[u] * dv - e1[v] * du) / area;
        if (s < 0 || t < 0 || s + t > 1) continue;
        p[u] = iu + 0.5;
        p[v] = iv + 0.5;
        p[w] = A[w] + s * e1[w] + t * e2[w];
        this.mark(p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, r, g, b);
      }
    }
    return Math.max(1, (u1 - u0 + 1) * (v1 - v0 + 1));
  }

  private edge(
    from: readonly [number, number, number],
    to: readonly [number, number, number],
    r: number,
    g: number,
    b: number,
  ): void {
    const limit = [TILE, this.spec.height, TILE] as const;
    // Only the part of the edge inside the tile is worth stepping along.
    let t0 = 0;
    let t1 = 1;
    for (const k of [0, 1, 2] as const) {
      const d = to[k] - from[k];
      if (Math.abs(d) < 1e-9) {
        if (from[k] < 0 || from[k] > limit[k]) return;
        continue;
      }
      const near = (0 - from[k]) / d;
      const far = (limit[k] - from[k]) / d;
      t0 = Math.max(t0, Math.min(near, far));
      t1 = Math.min(t1, Math.max(near, far));
    }
    if (t0 > t1) return;
    const length = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const steps = Math.max(1, Math.ceil((t1 - t0) * length * 1.5));
    for (let i = 0; i <= steps; i += 1) {
      const t = t0 + ((t1 - t0) * i) / steps;
      this.mark(
        from[0] + (to[0] - from[0]) * t,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t,
        r,
        g,
        b,
      );
    }
  }

  /** Averages colours and writes the skip distances into alpha. */
  private resolve(): void {
    const { height } = this.spec;
    const { data, sum, hits } = this;
    const encode = (value: number): number =>
      Math.round(Math.sqrt(Math.min(1, Math.max(0, value))) * 255);

    const occupied = (
      size: number,
    ): { map: Uint8Array; at: (x: number, y: number, z: number) => number } => {
      const nx = TILE / size;
      const ny = height / size;
      const map = new Uint8Array(nx * ny * nx);
      const at = (x: number, y: number, z: number): number =>
        Math.floor(x / size) + nx * (Math.floor(y / size) + ny * Math.floor(z / size));
      return { map, at };
    };
    const blocks = occupied(BLOCK);
    const supers = occupied(SUPER);

    for (let z = 0; z < TILE; z += 1) {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < TILE; x += 1) {
          if ((hits[this.index(x, y, z)] ?? 0) === 0) continue;
          blocks.map[blocks.at(x, y, z)] = 1;
          supers.map[supers.at(x, y, z)] = 1;
        }
      }
    }
    for (let z = 0; z < TILE; z += 1) {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < TILE; x += 1) {
          const i = this.index(x, y, z);
          const n = hits[i] ?? 0;
          if (n > 0) {
            data[i * 4] = encode((sum[i * 3] ?? 0) / n);
            data[i * 4 + 1] = encode((sum[i * 3 + 1] ?? 0) / n);
            data[i * 4 + 2] = encode((sum[i * 3 + 2] ?? 0) / n);
            data[i * 4 + 3] = ALPHA.solid;
          } else {
            data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0;
            data[i * 4 + 3] = supers.map[supers.at(x, y, z)]
              ? blocks.map[blocks.at(x, y, z)]
                ? ALPHA.empty
                : ALPHA.blockEmpty
              : ALPHA.superEmpty;
          }
        }
      }
    }
  }
}

/* ------------------------------------------------------------------ */
/* The window                                                          */
/* ------------------------------------------------------------------ */

/** A rectangle of tiles, `max` exclusive. Empty when a side is not positive. */
export interface TileRect {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

const EMPTY: TileRect = { minX: 0, minZ: 0, maxX: 0, maxZ: 0 };

export function rectIsEmpty(rect: TileRect): boolean {
  return rect.maxX <= rect.minX || rect.maxZ <= rect.minZ;
}

function intersect(a: TileRect, b: TileRect): TileRect {
  const out = {
    minX: Math.max(a.minX, b.minX),
    minZ: Math.max(a.minZ, b.minZ),
    maxX: Math.min(a.maxX, b.maxX),
    maxZ: Math.min(a.maxZ, b.maxZ),
  };
  return rectIsEmpty(out) ? { ...EMPTY } : out;
}

/** A whole-number modulo that stays positive. */
export function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

/**
 * Which tiles the texture holds, and which it needs next.
 *
 * A new row of tiles lands on the row it replaces, so while it is being built
 * the texture holds a mix. `valid` is the rectangle the tracer may trust: it
 * shrinks to what the old and new windows share the moment the window moves,
 * and grows to the new window once the last tile of it is in.
 */
export class TileWindow {
  valid: TileRect = { ...EMPTY };
  private target: TileRect = { ...EMPTY };
  private pending: [number, number][] = [];

  /** Re-aims the window at a tile. True when it moved. */
  focus(tileX: number, tileZ: number): boolean {
    const half = (WINDOW_TILES - 1) / 2;
    const next = {
      minX: tileX - half,
      minZ: tileZ - half,
      maxX: tileX + half + 1,
      maxZ: tileZ + half + 1,
    };
    if (next.minX === this.target.minX && next.minZ === this.target.minZ) {
      if (!rectIsEmpty(this.target)) return false;
    }
    this.target = next;
    this.valid = intersect(this.valid, next);
    this.pending = [];
    for (let z = next.minZ; z < next.maxZ; z += 1) {
      for (let x = next.minX; x < next.maxX; x += 1) {
        const held =
          x >= this.valid.minX &&
          x < this.valid.maxX &&
          z >= this.valid.minZ &&
          z < this.valid.maxZ;
        if (!held) this.pending.push([x, z]);
      }
    }
    // Nearest first, so the ground under a respawn is lit before the horizon.
    this.pending.sort(
      (a, b) =>
        Math.hypot(a[0] - tileX, a[1] - tileZ) - Math.hypot(b[0] - tileX, b[1] - tileZ),
    );
    return true;
  }

  /** The next tile to build, or null when the window is complete. */
  next(): readonly [number, number] | null {
    return this.pending[0] ?? null;
  }

  /** Call once the tile `next()` returned is in the texture. */
  done(): void {
    this.pending.shift();
    if (this.pending.length === 0) this.valid = { ...this.target };
  }

  get complete(): boolean {
    return this.pending.length === 0 && !rectIsEmpty(this.valid);
  }
}
