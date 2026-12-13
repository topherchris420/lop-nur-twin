import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { StructureDef } from "@/lib/layout";
import { mulberry32, SITE_SEED } from "@/lib/noise";

const DRESSING = { noCollide: true };

/** Form-tie holes, lift joints, bleached bands and runoff on the eight faces.
 * One UV wrap for the full shaft keeps the stains vertical as it tapers. */
function makeConcrete() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext("2d")!;
  const random = mulberry32(SITE_SEED + 1841);
  c.fillStyle = "#afa99c";
  c.fillRect(0, 0, 1024, 1024);
  for (const y of [73, 179]) {
    c.fillStyle = "#a24e32";
    c.fillRect(0, y, 1024, 55);
    c.fillStyle = "#d6cdb8";
    c.fillRect(0, y + 55, 1024, 51);
  }
  for (let x = 0; x < 1024; x += 64) {
    for (let y = 0; y < 1024; y += 64) {
      c.fillStyle = random() > 0.5 ? "#fffce613" : "#27241d14";
      c.fillRect(x, y, 63, 63);
      c.fillStyle = "#211b1550";
      c.fillRect(x + 7, y + 5, 2, 2);
      c.fillRect(x + 55, y + 5, 2, 2);
      c.fillRect(x, y, 64, 1);
    }
  }
  for (let i = 0; i < 1600; i++) {
    const x = random() * 1024;
    const y = i < 290 ? 0 : Math.floor(random() * 16) * 64;
    const h = 10 + random() ** 3 * 162;
    const streak = c.createLinearGradient(0, y, 0, y + h);
    streak.addColorStop(0, random() < 0.67 ? "#402e2040" : "#fbe8c728");
    streak.addColorStop(1, "transparent");
    c.fillStyle = streak;
    c.fillRect(x, y, 1 + random() ** 3 * 10, h);
  }
  const shade = c.createLinearGradient(0, 0, 0, 1024);
  shade.addColorStop(0, "#161617b0");
  shade.addColorStop(0.09, "transparent");
  shade.addColorStop(0.87, "transparent");
  shade.addColorStop(1, "#37271aad");
  c.fillStyle = shade;
  c.fillRect(0, 0, 1024, 1024);
  const pixels = c.getImageData(0, 0, 1024, 1024);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const grain = (random() - 0.5) * 38;
    for (let j = 0; j < 3; j++) pixels.data[i + j] = pixels.data[i + j]! + grain;
  }
  c.putImageData(pixels, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/** Join the existing landings to the annex and gallery. The entire frame,
 * including the gallery brackets and glazing bars, is one steel batch. */
function buildFrame(shaft: number) {
  const parts: THREE.BufferGeometry[] = [];
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    azimuth = 0,
  ) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.rotateZ(tilt).translate(x, y, z).rotateY(azimuth);
    parts.push(g);
  }
  const top = shaft + 1;
  const roof = 4.15;
  for (const side of [-1, 1]) {
    const z = side * 0.66;
    beam(5.4, (top + roof) / 2, z, 0.14, top - roof, 0.14);
    for (let i = 1; i < Math.floor(shaft / 2.5); i++) {
      const y = 1.5 + i * 2.5;
      const rise = Math.min(2.5, top - y);
      beam(4, y, z, 3, 0.15, 0.14);
      beam(
        4.28,
        y + rise / 2,
        z,
        Math.hypot(2.24, rise),
        0.1,
        0.1,
        (i % 2 ? 1 : -1) * Math.atan2(rise, 2.24),
      );
      if (side > 0) beam(5.4, y, 0, 0.12, 0.12, 1.4);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    beam(3.76, top - 0.61, 0, 2.06, 0.26, 0.25, 0.67, a);
    beam(4.22, top + 2.1, 0, 0.15, 3.22, 0.14, 0, a);
    beam(3.89, top + 2.1, 0, 0.1, 3.22, 0.1, 0, a + Math.PI / 8);
  }
  for (const [y, r, h] of [
    [top - 0.03, 4.7, 0.12],
    [top + 0.55, 4.48, 0.2],
    [top + 3.7, 4.38, 0.22],
    [top + 4.33, 4.75, 0.14],
  ] as const) {
    parts.push(new THREE.CylinderGeometry(r, r, h, 8).translate(0, y, 0));
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

export function TowerFinish({ tower }: { tower: StructureDef }) {
  // Match the existing ControlTower mesh. All detail is decorative and
  // confined to Blacksite, with no entries in the shared model or collider.
  const shaft = tower.size[1] - 5;
  const frame = useMemo(() => buildFrame(shaft), [shaft]);
  const map = useMemo(makeConcrete, []);
  useEffect(() => () => map.dispose(), [map]);
  useEffect(() => () => frame.dispose(), [frame]);
  return (
    <group
      position={[tower.position[0], 0, tower.position[1]]}
      rotation-y={tower.rotation}
    >
      <mesh
        name="tower-formwork"
        position={[0, 1 + shaft / 2, 0]}
        receiveShadow
        userData={DRESSING}
      >
        <cylinderGeometry args={[3.14, 4.14, shaft, 8, 1, true]} />
        <meshStandardMaterial
          map={map}
          bumpMap={map}
          bumpScale={0.011}
          roughness={0.91}
          flatShading
        />
      </mesh>
      <mesh
        name="tower-frame"
        geometry={frame}
        castShadow
        receiveShadow
        userData={DRESSING}
      >
        <meshStandardMaterial color="#474b49" roughness={0.52} metalness={0.64} />
      </mesh>
    </group>
  );
}
