import * as THREE from "three";
import { APRONS } from "@/lib/layout";
import { flattenFactor } from "@/lib/terrain";

/**
 * A small indirect shadow at the foot of each prop. Draw once under the
 * whole set, independent of screen edge, camera angle or the sun cascade.
 * Only level ground and aprons get a patch. Raised strips occlude it.
 */
export function makeContactShade(sources: THREE.InstancedMesh[]) {
  const size = 64;
  const bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = Math.abs(((x + 0.5) * 2) / size - 1),
        dy = Math.abs(((y + 0.5) * 2) / size - 1);
      const d = (dx ** 4 + dy ** 4) ** 0.25;
      const alpha = 1 - THREE.MathUtils.smoothstep(d, 0.29, 0.98);
      bytes[(y * size + x) * 4 + 3] = Math.round(255 * alpha * alpha);
    }
  const map = new THREE.DataTexture(bytes, size, size);
  map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = true;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    opacity: 0.59,
    toneMapped: false,
  });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(
    plane,
    material,
    sources.reduce((n, s) => n + s.count, 0),
  );
  mesh.userData.noCollide = true;
  mesh.name = "prop-contact-shade";
  mesh.count = 0;
  const matrix = new THREE.Matrix4(),
    size3 = new THREE.Vector3(),
    scale = new THREE.Vector3();
  const slabs = APRONS.map((a) => ({
    ...a,
    c: Math.cos(a.rotation),
    s: Math.sin(a.rotation),
  }));
  for (const source of sources) {
    source.geometry.boundingBox!.getSize(size3);
    scale.set(size3.x * 1.88, 1, size3.z * 1.88);
    for (let i = 0; i < source.count; i++) {
      source.getMatrixAt(i, matrix);
      const x = matrix.elements[12],
        z = matrix.elements[14];
      if (flattenFactor(x, z) > 0.005) continue;
      const slab = slabs.some((a) => {
        const u = x - a.center[0],
          v = z - a.center[1];
        return (
          Math.abs(u * a.c + v * a.s) <= a.size[0] / 2 &&
          Math.abs(v * a.c - u * a.s) <= a.size[1] / 2
        );
      });
      matrix.setPosition(x, slab ? 0.094 : 0.005, z).scale(scale);
      mesh.setMatrixAt(mesh.count++, matrix);
    }
  }
  return {
    mesh,
    dispose() {
      mesh.dispose();
      plane.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
