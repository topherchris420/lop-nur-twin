import { memo } from "react";
import archive from "virtual:echo-archive";
import { closeThrough, project, trace } from "./track";

const { detail, overview, samples, exit, gap } = archive;
const wideLine = trace(archive, overview);
const closeLine = trace(archive, detail);
const lastClose = closeThrough(archive);

/** Static layers never change between observations in the same frame. */
const Base = memo(function Base({ frame: f }: { frame: typeof detail }) {
  return (
    <>
      <defs>
        <pattern id="fg-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M0 40V0H40" stroke="#a1c9c7" opacity=".16" fill="none" />
          <path d="M0 4V0H4" stroke="#aedbd1" opacity=".45" fill="none" />
        </pattern>
        <pattern
          id="fg-hatch"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(32)"
        >
          <rect width="7" height="7" fill="#493932" />
          <path d="M0 0V7" stroke="#ff996a" opacity=".6" strokeWidth="2" />
        </pattern>
      </defs>
      <rect width="600" height="480" fill="#10262a" />
      <g fill="none" strokeLinejoin="round">
        <path d={f.roads} stroke="#385357" strokeWidth="8" />
        <path d={f.roads} stroke="#203b40" strokeWidth="6" />
        <path d={f.paths} stroke="#486567" strokeDasharray="2 3" />
      </g>
      <path
        d={f.blocks}
        fill="#294449"
        fillRule="evenodd"
        stroke="#60797b"
        strokeWidth=".8"
      />
      <rect width="600" height="480" fill="url(#fg-grid)" />
      <path
        d={f.solid}
        fill="url(#fg-hatch)"
        stroke="#ffa378"
        strokeWidth="1.6"
        fillRule="evenodd"
      />
      <g fill="#e9eedf" fontFamily="monospace" fontSize="16">
        <path d="M565 20l-8 22 8-5 8 5Z" />
        <text x="565" y="60" textAnchor="middle">
          N
        </text>
        <text x="25" y="442">
          {f.bar} m
        </text>
        <path
          d={`M25 450v5h${f.bar * f.scale}v-5`}
          fill="none"
          stroke="#e9eedf"
          strokeWidth="2"
        />
      </g>
    </>
  );
});

export function ExitMap({ index }: { index: number }) {
  const close = index <= lastClose;
  const frame = close ? detail : overview;
  const line = close ? closeLine : wideLine;
  const point = project(frame, samples[index]!);
  const door = project(frame, samples[exit]!);
  const missing = project(frame, samples[gap - 1]!);
  return (
    <svg className="fg-map" viewBox="0 0 600 480" aria-hidden="true">
      <Base frame={frame} />
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path
          d={line.slice(0, Math.min(index, exit) + 1).join("")}
          stroke="#ffc286"
          strokeWidth={close ? 1.75 : 2.5}
        />
        {index > exit && (
          <path
            d={"M" + line[exit]!.slice(1) + line.slice(exit + 1, index + 1).join("")}
            stroke="#69ebcc"
            strokeWidth={close ? 1.9 : 2.45}
          />
        )}
        {index >= gap &&
          [missing, project(frame, samples[gap]!)].map((p, i) => (
            <path
              key={i}
              d={`M${p.x - 5} ${p.y - 5}h10v10h-10Z`}
              stroke="#f6f2df"
              strokeWidth="2"
            />
          ))}
        {index >= exit && (
          <circle cx={door.x} cy={door.y} r="7" stroke="#ff966c" strokeWidth="3" />
        )}
      </g>
      {!close && (
        <g transform={`translate(${door.x},${door.y})`}>
          <path d="M10 0h24" stroke="#ffad79" strokeWidth="2" />
          <text x="40" y="6" fontSize="19" fontWeight="bold" fill="#ffb888">
            Exit
          </text>
        </g>
      )}
      {index === samples.length - 1 && (
        <g transform={`translate(${point.x},${point.y})`}>
          <path d="M-20 0h-25" stroke="#ffb888" strokeWidth="2" />
          <rect x="-153" y="-18" width="108" height="36" fill="#10262a" />
          <text
            x="-55"
            y="6"
            fontSize="18"
            textAnchor="end"
            fontWeight="bold"
            fill="#fff6df"
          >
            First meal
          </text>
        </g>
      )}
      <g transform={`translate(${point.x},${point.y})`}>
        <circle r="19" fill="#ff7c44" fillOpacity=".19" stroke="#ffc499" />
        <circle r="8" fill="#ff713d" stroke="#fff5d8" strokeWidth="3" />
      </g>
    </svg>
  );
}
