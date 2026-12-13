import { useMemo } from "react";
import type { Point, Scan, Site } from "./probes";

const mint = "#7ae4cb",
  orange = "#ff9658",
  red = "#ff6784";
const swatch = (s: Scan["stations"][number]) =>
  !s.result ? "#b3bfbf" : s.result.sweepError ? red : s.result.rayError ? orange : mint;

// Oblique projection of just the test section. The depth is diagrammatic.
// Fit the wall ring first so the cursor has room on even the longest face.
function drawing(site: Site, run: Scan) {
  const rotate = ({ x, z }: Point) => ({
    x: 0.8 * x - 0.6 * z,
    y: (0.6 * x + 0.8 * z) * 0.66,
  });
  const corners = site.ring.map(rotate);
  const x = corners.map((p) => p.x),
    y = corners.map((p) => p.y);
  const x0 = Math.min(...x),
    x1 = Math.max(...x),
    y0 = Math.min(...y),
    y1 = Math.max(...y);
  const scale = Math.min(460 / (x1 - x0), 242 / (y1 - y0));
  const project = ({ x, y }: { x: number; y: number }) => ({
    x: 320 + (x - (x0 + x1) / 2) * scale,
    y: 161 + (y - (y0 + y1) / 2) * scale,
  });
  const points = corners.map(project);
  const line = points.map((p) => p.x + "," + p.y).join(" ");
  const dots = run.stations.map(({ edge, u }) => {
    const a = points[edge]!,
      b = points[edge + 1]!;
    return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
  });
  return { points, line, dots };
}

export function Plate({
  site,
  run,
  index,
  onPick,
}: {
  site: Site;
  run: Scan;
  index: number;
  onPick: (i: number) => void;
}) {
  const { points, line, dots } = useMemo(() => drawing(site, run), [site, run]);
  const pick = dots[index]!,
    selected = run.stations[index]!,
    a = points[selected.edge]!,
    b = points[selected.edge + 1]!;
  const side = pick.x < 320 ? -1 : 1;
  const dx = pick.x + side * 42,
    dy = pick.y + (pick.y > 150 ? -32 : 32);
  return (
    <svg
      className="cl-plate"
      viewBox="0 0 640 370"
      aria-hidden="true"
      onPointerUp={(e) => {
        const ctm = e.currentTarget.getScreenCTM();
        if (!ctm) return;
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
        let nearest = -1,
          distance = 22;
        dots.forEach((d, i) => {
          const r = Math.hypot(d.x - p.x, d.y - p.y);
          if (r < distance) {
            nearest = i;
            distance = r;
          }
        });
        if (nearest >= 0) onPick(nearest);
      }}
    >
      <defs>
        <pattern
          id="cl-grid"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
          patternTransform="matrix(.8 .396 -.6 .528 320 180)"
        >
          <path d="M0 32V0H32" stroke="#386065" strokeWidth="1.3" fill="none" />
          <circle r="2" fill="#527577" />
        </pattern>
        <pattern
          id="cl-hatch"
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(30)"
        >
          <path d="M0 0V6" stroke="#7be8da" opacity=".18" strokeWidth="1.6" />
        </pattern>
        <linearGradient id="cl-cut" x2="0" y2="1">
          <stop stopColor="#2c6768" />
          <stop offset="1" stopColor="#122e36" />
        </linearGradient>
      </defs>
      <rect width="640" height="370" fill="url(#cl-grid)" />
      <g stroke="#81afb2" strokeWidth="1.1" fill="none">
        <path d="M15 30V15H30 M610 15H625V30 M15 340V355H30 M610 355H625V340" />
        <polygon
          transform="translate(0 73)"
          points={line}
          strokeDasharray="4 5"
          opacity=".55"
        />
      </g>
      <g fill="url(#cl-cut)" stroke="#69aeac" strokeLinejoin="round">
        {points.slice(1).map((p, i) => {
          const q = points[i]!;
          return (
            <path key={i} d={`M${q.x} ${q.y}L${p.x} ${p.y}v52L${q.x} ${q.y + 52}Z`} />
          );
        })}
      </g>
      {dots.map((p, i) => (
        <path
          key={i}
          d={`M${p.x} ${p.y}v52`}
          stroke={swatch(run.stations[i]!)}
          opacity={run.stations[i]!.result?.rayError ? ".56" : ".16"}
        />
      ))}
      <polygon
        points={line}
        fill="#11373b"
        stroke={mint}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <polygon points={line} fill="url(#cl-hatch)" />
      <path
        d={`M${a.x} ${a.y}L${b.x} ${b.y}`}
        stroke="#fffadd"
        strokeWidth="7"
        opacity=".35"
      />
      {dots.map(({ x, y }, i) => {
        const s = run.stations[i]!;
        return s.result && !s.result.rayError && !s.result.sweepError ? (
          <circle key={i} fill={mint} cx={x} cy={y} r="1.65" />
        ) : null;
      })}
      {dots.map(({ x, y }, i) => {
        const s = run.stations[i]!;
        return !s.result || s.result.rayError || s.result.sweepError ? (
          <path
            key={i}
            d={`M${x} ${y - 4}l4 4-4 4-4-4Z`}
            stroke="#102125"
            strokeWidth=".8"
            fill={swatch(s)}
          />
        ) : null;
      })}
      <g stroke="#fffae7" fill="none" strokeWidth="1.5">
        <circle cx={pick.x} cy={pick.y} r="10" />
        <path d={`M${pick.x} ${pick.y} L${dx} ${dy}h${side * 8}`} />
      </g>
      <rect
        x={side === 1 ? dx : dx - 48}
        y={dy - 12}
        rx="2"
        width="48"
        height="24"
        fill="#fffae7"
      />
      <text
        x={dx + side * 24}
        y={dy + 5}
        fill="#102327"
        fontWeight="bold"
        fontFamily="monospace"
        fontSize="15"
        textAnchor="middle"
      >
        {String(index + 1).padStart(3, "0")}
      </text>
    </svg>
  );
}
