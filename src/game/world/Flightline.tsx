import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { applyPreset } from "@/gfx/greeble";
import { APRONS, STRUCTURES, type StructureDef } from "@/lib/layout";
import { useSceneDressingVisible, useSubjectFilter } from "@/lib/sceneVisibility";
import { useTwinStore } from "@/lib/store";
import { sunState } from "@/lib/sunState";
import { makeWindsock } from "./windsock";
import { TowerFinish } from "./TowerFinish";
import { makeDoorCoating, makeStandMarkings } from "./flightlinePaint";

const TOWER = STRUCTURES.find((s) => s.type === "tower");
const HALLS = STRUCTURES.filter((s) => s.type === "hangar-monolith");
const MAIN_APRON = APRONS.find((s) => s.id === "apron-main");
const DRESSING = { noCollide: true };

/** Light projected down the painted door from the three fittings. In local
 * door UVs the spill stays attached to its lamp and costs no dynamic lights. */
function makeDoorLightMap(coating: THREE.CanvasTexture) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 128;
  const c = canvas.getContext("2d")!;
  const pixels = c.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    // A projecting head throws a narrow pool at the eave. Its beam spreads
    // and loses illuminance as the distance down the wall increases.
    const spread = 4.2 + y * 0.39;
    const strength = 1 / (1 + y * 0.032);
    for (let x = 0; x < canvas.width; x++) {
      const dx = (x % 128) - 64;
      const light = Math.exp(-0.5 * (dx / spread) ** 2) * strength;
      const i = (y * canvas.width + x) * 4;
      pixels.data[i] = 245 * light;
      pixels.data[i + 1] = 208 * light;
      pixels.data[i + 2] = 164 * light;
      pixels.data[i + 3] = 255;
    }
  }
  c.putImageData(pixels, 0, 0);
  c.globalCompositeOperation = "multiply";
  c.globalAlpha = 0.4;
  c.drawImage(coating.image, 0, 0, canvas.width, canvas.height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildHangarSkin(hall: StructureDef, number: string, detailed: boolean) {
  const [w, h, d] = hall.size;
  const frame: THREE.BufferGeometry[] = [];
  const glazing: THREE.BufferGeometry[] = [];
  const lenses: THREE.BufferGeometry[] = [];
  const doors: THREE.BufferGeometry[] = [];
  const root = new THREE.Group();
  root.name = `flightline-${hall.id}`;
  const tint = new THREE.Color();

  // Position vertices in building-local space. Both ends and both long sides
  // share four static material batches, independent of the number of ribs or lights.
  function steel(
    target: THREE.BufferGeometry[],
    color: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    facing = 1,
    pitch = 0,
  ) {
    const g = new THREE.BoxGeometry(width, height, depth);
    if (pitch) g.rotateX(pitch);
    g.translate(x, y, z);
    if (facing < 0) g.rotateY(Math.PI);
    tint.set(color);
    const colors = new Float32Array(g.getAttribute("position").count * 3);
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    target.push(g);
  }

  for (const face of [-1, 1]) {
    // The two existing apron annexes flank a narrower opening on the north
    // end. At the opposite end the skin follows the full original shutter.
    const left = -0.25 * w + 9;
    const right = 0.28 * w - 5;
    const width = face < 0 ? right - left - 1.8 : w * 0.78;
    const center = face < 0 ? -(left + right) / 2 : 0;
    const height = (h - 1.4) * 0.77;
    const sill = 0.62;
    const z = d / 2 + (face < 0 ? 0.15 : 0.49);
    const leaf = width / 6;
    const head = sill + height;
    function box(
      target: THREE.BufferGeometry[],
      color: string,
      x: number,
      y: number,
      dz: number,
      sx: number,
      sy: number,
      sz: number,
      pitch = 0,
    ) {
      steel(target, color, center + x, y, z + dz, sx, sy, sz, face, pitch);
    }
    for (let i = 0; i < 6; i++) {
      const x = leaf * (i - 2.5);
      // Alternating tracks give the leaves a real overlap and a narrow
      // self-shadow. Keep the paint aligned across the two tracks.
      const offset = i % 2 ? 0.095 : 0;
      const panel = new THREE.PlaneGeometry(leaf, height);
      const uv = panel.getAttribute("uv");
      for (let j = 0; j < uv.count; j++) uv.setX(j, (i + uv.getX(j)) / 6);
      panel.translate(center + x, sill + height / 2, z + offset);
      if (face < 0) panel.rotateY(Math.PI);
      doors.push(panel);
      box(
        frame,
        "#46504b",
        x - leaf / 2,
        sill + height / 2,
        offset + 0.08,
        0.17,
        height,
        0.18,
      );
      if (detailed) {
        for (let j = 1; j <= 4; j++) {
          box(
            frame,
            "#68736a",
            x + leaf * (j / 5 - 0.5),
            sill + height / 2,
            offset + 0.025,
            0.065,
            height,
            0.05,
          );
        }
      }
      const windowY = sill + height * 0.79;
      box(frame, "#313c39", x, windowY, offset + 0.1, leaf * 0.93, height * 0.135, 0.15);
      for (const [j, pane] of ["#566564", "#637474", "#526261"].entries()) {
        box(
          glazing,
          pane,
          x + (j - 1) * leaf * 0.3,
          windowY,
          offset + 0.185,
          leaf * 0.282,
          height * 0.095,
          0.04,
        );
      }
      if (detailed) {
        // Recessed lower kick plate, projecting sill and two lifting grips.
        // All hardware joins the existing steel batch.
        box(
          frame,
          "#454d49",
          x,
          windowY - height * 0.069,
          offset + 0.2,
          leaf * 0.95,
          0.075,
          0.34,
        );
        box(frame, "#3f4542", x, sill + 0.43, offset + 0.04, leaf * 0.985, 0.68, 0.065);
        for (const end of [-1, 1]) {
          const grip = x + end * (leaf * 0.5 - 0.34);
          box(frame, "#2e3432", grip, sill + 0.98, offset + 0.07, 0.17, 0.54, 0.12);
          box(frame, "#aba392", grip, sill + 0.98, offset + 0.15, 0.05, 0.39, 0.07);
        }
      }
      if (i % 2 === 0) {
        const lampX = x + leaf * 0.5;
        box(frame, "#464842", lampX, head + 0.04, 0.55, 1.65, 0.29, 0.65);
        box(lenses, "#fff1dc", lampX, head - 0.11, 0.7, 1.38, 0.12, 0.4);
      }
    }
    if (detailed) {
      // Painted guards flank the tracks. Paired braces carry the canopy.
      for (const sign of [-1, 1]) {
        const jamb = sign * (width / 2 + 0.24);
        box(frame, "#414843", jamb, head / 2, 0.11, 0.48, head, 0.34);
        box(frame, "#b35a32", jamb, 1.03, 0.31, 0.42, 1.9, 0.09);
        for (let j = 0; j < 3; j++)
          box(frame, "#e5bb6d", jamb, 0.52 + 0.48 * j, 0.36, 0.42, 0.16, 0.018);
      }
      for (let i = 0; i < 6; i++) {
        const anchor = (i - 2.5) * leaf;
        for (const end of [-1, 1]) {
          const x = anchor + end * leaf * 0.36;
          box(frame, "#52554e", x, head + 0.98, 0.02, 0.15, 1.45, 0.19);
          box(frame, "#75766b", x, head + 0.77, 0.66, 0.16, 0.13, 1.45);
          box(frame, "#464b47", x, head + 1.16, 0.68, 0.11, 0.11, 1.45, 0.53);
        }
      }
      box(frame, "#8f9286", 0, head + 0.87, 1.29, width + 0.7, 0.35, 0.13);
      box(frame, "#6e7163", 0, head + 1.03, 0.46, width + 0.7, 0.065, 1.65);
    }
    box(frame, "#4a4c46", 0, head + 0.32, 0.18, width + 1.3, 0.46, 1.02);
    box(frame, "#85867a", 0, head + 0.57, 0.35, width + 1.54, 0.09, 1.45);
    box(frame, "#4d504b", 0, sill + 0.09, 0.16, width + 0.45, 0.16, 0.48);
  }

  // A personnel door and a louvred plant intake on each existing apron annex
  // put a human measure beside the vehicle doors.
  for (const [cx, annexWidth, projection] of [
    [-w * 0.25, 18, 8],
    [w * 0.28, 10, 6],
  ] as const) {
    const front = -d / 2 - projection;
    const doorX = cx - annexWidth * 0.25;
    steel(frame, "#404942", doorX, 1.17, front - 0.055, 1.22, 2.32, 0.11);
    steel(frame, "#858b7b", doorX, 1.15, front - 0.12, 1.06, 2.16, 0.045);
    steel(glazing, "#455958", doorX, 1.78, front - 0.15, 0.52, 0.32, 0.025);
    steel(frame, "#4d5550", doorX + 0.35, 1.06, front - 0.185, 0.18, 0.045, 0.085);
    const intakeX = cx + annexWidth * 0.19;
    steel(frame, "#373b37", intakeX, 2.1, front - 0.07, 2.9, 1.68, 0.16);
    for (let i = 0; i < 9; i++) {
      steel(frame, "#808278", intakeX, 1.4 + i * 0.17, front - 0.19, 2.73, 0.059, 0.19);
    }
  }

  // Window bands in the original long walls are continuous. Break the dark
  // strips into panes and bays and give the downpipes collars with human scale.
  const wallH = h - 1.4;
  for (const side of [-1, 1]) {
    const edge = side * (w * 0.5 + 0.32);
    const span = d * 0.9;
    const bays = Math.round(span / 3.2);
    for (const level of [0.48, 0.68]) {
      for (let j = 0; j <= bays; j++) {
        steel(
          frame,
          "#8b8d80",
          edge,
          level * wallH,
          span * (j / bays - 0.5),
          0.11,
          1.19,
          0.11,
        );
      }
      steel(frame, "#a09e90", edge, level * wallH - 0.59, 0, 0.25, 0.1, span + 0.15);
    }
    for (const fraction of [-0.43, 0.43]) {
      const x = side * (w / 2 + 0.41);
      steel(frame, "#7a8079", x, wallH / 2 + 0.5, fraction * d, 0.24, wallH, 0.29);
      for (let y = 2; y < wallH; y += 3.4) {
        steel(frame, "#555b53", x, y, fraction * d, 0.32, 0.12, 0.37);
      }
    }
  }
  // Rooftop plant is part of the same static batch as the framing.
  const sleeve = detailed ? makeWindsock(Number(number)) : null;
  if (sleeve) {
    const x = -w * 0.34,
      z = d * 0.38;
    steel(frame, "#434a46", x, h + 0.12, z, 0.86, 0.62, 0.86);
    steel(frame, "#8c8a7a", x, h + 2.44, z, 0.094, 4.9, 0.094);
    steel(frame, "#676b64", x - 0.46, h + 4.44, z, 1, 0.08, 0.08);
    steel(frame, "#676b64", x - 0.96, h + 4.44, z, 0.034, 1.04, 0.034);
    sleeve.mesh.position.set(x - 0.96, h + 4.44, z);
    sleeve.mesh.rotation.y = Math.PI - 0.28 - hall.rotation;
    root.add(sleeve.mesh);
    for (const side of [-1, 1]) {
      for (const fraction of [-0.32, 0, 0.32]) {
        const a = w * fraction,
          b = side * d * 0.27;
        steel(frame, "#626960", a, h - 0.13, b, 4.2, 1.35, 2.5);
        steel(frame, "#38413f", a, h + 0.4, b, 3.9, 1.05, 2.33);
        for (let j = 0; j < 6; j++)
          steel(frame, "#92958a", a, h + 0.13 + j * 0.15, b, 4, 0.065, 2.45);
        steel(frame, "#aca999", a, h + 1.02, b, 4.28, 0.13, 2.58);
      }
    }
  }
  const coating = makeDoorCoating(number, detailed ? 2048 : 512);
  const spill = makeDoorLightMap(coating);
  const painted = new THREE.MeshStandardMaterial({
    map: coating,
    roughness: 0.73,
    metalness: 0.19,
    emissive: 0xffffff,
    emissiveMap: spill,
    emissiveIntensity: 0,
  });
  if (detailed) {
    applyPreset(painted, "cladding", {
      sheetProfile: "corrugated",
      plateScale: 4.4,
      plateAspect: 1.3,
      stagger: 0,
      rivets: false,
      seamDarken: 0.84,
      plateAlbedo: 0.055,
      rust: 0.09,
      streaks: 0.16,
      rimIntensity: 0.035,
    });
  }
  const hardware = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.64,
    metalness: 0.32,
  });
  const glass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.135,
    metalness: 0,
    envMapIntensity: 1.65,
  });
  const fixtures = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    emissive: "#ffce99",
    emissiveIntensity: 0,
  });
  function batch(
    parts: THREE.BufferGeometry[],
    material: THREE.Material,
    shadows: boolean,
  ) {
    const merged = mergeGeometries(parts);
    parts.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    mesh.userData.noCollide = true;
    root.add(mesh);
    return merged;
  }
  const buffers = [
    batch(doors, painted, false),
    batch(frame, hardware, true),
    batch(glazing, glass, false),
    batch(lenses, fixtures, false),
  ];
  return {
    root,
    painted,
    fixtures,
    sleeve,
    dispose() {
      sleeve?.dispose();
      for (const resource of [
        ...buffers,
        painted,
        hardware,
        glass,
        fixtures,
        coating,
        spill,
      ])
        resource.dispose();
    },
  };
}

function HangarSkin({
  hall,
  number,
  detailed,
}: {
  hall: StructureDef;
  number: string;
  detailed: boolean;
}) {
  const skin = useMemo(
    () => buildHangarSkin(hall, number, detailed),
    [hall, number, detailed],
  );
  useEffect(() => () => skin.dispose(), [skin]);
  const reduced = useTwinStore((s) => s.reducedMotion);
  useFrame(({ clock }) => {
    skin.sleeve?.update(reduced ? 0 : clock.elapsedTime);
    const dark = 1 - THREE.MathUtils.smoothstep(sunState.dayFactor, 0.14, 0.7);
    skin.fixtures.emissiveIntensity = 0.09 + 4.6 * dark;
    skin.painted.emissiveIntensity = 1.15 * dark;
  });
  return (
    <primitive
      object={skin.root}
      position={[hall.position[0], 0, hall.position[1]]}
      rotation-y={hall.rotation}
    />
  );
}

function StandPaint({
  apron,
  detailed,
}: {
  apron: (typeof APRONS)[number];
  detailed: boolean;
}) {
  const map = useMemo(
    () => makeStandMarkings(...apron.size, detailed ? 2048 : 1024),
    [apron, detailed],
  );
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh
      name="flightline-stand-paint"
      userData={DRESSING}
      position={[apron.center[0], 0.092, apron.center[1]]}
      rotation={[-Math.PI / 2, 0, -apron.rotation]}
      receiveShadow
      renderOrder={1}
    >
      <planeGeometry args={apron.size} />
      <meshStandardMaterial
        map={map}
        transparent
        depthWrite={false}
        roughness={0.93}
        polygonOffset
        polygonOffsetFactor={-1}
        polygonOffsetUnits={-1}
      />
    </mesh>
  );
}

export function Flightline() {
  const visible = useSceneDressingVisible();
  const isDrawn = useSubjectFilter();
  const detailed = useTwinStore((s) => s.qualityTier >= 2);
  if (!visible) return null;
  return (
    <>
      {TOWER && isDrawn(TOWER) && detailed && <TowerFinish tower={TOWER} />}
      {HALLS.map(
        (hall, i) =>
          isDrawn(hall) && (
            <HangarSkin
              key={hall.id}
              hall={hall}
              number={String(i + 1).padStart(2, "0")}
              detailed={detailed}
            />
          ),
      )}
      {MAIN_APRON && isDrawn(MAIN_APRON) && (
        <StandPaint apron={MAIN_APRON} detailed={detailed} />
      )}
    </>
  );
}
