import { mulberry32 } from "../../lib/noise";
const side = 1080,
  mid = side / 2,
  radius = 458;
type Ink = CanvasRenderingContext2D;
function circle(c: Ink, r: number) {
  c.beginPath();
  c.arc(mid, mid, r, 0, 2 * Math.PI);
}
function brass(c: Ink) {
  const metal = c.createConicGradient(0, mid, mid);
  [
    "#81623a",
    "#fbe6a4",
    "#88623e",
    "#452f20",
    "#ca9756",
    "#fff2ba",
    "#896133",
    "#3d2d20",
    "#81623a",
  ].forEach((color, i) => metal.addColorStop(i / 8, color));
  return metal;
}
function engraving() {
  const bg = document.createElement("canvas");
  bg.width = bg.height = side;
  const c = bg.getContext("2d")!;
  const rng = mulberry32(801);
  const metal = brass(c);
  c.strokeStyle = metal;
  for (const [r, weight] of [
    [466, 10],
    [477, 1.6],
    [480, 0.8],
    [523, 1],
  ] as const) {
    c.lineWidth = weight;
    circle(c, r);
    c.stroke();
  }
  for (let i = 0; i < 240; i++) {
    const a = (i * Math.PI) / 120,
      x = Math.cos(a),
      y = Math.sin(a);
    const end = i % 20 === 0 ? 519 : i % 5 === 0 ? 506 : 496;
    c.lineWidth = i % 5 === 0 ? 2 : 1;
    c.beginPath();
    c.moveTo(mid + x * 488, mid + y * 488);
    c.lineTo(mid + x * end, mid + y * end);
    c.stroke();
  }
  circle(c, 462);
  const patina = c.createRadialGradient(375, 315, 10, mid, mid, 465);
  ["#51452e", "#363427", "#202521", "#111d1d", "#071515"].forEach((color, i) =>
    patina.addColorStop(i / 4, color),
  );
  c.fillStyle = patina;
  c.fill();
  c.save();
  c.clip();
  c.globalAlpha = 0.085;
  c.fillStyle = metal;
  c.fillRect(0, 0, side, side);
  c.globalAlpha = 1;
  const pixels = c.getImageData(0, 0, side, side);
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i + 3]) continue;
    const n = 16 * (rng() - 0.5);
    for (let k = i; k < i + 3; k++) pixels.data[k] = pixels.data[k]! + n;
  }
  c.putImageData(pixels, 0, 0);
  for (let i = 0; i < 380; i++) {
    c.strokeStyle = i % 2 ? "#e7c68712" : "#00000021";
    c.lineWidth = 0.25 + rng() * 0.85;
    circle(c, 460 * rng());
    c.stroke();
  }
  c.restore();
  return bg;
}
export type Layer = "Sand" | "Reconstructed" | "Imagined";
export function platePainter(canvas: HTMLCanvasElement) {
  const c = canvas.getContext("2d");
  if (!c) return () => {};
  canvas.width = canvas.height = side;
  const bg = engraving();
  const metal = brass(c);
  function grain(
    xy: Float64Array,
    color: string,
    size: number,
    offset: number,
    stride = 2,
  ) {
    c!.fillStyle = color;
    for (let i = 0; i < xy.length; i += stride) {
      c!.fillRect(mid + radius * xy[i]!, mid + radius * xy[i + 1]! + offset, size, size);
    }
  }
  return (xy: Float64Array, previous: Float64Array, layer: Layer) => {
    c.clearRect(0, 0, side, side);
    c.drawImage(bg, 0, 0);
    if (layer === "Reconstructed") grain(previous, "#6de6eaad", 2.4, 0);
    if (layer === "Imagined") {
      c.save();
      c.translate(mid, mid);
      c.globalCompositeOperation = "screen";
      for (let n = 0; n < 6; n++) {
        c.rotate(Math.PI / 3);
        c.beginPath();
        for (let i = 0; i < xy.length; i += 24) {
          c.moveTo(radius * previous[i]!, radius * previous[i + 1]!);
          c.lineTo(radius * xy[i]!, radius * xy[i + 1]!);
        }
        c.strokeStyle = "#7ce0cf4a";
        c.lineWidth = 1;
        c.stroke();
      }
      c.restore();
    }
    grain(xy, "#040d0dcc", 3.1, 2.3);
    grain(xy, "#e6b773d9", 2.5, 0);
    grain(xy, "#fff3ca", 2, 0, 4);
    grain(xy, "#fffce9", 3.1, 0, 14);
    circle(c, 19);
    c.fillStyle = "#091410";
    c.fill();
    circle(c, 15);
    c.fillStyle = metal;
    c.fill();
    circle(c, 8);
    c.fillStyle = "#443522";
    c.fill();
    circle(c, 5);
    c.fillStyle = metal;
    c.fill();
  };
}
