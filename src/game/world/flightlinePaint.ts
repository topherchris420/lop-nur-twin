import * as THREE from "three";
import { mulberry32, SITE_SEED } from "@/lib/noise";

/** Canvas space on the apron is in metres. The map contains only the paint and
 * rubber, so the concrete's existing roughness, joints and aggregate show through. */
export function makeStandMarkings(width: number, depth: number, pixels: number) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = Math.round((pixels * depth) / width);
  const c = canvas.getContext("2d")!;
  const scale = pixels / width;
  c.scale(scale, scale);
  const random = mulberry32(SITE_SEED + 1840);
  const roadY = depth * 0.17;
  c.lineCap = "round";

  // Service traffic polishes a pair of broad, irregular lanes. Individual
  // tyre paths peel off the lane and finish at the painted stop bars.
  for (let i = 0; i < 84; i++) {
    const start = random() * width * 0.55;
    const y = roadY + (random() - 0.5) * 5.2;
    c.strokeStyle = `rgba(46,40,36,${0.015 + random() * 0.034})`;
    c.lineWidth = 0.12 + random() * 0.35;
    c.beginPath();
    c.moveTo(start, y);
    c.bezierCurveTo(start + 23, y + 0.23, width * 0.83, y - 0.39, width, y + 0.3);
    c.stroke();
  }
  c.lineCap = "butt";
  c.fillStyle = "#bc924bcc";
  c.fillRect(0, roadY - 0.12, width, 0.24);
  const stands = [0.17, 0.39, 0.64, 0.85];
  for (const [index, fraction] of stands.entries()) {
    const x = width * fraction;
    const stopY = depth * (index % 2 ? 0.72 : 0.66);
    for (let pass = 0; pass < 22; pass++) {
      const drift = (random() - 0.5) * 1.4;
      const wheel = pass % 2 ? 1.15 : -1.15;
      c.strokeStyle = `rgba(38,34,32,${0.034 + random() * 0.033})`;
      c.lineWidth = 0.22 + random() * 0.18;
      c.beginPath();
      c.moveTo(x - 25, roadY + wheel + drift);
      c.quadraticCurveTo(x + wheel + drift, roadY + wheel, x + wheel + drift, roadY + 19);
      c.lineTo(x + wheel + drift, stopY - random() * 5);
      c.stroke();
    }
    c.strokeStyle = "#ba914bc9";
    c.lineWidth = 0.24;
    c.beginPath();
    c.moveTo(x - 22, roadY);
    c.quadraticCurveTo(x, roadY, x, roadY + 20);
    c.lineTo(x, stopY);
    c.stroke();
    c.fillStyle = "#dacda9ce";
    c.fillRect(x - 2.8, stopY, 5.6, 0.34);
    // Hatch the service strip beside the stand, inside a painted box.
    c.save();
    c.translate(x + 7, stopY - 6);
    c.strokeStyle = "#c6b898aa";
    c.lineWidth = 0.17;
    c.strokeRect(0, 0, 7, 4);
    c.beginPath();
    c.rect(0, 0, 7, 4);
    c.clip();
    for (let j = -4; j < 8; j += 1.32) {
      c.beginPath();
      c.moveTo(j, 0);
      c.lineTo(j + 4, 4);
      c.stroke();
    }
    c.restore();
  }

  // The ground below a parked vehicle wears differently from the approach.
  // Layer translucent, ragged stains and droplets at the four existing stops.
  // A separate stream keeps the paint chips stable when this pass changes.
  // Worn bay numbers and angled boxes remain visible down the approach.
  for (const [index, fraction] of stands.entries()) {
    const x = width * fraction,
      stop = depth * (index % 2 ? 0.72 : 0.66);
    c.save();
    c.translate(x, stop + 4);
    c.fillStyle = "#302d2780";
    c.fillRect(-3.7, -3, 7.4, 6);
    c.strokeStyle = "#e0c691ca";
    c.lineWidth = 0.19;
    c.strokeRect(-3.55, -2.85, 7.1, 5.7);
    c.font = "900 5.3px sans-serif";
    c.fillStyle = "#edd8a7ce";
    c.textAlign = "center";
    c.fillText(String(index + 1).padStart(2, "0"), 0, 1.77);
    c.restore();
  }
  const spill = mulberry32(SITE_SEED + 1841);
  for (const [index, fraction] of stands.entries()) {
    const x = fraction * width;
    const y = depth * (index % 2 ? 0.72 : 0.66);
    for (let drop = 0; drop < 86; drop++) {
      const radius = drop < 7 ? 0.55 + spill() * 0.94 : 0.045 + spill() ** 3 * 0.28;
      const spread = drop < 7 ? 2 : 5;
      const dx = x + (spill() - 0.5) * spread;
      const dy = y - 4 + (spill() - 0.5) * spread * 1.7;
      c.beginPath();
      for (let j = 0; j < 23; j++) {
        const angle = (j / 23) * Math.PI * 2;
        const r = radius * (0.52 + spill() * 0.48);
        c.lineTo(dx + Math.cos(angle) * r, dy + Math.sin(angle) * r * 1.32);
      }
      c.closePath();
      c.fillStyle = `rgba(43,36,31,${0.07 + spill() * 0.21})`;
      c.fill();
    }
  }

  // Chips remove pigment instead of drawing sand-coloured dots over the slab.
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#000";
  for (let i = 0; i < 9000; i++) {
    c.globalAlpha = 0.25 + random() * 0.65;
    c.fillRect(
      random() * width,
      random() * depth,
      0.1 + random() * 1.6,
      0.09 + random() * 0.24,
    );
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  return texture;
}

/** One coating atlas per hall. Each leaf has its own paint batch, top-down
 * runoff, boot-height wear, and a continuous painted identifier across it. */
export function makeDoorCoating(number: string, pixels: number) {
  const canvas = document.createElement("canvas");
  canvas.width = pixels;
  canvas.height = pixels / 4;
  const c = canvas.getContext("2d")!;
  c.scale(pixels / 1024, pixels / 1024);
  const random = mulberry32(SITE_SEED + 1824 + Number(number));
  const paints = ["#69766e", "#758078", "#65746e", "#747c71", "#707d75", "#697871"];
  paints.forEach((paint, i) => {
    c.fillStyle = paint;
    c.fillRect((1024 * i) / 6, 0, 172, 256);
  });
  c.fillStyle = "#894832";
  c.fillRect(0, 203, 1024, 26);
  c.fillStyle = "#deaf63";
  c.fillRect(0, 191, 1024, 5);
  c.fillStyle = "#b69e72";
  c.fillRect(0, 199, 1024, 1);
  // Paired arrows at the meeting rail. Allow the paint and runoff to erode
  // the shapes with the rest of the panel instead of floating clean decals.
  for (const sign of [-1, 1]) {
    c.save();
    c.translate(512, 0);
    c.scale(sign, 1);
    c.fillStyle = "#e5cf9f";
    for (const x of [10, 23, 36]) {
      c.beginPath();
      c.moveTo(x, 208);
      c.lineTo(x + 6, 208);
      c.lineTo(x + 14, 216);
      c.lineTo(x + 6, 224);
      c.lineTo(x, 224);
      c.lineTo(x + 8, 216);
      c.fill();
    }
    c.restore();
  }
  c.fillStyle = "#424b47";
  c.fillRect(0, 227, 1024, 29);
  c.fillStyle = "#c9c6af";
  c.font = "bold 96px sans-serif";
  c.fillText(number, 756, 175);
  // Narrow breaks through the numerals read as stencil bridges.
  c.fillStyle = paints[4]!;
  c.fillRect(788, 102, 3, 77);
  c.fillStyle = paints[5]!;
  c.fillRect(844, 102, 3, 77);
  for (let i = 0; i < 190; i++) {
    const x = random() * 1024;
    const height = 8 + random() ** 2 * 140;
    const stain = c.createLinearGradient(0, 0, 0, height);
    stain.addColorStop(0, "rgba(40,36,28,.26)");
    stain.addColorStop(1, "rgba(40,36,28,0)");
    c.fillStyle = stain;
    c.fillRect(x, 0, 1 + random() ** 2 * 6, height);
  }
  // Grime collects in the lee of the pelmet and runs down from the glazing.
  const cap = c.createLinearGradient(0, 0, 0, 27);
  cap.addColorStop(0, "rgba(16,18,19,.67)");
  cap.addColorStop(1, "rgba(16,18,19,0)");
  c.fillStyle = cap;
  c.fillRect(0, 0, 1024, 27);
  const runoff = mulberry32(SITE_SEED + 1850 + Number(number));
  for (let pane = 0; pane < 18; pane++) {
    const x = ((pane + 0.5) * 1024) / 18;
    for (let j = 0; j < 16; j++) {
      const fall = 9 + runoff() ** 2 * 118;
      const stain = c.createLinearGradient(0, 68, 0, 68 + fall);
      stain.addColorStop(0, "rgba(42,32,23,.29)");
      stain.addColorStop(1, "rgba(42,32,23,0)");
      c.fillStyle = stain;
      const offset = (j % 2 ? 1 : -1) * (23 - runoff() ** 2 * 20);
      c.fillRect(x + offset, 68, 0.35 + runoff() * 1.5, fall);
    }
  }
  const wear = mulberry32(SITE_SEED + 1801 + Number(number));
  for (let line = 0; line <= 30; line++) {
    const x = (line * 1024) / 30;
    // Occlusion on the edge of the rail, with iron oxide and water tracks
    // spreading out at the bottom of the seam.
    const shadow = c.createLinearGradient(x - 6, 0, x + 5, 0);
    shadow.addColorStop(0, "#151d1900");
    shadow.addColorStop(0.47, "#151d1991");
    shadow.addColorStop(1, "#151d1900");
    c.fillStyle = shadow;
    c.fillRect(x - 6, 0, 11, 256);
    for (let drip = 0; drip < 17; drip++) {
      const y = drip < 10 ? 228 : 74 + wear() * 146;
      const length = 5 + wear() ** 3 * 59;
      const rust = c.createLinearGradient(0, y, 0, y + length);
      rust.addColorStop(0, "#5b281694");
      rust.addColorStop(1, "#b65c2c00");
      c.fillStyle = rust;
      c.fillRect(x + (wear() - 0.5) * 11, y, 0.4 + wear() * 1.35, length);
    }
  }
  for (let i = 0; i < 3400; i++) {
    c.fillStyle = i % 3 ? "#31332b59" : "#bea67f40";
    c.fillRect(wear() * 1024, 187 + wear() * 48, 0.2 + wear() * 1.8, 0.3 + wear() * 0.8);
  }
  const dust = c.createLinearGradient(0, 189, 0, 256);
  dust.addColorStop(0, "rgba(168,151,122,0)");
  dust.addColorStop(1, "rgba(168,151,122,.57)");
  c.fillStyle = dust;
  c.fillRect(0, 189, 1024, 67);
  c.fillStyle = "#483e31";
  for (let i = 0; i < 2100; i++) {
    c.globalAlpha = 0.15 + random() * 0.36;
    c.fillRect(
      random() * 1024,
      256 * (1 - random() ** 2),
      0.5 + random() * 3,
      0.5 + random() * 1.3,
    );
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
