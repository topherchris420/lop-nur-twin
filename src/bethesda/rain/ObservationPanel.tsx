import { DesignLens } from "./DesignLens";
import { useMemo } from "react";
import type { ExperimentRecord } from "./record";
import { observationAudit } from "./observationAudit";

export function ObservationAudit({
  record,
  save,
}: {
  record: ExperimentRecord;
  save: (json: string) => void;
}) {
  const report = useMemo(() => observationAudit(record), [record]);
  if (!report) return <p>Requires a completed run with matched initial states.</p>;
  const { plan, horizons, stableFrom, primaryTiesWithOtherDifferences: ties } = report;
  const full = plan.frontier.at(-1)!;
  const hits = plan.folds.filter((f) => f.result === "seen").length;
  return (
    <details
      className="mt-2 rounded border border-teal-200/25 bg-teal-950/40 p-3 leading-relaxed"
      data-observation-audit=""
    >
      <summary className="cursor-pointer font-semibold text-teal-100">
        Observation audit · {plan.changed.length} of {report.seeds.length} seed pairs
        differ
      </summary>
      <p className="mt-2 text-slate-300">
        Retrospective analysis of replayed samples. A difference of any size in a recorded
        metric counts. It may be unrelated to the hypothesis. All original verdicts stand.
      </p>
      <DesignLens key={record.record_sha256} audit={report} />
      <h4 className="mt-3 font-semibold text-teal-100">
        What could a smaller experiment observe?
      </h4>
      <p>
        One reading compares both arms on one metric at one time across all seeds. The
        shortest schedule that distinguishes each differing pair at least once uses{" "}
        {full.readings.length} of {report.candidates.length} readings. Time is in ticks
        after the intervention.
      </p>
      {ties.length > 0 && (
        <p className="my-1 text-amber-100">
          The primary result tied despite other differences on seeds {ties.join(", ")}.
        </p>
      )}
      {plan.tied.length > 0 && (
        <p>All measured values tied on seeds {plan.tied.join(", ")}.</p>
      )}
      {plan.unresolved.length > 0 && (
        <p>
          Incomplete comparisons with no observed difference on seeds{" "}
          {plan.unresolved.join(", ")}.
        </p>
      )}
      {plan.frontier.slice(1).map(({ readings, count }) => (
        <div className="my-2 border-l-2 border-teal-200/40 pl-3" key={readings.length}>
          <strong>
            {readings.length} {readings.length === 1 ? "reading" : "readings"} · {count}{" "}
            pairs distinguished
          </strong>
          <ul>
            {readings.map((r) => (
              <li key={r.metric + r.time}>
                +{r.time} · {r.metric} · seeds {r.seeds.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      ))}
      {report.seeds.length > 1 && plan.changed.length > 0 && (
        <>
          <h4 className="mt-3 font-semibold text-teal-100">Leave one seed out</h4>
          <p>
            Refitting without each pair caught {hits} of {plan.changed.length} differing
            pairs when tested on the omitted seed. Each row shows the schedule selected
            without that seed.
          </p>
          <ul>
            {plan.folds.map((f) => (
              <li className="mt-1" key={f.seed}>
                <strong>
                  Seed {f.seed} · {f.result}
                </strong>{" "}
                {f.readings.map((r) => "+" + r.time + " " + r.metric).join(" · ")}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-slate-300">
            A missed pair is a reason to keep broader sampling. Test any proposed schedule
            on fresh seeds before adopting it.
          </p>
        </>
      )}
      <h4 className="mt-3 font-semibold text-teal-100">
        Would an earlier cutoff change the result?
      </h4>
      <p>
        The recorded status persists from +{stableFrom} through the end of this run. Each
        row applies the original criteria to a shorter or full observation window. Only
        the last row uses the planned duration.
      </p>
      <table className="my-2 w-full text-left">
        <caption className="sr-only">Sensitivity to observation duration</caption>
        <thead>
          <tr>
            <th scope="col">Ticks</th>
            <th scope="col">Mean Δ ({report.unit})</th>
            <th scope="col">Rule output</th>
          </tr>
        </thead>
        <tbody>
          {horizons.map((h) => (
            <tr
              key={h.elapsed}
              className={h.status === record.run?.status ? "" : "text-amber-100"}
            >
              <th scope="row">+{h.elapsed}</th>
              <td>{h.mean ?? "unknown"}</td>
              <td>{h.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button
        className="rounded border border-teal-200/40 px-3 py-2"
        onClick={() => save(JSON.stringify(report))}
      >
        Export observation audit
      </button>
    </details>
  );
}
