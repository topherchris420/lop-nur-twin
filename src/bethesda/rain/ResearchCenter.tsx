import { useRef, useState } from "react";
import { CenterToneStudy } from "./CenterToneStudy";
import { CenterPalimpsest } from "./CenterPalimpsest";
import { CenterResonance } from "./CenterResonance";
import { CenterEmergence } from "./CenterEmergence";
import { CenterDiagnostics } from "./CenterDiagnostics";
import { CenterPrototypes } from "./CenterPrototypes";
import "./independentStudies.css";
import "./researchCenter.css";

const programs = [
  {
    title: "Palimpsest",
    field: "Physical comparison",
    question: "Can a plate retain the history of a tone?",
    entry: "Bring a replayed simulation or a blind task.",
    panel: CenterPalimpsest,
  },
  {
    title: "Resonance",
    field: "Forecasting",
    question: "Can DRR warn of a transition on an unfamiliar system?",
    entry: "Commit forecasts before revealing observations.",
    panel: CenterResonance,
  },
  {
    title: "Emergence",
    field: "Team research",
    question: "When does a group correct an individual error?",
    entry: "Compare first readings with the team decision.",
    panel: CenterEmergence,
  },
] as const;
const benches = [
  { title: "What the plate remembers", panel: CenterToneStudy },
  { title: "Research histories & prototypes", panel: CenterPrototypes },
  { title: "Replay diagnostics", panel: CenterDiagnostics },
] as const;

function Mark({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 220 94"
      width="100%"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.25}
    >
      {index === 0
        ? Array.from({ length: 14 }, (_, i) => (
            <ellipse
              key={i}
              cx="110"
              cy="47"
              rx={34 + 2 * i}
              ry={13 + 1.2 * i}
              transform={"rotate(" + (i * 13 - 85) + " 110 47)"}
            />
          ))
        : index === 1
          ? Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                d={
                  "M 14 " +
                  (50 + i * 2) +
                  " C 56 " +
                  (5 + i * 5) +
                  ", 65 " +
                  (88 - i * 4) +
                  ", 96 46 S 128 " +
                  (-23 + i * 12) +
                  ", 151 46 S 182 " +
                  (90 - i * 5) +
                  ", 206 " +
                  (46 - i * 2)
                }
              />
            ))
          : [0, 1, 2, 3].map((k) => (
              <g key={k}>
                {[12, 18, 24, 30].map((radius) => (
                  <circle key={radius} cx={56 + 36 * k} cy={k % 2 ? 57 : 37} r={radius} />
                ))}
              </g>
            ))}
    </svg>
  );
}
export default function ResearchCenter({ studies }: { studies: () => void }) {
  const [index, choose] = useState<number>(),
    [reset, ask] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const active = index === undefined ? null : [...programs, ...benches][index];
  const Panel = active?.panel;
  function navigate(i?: number) {
    ask(false);
    choose(i);
    top.current?.focus({ preventScroll: true });
    top.current?.closest("dialog")?.scrollTo(0, 0);
  }
  return (
    <div className="is-work is-stack er-center">
      <header>
        <h4>R.A.I.N. / Open Studio</h4>
        <h3 ref={top} tabIndex={-1}>
          Center for Experimental Research
        </h3>
        {!active && (
          <p>
            Choose a question, record your prediction and let another operator hold the
            answer. Each study keeps its method and limitations with its results.
          </p>
        )}
      </header>
      {Panel ? (
        <>
          <div className="is-row">
            {reset ? (
              <>
                <p>
                  Leave this bench? Save your files first. Unsaved work will be discarded.
                </p>
                <button onClick={() => navigate()}>Discard and return</button>
                <button onClick={() => ask(false)}>Stay here</button>
              </>
            ) : (
              <button onClick={() => ask(true)}>All programs</button>
            )}
            <small>Local workspace · Human review required</small>
          </div>
          <Panel />
        </>
      ) : (
        <>
          <div className="tone-intro is-row">
            <div>
              <h4>Simulated plate · Four proposals</h4>
              <strong>What the plate remembers</strong>
            </div>
            <button className="is-run" onClick={() => navigate(programs.length)}>
              Open tone studies
            </button>
          </div>
          <div className="er-programs">
            {programs.map((p, i) => (
              <button key={p.title} onClick={() => navigate(i)} data-program={p.title}>
                <span>
                  0{i + 1} / {p.field}
                </span>
                <Mark index={i} />
                <strong>{p.title}</strong>
                <b>{p.question}</b>
                <span>{p.entry}</span>
              </button>
            ))}
          </div>
          <h4>Shared workbenches</h4>
          <div className="er-tools">
            {benches.slice(1).map((b, i) => (
              <button key={b.title} onClick={() => navigate(i + programs.length + 1)}>
                {b.title}
              </button>
            ))}
            <button onClick={studies}>Open independent studies</button>
          </div>
          <p className="is-notice">
            No automatic model calls, measurements or publication. Keep private files in
            separate workspaces. A recorded digest helps detect edits. Independent custody
            and the origin of observations require human verification.
          </p>
        </>
      )}
    </div>
  );
}
