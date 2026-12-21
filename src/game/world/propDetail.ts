import * as THREE from "three";

/**
 * Partition one immutable placement table into two draw calls. Keep the
 * original available to the collision bake (including on camera cuts).
 * Distances are in world metres, with a dead band so gentle camera motion
 * cannot continuously re-upload a whole batch.
 */
export function splitPropDetail(
  source: THREE.InstancedMesh,
  proxy: THREE.BufferGeometry,
  range: number,
) {
  function batch(geometry: THREE.BufferGeometry, suffix: string) {
    const mesh = new THREE.InstancedMesh(geometry, source.material, source.count);
    mesh.name = source.name + suffix;
    mesh.userData.noCollide = true;
    // The light tracer reads the whole placement table once, from `source`.
    mesh.userData.noGi = true;
    mesh.receiveShadow = source.receiveShadow;
    mesh.castShadow = source.castShadow;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (source.instanceColor) {
      mesh.instanceColor = new THREE.InstancedBufferAttribute(
        new Float32Array(source.count * 3),
        3,
      ).setUsage(THREE.DynamicDrawUsage);
    }
    mesh.count = 0;
    mesh.visible = false;
    return mesh;
  }
  const near = batch(source.geometry, "-near"),
    far = batch(proxy, "-far");
  source.visible = false;
  source.userData.giGeometry = proxy;
  const state = new Uint8Array(source.count);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  const centre = new THREE.Vector3();
  const inner = range ** 2,
    outer = (range + 12) ** 2;
  function update(eye: THREE.Vector3) {
    let dirty = false;
    for (let i = 0; i < source.count; i++) {
      centre.fromArray(source.instanceMatrix.array, i * 16 + 12);
      const next =
        centre.distanceToSquared(eye) < (state[i] === 1 ? outer : inner) ? 1 : 2;
      if (next !== state[i]) {
        state[i] = next;
        dirty = true;
      }
    }
    if (!dirty) return;
    near.count = far.count = 0;
    for (let i = 0; i < source.count; i++) {
      const target = state[i] === 1 ? near : far;
      source.getMatrixAt(i, matrix);
      target.setMatrixAt(target.count, matrix);
      if (source.instanceColor) {
        source.getColorAt(i, tint);
        target.setColorAt(target.count, tint);
      }
      target.count++;
    }
    for (const mesh of [near, far]) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  return { near, far, update };
}
