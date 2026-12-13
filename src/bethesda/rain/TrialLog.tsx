import { useState } from "react";
import study from "../../../docs/benchmarks/rain-screen/results.json";
import {
  LOCATION_LABELS,
  SCENARIO_LABELS,
  METRIC_LABELS,
  type MetricId,
  type ScenarioId,
  type LocationId,
} from "./contracts";

const displayDelta = (d: number | null) =>
  d === null ? "unknown" : Number(d.toFixed(2));
const sequence = study.enhanced.rows;
const trials = sequence.filter((row) => row.screen !== null);
const result = (x: boolean | null) =>
  x === null ? "unknown" : x ? "response" : "no response";

/** The published fixture is distinct from the operator's own record. */
export default function TrialLog() {
  const [index, setIndex] = useState(0);
  const current = trials[index]!;
  const screen = current.screen;
  const next = sequence[current.position];
  const pilot = sequence.find((row) => row.record === screen.source)!;
  const title = (row: (typeof sequence)[number]) =>
    SCENARIO_LABELS[row.scenario as ScenarioId] +
    " · " +
    LOCATION_LABELS[row.location as LocationId];
  return (
    <section
      className="mt-4 border-l-2 border-amber-200/50 pl-3"
      aria-label="Recorded scripted comparison"
      data-trial-log=""
    >
      <h4 className="font-semibold text-amber-100">From pilot to replication</h4>
      <p>
        Separate scripted study · Bethesda simulation · {study.commit.slice(0, 12)}. These
        measurements belong to the study.
      </p>
      <label className="my-3 block">
        Held-out experiment
        <select
          className="mt-1 block min-h-10 w-full min-w-0 rounded border border-slate-400 bg-slate-950 p-1 text-white"
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {trials.map((row, i) => (
            <option key={row.design} value={i}>
              {row.position}. {title(row)}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite" aria-atomic="true">
        <strong>{title(current)}</strong>
        <p>
          Pilot {pilot.position} · {pilot.verdict.replaceAll("_", " ")}. {screen.reason}
        </p>
        <p className="mt-2 text-teal-100">
          Frozen before run {current.position} · <code>{screen.digest.slice(0, 12)}</code>
        </p>
        {screen.observed.map((p, i) => (
          <div key={p.metric} className="my-2 border-t border-slate-500/50 pt-2">
            <strong>
              {METRIC_LABELS[p.metric as MetricId]} · +{p.time} · floor {p.threshold}
            </strong>
            <p>
              Pilot Δ (rounded) {screen.pilot[i]!.deltas.map(displayDelta).join(" / ")}
            </p>
            <p>Held-out Δ (rounded) {p.deltas.map(displayDelta).join(" / ")}</p>
          </div>
        ))}
        <p className="mt-2">
          Profiles at the selected ticks only ·{" "}
          {screen.profiles.map(([r, status]) => r + " " + status).join(" · ")}
        </p>
        <ul className="my-2">
          {screen.pairs.map((p) => (
            <li className="py-1" key={p.seed}>
              Seed {p.seed} · primary {result(p.baseline)}, screen {result(p.enhanced)},
              sustained reference {result(p.truth)}
            </li>
          ))}
        </ul>
        <p>
          Registry verdict · {current.verdict.replaceAll("_", " ")}. The two-read screen
          cannot change it.
        </p>
        <p className="mt-2 text-amber-100">{screen.next}</p>
        {screen.contenders.length > 0 && (
          <p>
            Other candidates at selection ·{" "}
            {screen.contenders.map((row) => row[0]).join(", ")}
          </p>
        )}
        <p>
          Next in the trace ·{" "}
          {next ? title(next) + " (" + next.panel + ")" : "session budget exhausted"}
        </p>
        <details className="mt-2">
          <summary className="cursor-pointer">Evidence identifiers</summary>
          <p>Pilot {screen.source}</p>
          <p>Freeze {screen.digest}</p>
          <p>
            {current.registry} · {current.record}
          </p>
          <p>Grid {current.grid}</p>
        </details>
      </div>
    </section>
  );
}
