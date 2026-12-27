import { useState } from "react";
import {
  compareHistories,
  histories,
  initialDesign,
  sequences,
  times,
  tones,
  type History,
  type Tone,
} from "./palimpsest";
import { sha256Json } from "../../rain/sha256";

const names = {
  A: "Identical",
  B: "Reversed",
  C: "Constant",
  D: "Silence first",
  E: "Random pair",
};
const label = (v: number) => (v === 0 ? "Silence" : String(v));
const value = (v: number) => v.toFixed(5);
type Measure = "pattern" | "motion";
type Report = ReturnType<typeof compareHistories>;
function Plot({ report }: { report: Report }) {
  const [measure, choose] = useState<Measure>("pattern");
  const [index, inspect] = useState(0);
  const row = report.points[index]![measure];
  const top =
    Math.max(
      0.00001,
      ...report.points.flatMap((p) => [p[measure].within, p[measure].between]),
    ) * 1.08;
  const x = (i: number) => 40 + i * 96;
  const y = (n: number) => 165 - (138 * n) / top;
  const { probe, other, reset, seed } = report.design;
  const digest = sha256Json(report);
  return (
    <section className="pa-results" aria-label="Simulation results">
      <div className="pa-line">
        <span className="pa-label">
          A × {other} / Seed {seed} / {probe} Hz / {reset ? "Reset" : "Carried"}
        </span>
        <div className="pa-layers" role="group" aria-label="Comparison measure">
          <button aria-pressed={measure === "pattern"} onClick={() => choose("pattern")}>
            Pattern
          </button>
          <button aria-pressed={measure === "motion"} onClick={() => choose("motion")}>
            Probe motion
          </button>
        </div>
      </div>
      <h4>
        {measure === "pattern"
          ? "Does the trace persist?"
          : "Does the next note move grains differently?"}
      </h4>
      <p>
        {measure === "pattern"
          ? "Compare grain positions during the final 440 Hz tone."
          : "Compare displacement vectors during a separate 5 s, " +
            probe +
            " Hz probe from each snapshot."}
      </p>
      <svg
        className="pa-graph"
        viewBox="0 0 560 205"
        role="img"
        aria-label="Distances over six observation times. Rounded values follow in the table."
      >
        {[0, 0.5, 1].map((r) => (
          <path key={r} d={`M16 ${y(top * r)}H544`} stroke="#354846" />
        ))}
        <path d={`M${x(index)} 15V170`} stroke="#829795" strokeDasharray="2 5" />
        {(["between", "within"] as const).map((key, k) => (
          <g key={key} stroke={k ? "#82d9cf" : "#f5cc81"} fill="none">
            <polyline
              strokeWidth="2.6"
              strokeDasharray={k ? "8 5" : undefined}
              points={report.points
                .map((p, i) => x(i) + "," + y(p[measure][key]))
                .join(" ")}
            />
            {report.points.map((p, i) => (
              <circle
                key={p.seconds}
                cx={x(i)}
                cy={y(p[measure][key])}
                r={i === index ? 6 : 3}
                strokeWidth={2}
                fill="#112525"
              />
            ))}
          </g>
        ))}
        {times.map((t, i) => (
          <text key={t} x={x(i)} y="194" textAnchor="middle" fill="#dce1d7" fontSize="15">
            {t} s
          </text>
        ))}
      </svg>
      <div className="pa-ticks" role="group" aria-label="Observation time">
        {times.map((t, i) => (
          <button key={t} aria-pressed={i === index} onClick={() => inspect(i)}>
            {t} s
          </button>
        ))}
      </div>
      <div className="pa-values" aria-live="polite">
        <span>
          Between · solid<b>{value(row.between)}</b>
        </span>
        <span>
          Within · dashed<b>{value(row.within)}</b>
        </span>
        <span>
          Excess at {times[index]} s<b>{value(row.excess)}</b>
        </span>
      </div>
      <p>
        {row.excess === 0
          ? "No excess in this simulation."
          : row.excess < 0
            ? "Within-history variation is larger here."
            : "The simulated groups differ more across histories than within them."}{" "}
        This contrast cannot establish physical memory or reliable decoding.
      </p>
      <details>
        <summary>Distances in plate radii · all times</summary>
        <table>
          <thead>
            <tr>
              {["Time", "Between", "Within", "Excess"].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.points.map((p) => (
              <tr key={p.seconds}>
                <th>{p.seconds} s</th>
                <td>{value(p[measure].between)}</td>
                <td>{value(p[measure].within)}</td>
                <td>{value(p[measure].excess)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <details>
        <summary>Copy reproducible record · JSON</summary>
        <p>SHA-256 of the canonical report</p>
        <code>{digest}</code>
        <textarea
          readOnly
          aria-label="Simulation JSON"
          onFocus={(e) => e.target.select()}
          value={JSON.stringify({ digest, report }, null, 2)}
        />
      </details>
    </section>
  );
}
export function PalimpsestExperiment() {
  const [seed, setSeed] = useState(String(initialDesign.seed));
  const [other, setOther] = useState<History>(initialDesign.other);
  const [reset, erase] = useState(false);
  const [probe, tune] = useState<Tone>(initialDesign.probe);
  const [reports, save] = useState<Report[]>([]);
  const [selected, select] = useState(0);
  const [error, warn] = useState("");
  const valid = /^[1-9][0-9]{0,5}$/.test(seed);
  const scores = sequences(valid ? Number(seed) : 1);
  const report = reports[selected];
  const saved = report?.design;
  const changed =
    saved &&
    (saved.seed !== Number(seed) ||
      saved.reset !== reset ||
      saved.other !== other ||
      saved.probe !== probe);
  function run() {
    if (!valid) return;
    try {
      const design = { seed: Number(seed), reset, other, probe };
      const result = compareHistories(design);
      save([result, ...reports].slice(0, 8));
      select(0);
      warn("");
    } catch {
      warn("Calculation failed. No new result was recorded.");
    }
  }
  return (
    <div className="pa-lab">
      <section>
        <span className="pa-label">Protocol / Simulation</span>
        <h4>
          Same last note.
          <br />
          Different past?
        </h4>
        <p>
          Run six matched scatters. Each opening tone lasts five simulated seconds. Both
          histories end on 440 Hz.
        </p>
        <label>
          Compare with A · 220 → 330 → 440 Hz
          <select value={other} onChange={(e) => setOther(e.target.value as History)}>
            {histories.map((k) => (
              <option key={k} value={k}>
                {k} · {names[k]}
              </option>
            ))}
          </select>
        </label>
        <p className="pa-score">
          {other} &nbsp;{" "}
          {other === "E" && !valid
            ? "Enter a valid seed"
            : [...scores[other], 440].map(label).join(" → ") + " Hz"}
        </p>
        <div className="pa-fields">
          <label>
            Scatter seed
            <input
              value={seed}
              inputMode="numeric"
              maxLength={6}
              aria-invalid={!valid}
              onChange={(e) => setSeed(e.target.value)}
            />
          </label>
          <label>
            Probe
            <select value={probe} onChange={(e) => tune(Number(e.target.value) as Tone)}>
              {tones.map((t) => (
                <option key={t} value={t}>
                  {t} Hz
                </option>
              ))}
            </select>
          </label>
        </div>
        {!valid && <p role="alert">Enter 1 to 999999, without leading zeros.</p>}
        <label className="pa-check">
          <input
            type="checkbox"
            checked={reset}
            onChange={(e) => erase(e.target.checked)}
          />{" "}
          Restore the initial scatter before 440 Hz
        </label>
        <button className="pa-main" disabled={!valid} onClick={run}>
          Run comparison →
        </button>
        <span className="pa-runstate" role="status">
          {error ||
            (report
              ? "Showing saved run " +
                (selected + 1) +
                " · " +
                reports.length +
                " of 8 slots used" +
                (changed ? ". Controls differ from this saved run." : "")
              : "No calculation yet.")}
        </span>
        {!!reports.length && (
          <label>
            Recent runs · newest first
            <select value={selected} onChange={(e) => select(Number(e.target.value))}>
              {reports.map(({ design: d }, i) => (
                <option key={i} value={i}>
                  #{i + 1} · A/{d.other} · {d.seed} · {d.probe} Hz ·{" "}
                  {d.reset ? "Reset" : "Carried"}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>
      <div>
        {report ? (
          <Plot report={report} key={sha256Json(report)} />
        ) : (
          <section className="pa-guide">
            <span className="pa-label">Luca / Turn 02</span>
            <blockquote>“I would like to know when it forgets.”</blockquote>
            <p>
              Start with the reversed sequence. Then repeat with the reset box checked.
              Look at the pattern and the movement caused by the next note.
            </p>
            <p>
              For a second control, compare A with itself. Identical preparations should
              produce zero excess.
            </p>
          </section>
        )}
        <details>
          <summary>How the simulation works</summary>
          <p>
            A circular field pulls grains toward its zero lines. The three tones select
            invented shapes. This is a numerical illustration without calibrated plate
            dynamics, friction, collisions or camera data. History enters through grain
            positions alone.
          </p>
          <p>
            Six consecutive seeds give 512 grains each. At each time, project positions or
            probe displacements onto eight axes and average sorted absolute differences.
            This approximates sliced Wasserstein distance. Compare all 30 cross-history
            pairs with different starts to 15 pairs within each group. Excess is the
            difference of the two means. Pairs share trials.
          </p>
          <p>
            Times have equal spacing on the chart. Probe branches never feed back. E uses
            one seeded pair with replacement, which may duplicate another condition. The
            eight latest reports stay in this open studio. The instrument’s visitor
            history never enters an experiment.
          </p>
        </details>
      </div>
    </div>
  );
}
