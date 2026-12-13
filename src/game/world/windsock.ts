import * as THREE from "three";

/** Open, double-sided fabric. Each ring follows the previous one at a fixed
 * spacing so gusts lift and bend the sleeve without stretching the stripes. */
export function makeWindsock(phase: number) {
  const sides = 16,
    rings = 25;
  const geometry = new THREE.BufferGeometry();
  const points = new THREE.BufferAttribute(new Float32Array((rings + 1) * sides * 3), 3);
  points.setUsage(THREE.DynamicDrawUsage);
  const colors = new Float32Array(points.array.length);
  const vermilion = new THREE.Color(0xe75017),
    linen = new THREE.Color(0xeae2cc);
  const indices: number[] = [];
  const sin: number[] = [],
    cos: number[] = [];
  for (let i = 0; i < sides; i++) {
    sin.push(Math.sin((i * Math.PI * 2) / sides));
    cos.push(Math.cos((i * Math.PI * 2) / sides));
  }
  for (let i = 0; i <= rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      (Math.floor(i / 5) % 2 ? linen : vermilion).toArray(colors, a * 3);
      if (i < rings) indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  geometry.setAttribute("position", points);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 5.2);
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "windsock";
  mesh.userData.noCollide = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  let last = -Infinity;
  function update(seconds: number) {
    if (Math.abs(seconds - last) < 1 / 30) return;
    last = seconds;
    const t = seconds + phase;
    let x = 0,
      y = 0,
      z = 0;
    for (let i = 0; i <= rings; i++) {
      const u = i / rings;
      const wave = t - u * 0.67;
      const gust = 0.5 + 0.32 * Math.sin(wave * 1.63) + 0.18 * Math.sin(wave * 2.79);
      const pitch = -u * (0.71 - 0.64 * gust) + 0.12 * u * Math.sin(11 * wave);
      const yaw = u * (0.17 * Math.sin(wave * 1.8) + 0.13 * Math.sin(8 * wave));
      const cy = Math.cos(yaw),
        sy = Math.sin(yaw),
        cp = Math.cos(pitch),
        sp = Math.sin(pitch);
      if (i) {
        x += 0.18 * cy * cp;
        y += 0.18 * sp;
        z += 0.18 * sy * cp;
      }
      for (let j = 0; j < sides; j++) {
        const r = (0.52 - 0.32 * u) * (1 + 0.06 * u * Math.sin(9 * wave + 2.35 * j));
        const v = cos[j]! * r,
          w = sin[j]! * r;
        points.setXYZ(
          i * sides + j,
          x - v * sp * cy - w * sy,
          y + v * cp,
          z - v * sp * sy + w * cy,
        );
      }
    }
    points.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  update(0);
  return {
    mesh,
    update,
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
