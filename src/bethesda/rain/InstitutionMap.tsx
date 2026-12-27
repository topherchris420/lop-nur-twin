import { useId } from "react";
import {
  PERSPECTIVES,
  isPerspective,
  type Perspective,
} from "../../rain/meeting/perspectives";
import { last, type Entry } from "./institution";
import { numberOf, type Team } from "./institutionLab";

const glyphs = {
  James: "#fa8461",
  Jasmine: "#f2bf59",
  Luca: "#8cd4c9",
  Elena: "#ccc5fa",
};

/** Four mathematical printer's marks. Shape and name always accompany colour. */
export function Mark({ name }: { name: Perspective }) {
  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      fill="none"
      stroke="#10343b"
      strokeWidth="1.6"
    >
      <circle cx="40" cy="40" r="39" stroke="none" fill={glyphs[name]} />
      {name === "James" &&
        Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            cx="40"
            cy="40"
            rx="11"
            ry="30"
            transform={"rotate(" + i * 22.5 + " 40 40)"}
          />
        ))}
      {name === "Jasmine" &&
        Array.from({ length: 7 }, (_, i) => (
          <rect
            key={i}
            x={18 + i * 1.85}
            y={18 + i * 1.85}
            width={44 - i * 3.7}
            height={44 - i * 3.7}
            transform={"rotate(" + i * 7.5 + " 40 40)"}
          />
        ))}
      {name === "Luca" &&
        Array.from({ length: 8 }, (_, i) => (
          <ellipse
            key={i}
            cx="40"
            cy={20 + i * 5.6}
            rx={17 + 10 * Math.sin((Math.PI * i) / 7)}
            ry="9"
            transform="rotate(-24 40 40)"
          />
        ))}
      {name === "Elena" &&
        Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={
              "M15 40 Q" +
              (18 + i * 5.5) +
              " -8 40 40 T65 40 Q" +
              (62 - i * 5.5) +
              " 88 40 40 T15 40"
            }
          />
        ))}
    </svg>
  );
}

const positions: Record<Perspective, [number, number]> = {
  James: [130, 78],
  Jasmine: [390, 78],
  Luca: [130, 271],
  Elena: [390, 271],
};
type Line = {
  from: Perspective;
  to: Perspective;
  type: "invite" | "collaboration" | "challenge" | "message";
  seq: number;
};
export function connections(events: Entry[]) {
  const links: Line[] = [];
  for (const { data: d, seq } of events) {
    const from = d.author;
    if (!isPerspective(from)) continue;
    if (d.type === "question" || d.type === "decline")
      links.push({ from, to: d.invite, type: "invite", seq });
    const targets = new Set<Perspective>();
    for (const ref of d.refs) {
      const source = events.find((e) => e.seq === ref)?.data;
      const other = source?.author;
      if (!isPerspective(other) || other === from || targets.has(other)) continue;
      targets.add(other);
      links.push({
        from,
        to: other,
        type:
          d.type === "critique"
            ? "challenge"
            : d.type === "join" && source?.type === "question"
              ? "collaboration"
              : "message",
        seq,
      });
    }
    if (d.type === "salon" && d.curator !== from && !targets.has(d.curator))
      links.push({ from, to: d.curator, type: "collaboration", seq });
  }
  return links;
}

// Bend around the nameplates on vertical links. A mid-path arrowhead
// remains visible even when one node sits over the end of another edge.
function route({ from, to }: Line, offset: number) {
  const [x, y] = positions[from],
    [u, v] = positions[to];
  const bend = x === u ? (x < 260 ? -166 : 166) : 0;
  const rise = y === v ? (y < 170 ? -66 : -90) : 0;
  const cx = (x + u) / 2 + bend + (x === u ? offset : 0);
  const cy = (y + v) / 2 + rise + (x !== u ? offset : 0);
  const a = [(x + cx) / 2, (y + cy) / 2],
    b = [(u + cx) / 2, (v + cy) / 2];
  return (
    "M" +
    x +
    " " +
    y +
    " Q" +
    a.join(" ") +
    " " +
    [(x + 2 * cx + u) / 4, (y + 2 * cy + v) / 4].join(" ") +
    " Q" +
    b.join(" ") +
    " " +
    u +
    " " +
    v
  );
}
const ink = {
  invite: "#f5c675",
  collaboration: "#fff2d8",
  message: "#8bd6d1",
  challenge: "#ff8e70",
};
const labels = {
  invite: "Invitation",
  collaboration: "Collaboration",
  message: "Reply",
  challenge: "Dissent",
};
export function InstitutionMap({
  team,
  events,
  round,
  selected,
  select,
  preview = false,
  ended = false,
  seek,
}: {
  team: Team;
  events: Entry[];
  round: number;
  selected: Perspective | null;
  select: (name: Perspective) => void;
  preview?: boolean;
  ended?: boolean;
  seek?: (n: number) => void;
}) {
  const id = useId().replaceAll(":", "");
  const join = last(events, "join"),
    decline = last(events, "decline");
  const partner = join?.data.partner ?? (decline ? team.reserve : team.invited);
  const roles = (name: Perspective) =>
    name === team.lead
      ? "Initiator"
      : name === team.reviewer
        ? "Examiner"
        : name === partner
          ? join
            ? "Co-designer"
            : preview
              ? "Proposed pair"
              : "Invited"
          : "Critic";
  const links: Line[] = preview
    ? [{ from: team.lead, to: team.invited, type: "invite", seq: 0 }]
    : connections(events);
  const visible = links.filter(
    (l) => !selected || l.from === selected || l.to === selected,
  );
  return (
    <div className="io-map">
      <div className="io-blueprint">
        <div className="io-map-key">
          <b>
            {preview ? "Proposed roles" : ended ? "Disbanded group" : "Working group"}{" "}
            {numberOf(round)}
          </b>
          <span>{preview ? "Select an initiator" : "Select a seat"}</span>
        </div>
        <div className="io-diagram" role="group" aria-label="Institutional map">
          <svg viewBox="0 0 520 360" aria-hidden="true" fill="none" className="io-chart">
            <defs>
              {Object.entries(ink).map(([type, color]) => (
                <marker
                  id={id + type}
                  key={type}
                  markerWidth="9"
                  markerHeight="9"
                  refX="4.5"
                  refY="4.5"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M0 0L9 4.5L0 9Z" fill={color} />
                </marker>
              ))}
            </defs>
            <g stroke="#9cc9c6" strokeWidth=".8" opacity=".32">
              {Array.from({ length: 7 }, (_, i) => (
                <ellipse
                  key={i}
                  cx="260"
                  cy="170"
                  rx={166 + i * 9}
                  ry={68 + i * 8}
                  transform={"rotate(" + (i * 12 - 36) + " 260 170)"}
                />
              ))}
              <circle cx="260" cy="171" r="136" strokeDasharray="2 6" />
              <path d="M0 171H520M260 0V360M8 5H24M16 -3V13M496 5H512M504 -3V13M8 352H24M16 344V360M496 352H512M504 344V360" />
            </g>
            {links.map((l, i) => {
              const offset = links
                .slice(0, i)
                .filter(
                  (p) =>
                    (p.from === l.from && p.to === l.to) ||
                    (p.from === l.to && p.to === l.from),
                ).length;
              return (
                <path
                  key={i}
                  d={route(l, offset * 24)}
                  stroke={ink[l.type]}
                  strokeWidth={l.type === "collaboration" ? 3 : 1.9}
                  strokeDasharray={
                    l.type === "invite"
                      ? "6 6"
                      : l.type === "challenge"
                        ? "3 3"
                        : undefined
                  }
                  markerMid={"url(#" + id + l.type + ")"}
                  opacity={visible.includes(l) ? 1 : 0.12}
                />
              );
            })}
          </svg>
          {PERSPECTIVES.map((name) => (
            <button
              key={name}
              className="io-person"
              data-person={name}
              aria-pressed={name === selected}
              onClick={() => select(name)}
            >
              <Mark name={name} />
              <b>{name}</b>
              <span>{roles(name)}</span>
            </button>
          ))}
        </div>
        <div className="io-legend">
          {Object.entries(labels).map(([type, label]) => (
            <span key={type} data-line={type}>
              {label}
            </span>
          ))}
        </div>
      </div>
      {!preview && (
        <details>
          <summary>
            {selected ? selected + " · " : ""}
            {visible.length} communication links
          </summary>
          {visible.length === 0 && <p>No exchanges yet.</p>}
          {visible.map((l, i) => (
            <button key={i} className="io-line" onClick={() => seek?.(l.seq)}>
              #{l.seq} · {l.from} → {l.to} · {labels[l.type]}
            </button>
          ))}
        </details>
      )}
    </div>
  );
}
