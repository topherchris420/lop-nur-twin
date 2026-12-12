import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { seededNoise2D } from "@/lib/noise";
import { SITE_SIZE } from "@/lib/layout";
import { useTwinStore } from "@/lib/store";

/** Illustrative basin scenery for Blacksite. A low alluvial fan and a second,
 * broken escarpment give the flat play area a distant silhouette. Their
 * materials and geometry are exclusive to the fictional scene. */
const INNER = SITE_SIZE * 0.52;
const OUTER = SITE_SIZE * 1.5;

const ridge = seededNoise2D(0x1f7a);
const detail = seededNoise2D(0x4b21);

/** Ridge height at a polar position, in metres above the desert floor. */
function reliefAt(x: number, z: number, radius: number): number {
  const t = (radius - INNER) / (OUTER - INNER);
  // The wash below a spur cuts into the next bed. Warp both scales together
  // so the crest crumbles into the face rather than wearing a row of teeth.
  const warp = detail(x / 920, z / 1140);
  const u = x + warp * 175;
  const v = z + ridge(z / 830, x / 730) * 125;
  const gullies = Math.abs(detail(u / 225, v / 350));
  const ledges = 1 - Math.abs(ridge(u / 112 + gullies, v / 154));
  const scree = 0.046 * detail(u / 68, v / 74);
  const erosion = 0.94 - 0.13 * gullies + 0.125 * ledges + scree;
  const fold = ridge(x / 2600, z / 2600);
  const spurs = 1 - Math.abs(ridge(x / 960 + fold * 0.68, z / 790));
  const outcrop = 0.6 + 0.32 * detail(x / 1350, z / 1750);
  // Unequal widths give each range a long footslope and a steeper back.
  const front = Math.max(0, 1 - Math.abs(t - 0.31 - fold * 0.09) / 0.27);
  const back = Math.max(0, 1 - Math.abs(t - 0.72 + fold * 0.12) / 0.32);
  // Alternating hard beds and eroded cuts expose the sunward flank.
  // Restrict incision to the mountains so the fan tapers into the lakebed.
  const drainage = Math.abs(detail(x / 390 + fold * 1.7, z / 540));
  const cut = (1 - THREE.MathUtils.smoothstep(drainage, 0.02, 0.42)) * 49;
  return (
    THREE.MathUtils.smoothstep(t, 0, 0.2) *
    outcrop *
    erosion *
    (front ** 1.65 * (158 + 219 * spurs - cut) +
      back ** 1.45 * (360 + 365 * spurs - cut * 1.4))
  );
}

export function buildRelief(detailed: boolean): THREE.BufferGeometry {
  const sectors = detailed ? 1024 : 400;
  const rings = detailed ? 62 : 30;
  const vertices = (sectors + 1) * (rings + 1);
  const positions = new Float32Array(vertices * 3);
  const colors = new Float32Array(vertices * 3);
  const indices: number[] = [];

  const near = new THREE.Color("#685649");
  const far = new THREE.Color("#484355");
  const exposedRock = new THREE.Color("#997859");
  const scratch = new THREE.Color();

  for (let r = 0; r <= rings; r += 1) {
    const rt = r / rings;
    const radius = INNER + (OUTER - INNER) * rt;
    for (let a = 0; a <= sectors; a += 1) {
      const angle = ((a % sectors) / sectors) * Math.PI * 2;
      const i = r * (sectors + 1) + a;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const height = reliefAt(x, z, radius);
      positions[i * 3] = x;
      positions[i * 3 + 1] = height - 6;
      positions[i * 3 + 2] = z;
      scratch.lerpColors(near, far, THREE.MathUtils.smoothstep(rt, 0.34, 0.7));
      const bedding = height * 0.037 + detail(x / 850, z / 850) * 2.3;
      const bed = 0.5 + 0.5 * Math.cos(bedding);
      const scree = 0.5 + 0.5 * detail(x / 310, z / 460);
      scratch.lerp(exposedRock, bed ** 3 * 0.35 + scree * 0.14);
      // Darken the narrow incisions that fall below the shadow map resolution.
      const cleft = Math.abs(detail(x / 390 + ridge(x / 2600, z / 2600) * 1.7, z / 540));
      scratch.multiplyScalar(0.68 + 0.32 * THREE.MathUtils.smoothstep(cleft, 0, 0.4));
      colors[i * 3] = scratch.r;
      colors[i * 3 + 1] = scratch.g;
      colors[i * 3 + 2] = scratch.b;
    }
  }

  for (let r = 0; r < rings; r += 1) {
    for (let a = 0; a < sectors; a += 1) {
      const i0 = r * (sectors + 1) + a;
      const i1 = i0 + 1;
      const i2 = i0 + (sectors + 1);
      const i3 = i2 + 1;
      // Increasing azimuth runs toward +z at the eastern edge.
      // Wind top faces toward the sky so Three lights and draws the ridges.
      indices.push(i0, i1, i2, i1, i3, i2);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // The duplicate meridian shares position but not triangle adjacency.
  const normal = geometry.getAttribute("normal");
  const seam = new THREE.Vector3();
  for (let r = 0; r <= rings; r++) {
    const i = r * (sectors + 1);
    const j = i + sectors;
    seam
      .set(
        normal.getX(i) + normal.getX(j),
        normal.getY(i) + normal.getY(j),
        normal.getZ(i) + normal.getZ(j),
      )
      .normalize();
    normal.setXYZ(i, seam.x, seam.y, seam.z);
    normal.setXYZ(j, seam.x, seam.y, seam.z);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

export function DistantRelief() {
  const scene = useThree((s) => s.scene);
  const detailed = useTwinStore((s) => s.qualityTier >= 2);

  const { geometry, material } = useMemo(() => {
    const g = buildRelief(detailed);
    const m = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      metalness: 0,
    });
    m.name = "distant-relief";
    return { geometry: g, material: m };
  }, [detailed]);

  useEffect(() => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "distant-relief";
    // Far outside the shadow frustum, never collided with, and it must never
    // be picked up by the collision baker's whole-scene fallback.
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData["noCollide"] = true;
    mesh.renderOrder = -1;
    scene.add(mesh);
    return () => {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    };
  }, [scene, geometry, material]);

  return null;
}
