import { useMemo, useState } from "react";
import {
  drives,
  episode,
  evidence,
  exposure,
  fast,
  inspectPeaks,
  registered,
  slow,
} from "./commons";
import { RecordDetail } from "./StudioReplay";
import type { Reading, Snapshot } from "./studioProtocol";

const two = (i: number) => String(i).padStart(2, "0");

export function Plate({ reading }: { reading?: Reading }) {
  const [xy, project] = useState(false);
  const a = reading?.runs[0]?.omega ?? fast,
    b = reading?.runs[1]?.omega ?? slow;
  const [seconds, set] = useState(110);
  const { path, phase } = useMemo(() => exposure(seconds, a, b, xy), [seconds, a, b, xy]);
  return (
    <figure className="rc-plate">
      <figcaption>
        <b>Fig. 01</b> Two pens, one trace <span>{xy ? "Plate B" : "Plate A"}</span>
      </figcaption>
      <svg
        viewBox="0 0 400 378"
        role="img"
        aria-label={
          (xy ? "Crossed axes at " : "Sum of two rotating unit vectors at ") +
          seconds +
          " seconds. Phase difference " +
          phase.toFixed(3) +
          " radians."
        }
      >
        <g fill="none" stroke="currentColor" strokeWidth=".6" opacity=".6">
          {[43, 86, 129, 172].map((r) => (
            <circle
              key={r}
              cx="200"
              cy="190"
              r={r}
              strokeDasharray={r === 172 ? "" : "2 4"}
            />
          ))}
          <path d="M9 190H391 M200 5V375" />
          {Array.from({ length: 72 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + i * 5 + " 200 190)"}
              d={"M200 14v" + (i % 3 === 0 ? 9 : 4)}
            />
          ))}
        </g>
        <path fill="none" d={path} stroke="currentColor" strokeWidth="1.05" />
        <g fill="var(--red)">
          <circle
            cx={
              200 +
              (xy
                ? 145 * Math.cos(a * seconds)
                : 86 * (Math.cos(a * seconds) + Math.cos(b * seconds)))
            }
            cy={
              190 -
              (xy
                ? 145 * Math.cos(b * seconds)
                : 86 * (Math.sin(a * seconds) + Math.sin(b * seconds)))
            }
            r="4.5"
          />
          <circle cx="200" cy="190" r="2.5" />
        </g>
        <g fontFamily="monospace" fontSize="11" fill="currentColor">
          <text x="6" y="16">
            A / {a.toFixed(4)}
          </text>
          <text x="394" y="16" textAnchor="end">
            B / {b.toFixed(4)}
          </text>
          <text x="6" y="366">
            rad/s
          </text>
          <text x="394" y="366" textAnchor="end">
            Δφ {phase.toFixed(2)} rad
          </text>
        </g>
      </svg>
      <label>
        Exposure{" "}
        <input
          aria-label="Drawing exposure in seconds"
          type="range"
          min="10"
          max="160"
          value={seconds}
          onChange={(e) => set(+e.target.value)}
        />
        <output>{seconds} s</output>
      </label>
      <div className="rc-choose" role="group" aria-label="Drawing method">
        <button aria-pressed={!xy} onClick={() => project(false)}>
          Add the pens
        </button>
        <button aria-pressed={xy} onClick={() => project(true)}>
          Cross the axes
        </button>
      </div>
      <p>
        Host illustration only.{" "}
        {xy
          ? "One drive moves the pen horizontally, the other vertically."
          : "The red tip follows the sum of two rotating pens."}{" "}
        Change the drawing rule while keeping both drive rates fixed.
      </p>
      <RecordDetail
        label="Drawing rule and source runs"
        value={{
          rule: xy
            ? "x = cos(ω₁t), y = cos(ω₂t). Unitless illustration."
            : "z(t) = exp(iω₁t) + exp(iω₂t), t in seconds. No oscillator response or measured displacement.",
          drives: reading ?? drives,
        }}
      />
    </figure>
  );
}

function Grid({
  selected,
  choose,
  tolerance,
}: {
  selected: number;
  choose: (i: number) => void;
  tolerance: number;
}) {
  const { cases } = inspectPeaks(episode.held_out, tolerance);
  const x = (u: number) => 46 + (300 * (u - 0.8)) / 0.24;
  return (
    <figure className="rc-plot">
      <figcaption>
        <b>Fig. 02</b> Peak by system <span>ω / ω₀</span>
      </figcaption>
      <svg
        viewBox="0 0 376 364"
        role="img"
        aria-label="Grid of all twelve systems. Select a numbered system below to inspect exact peak positions."
      >
        {Array.from({ length: 13 }, (_, i) => (
          <g key={i} transform={"translate(" + (46 + 25 * i) + " 0)"}>
            <path
              d="M0 26V350"
              stroke="currentColor"
              opacity={i === 10 ? ".75" : ".18"}
              strokeDasharray={i === 10 ? "4 3" : ""}
            />
            {i % 2 === 0 && (
              <text x="0" y="17" textAnchor="middle">
                {(0.8 + i * 0.02).toFixed(2)}
              </text>
            )}
          </g>
        ))}
        {cases.map(({ long, short, predicted, miss }, i) => (
          <g key={i} transform={"translate(0 " + (40 + 27 * i) + ")"}>
            {i === selected && (
              <rect x="0" y="-13" width="376" height="26" fill="var(--wash)" />
            )}
            <text x="7" y="4">
              {two(i + 1)}
            </text>
            <path
              d={"M" + x(short) + " 0H" + x(long)}
              stroke={miss ? "var(--red)" : "currentColor"}
              strokeWidth="1.5"
            />
            <circle
              cx={x(long)}
              r="6.5"
              stroke="currentColor"
              fill="var(--sheet)"
              strokeWidth="2"
            />
            <circle cx={x(short)} r="3.6" fill="var(--red)" />
            <path
              d={"M" + x(predicted) + " -10v20"}
              stroke="var(--blue)"
              strokeWidth="1.7"
            />
          </g>
        ))}
      </svg>
      <p>
        <b className="rc-red">● 10 seconds</b>&ensp;○ Long window&ensp;
        <b className="rc-blue">│ Analytic peak</b>
      </p>
      <div className="rc-choose" role="group" aria-label="Select a system">
        {cases.map((_, i) => (
          <button key={i} aria-pressed={i === selected} onClick={() => choose(i)}>
            {two(i + 1)}
          </button>
        ))}
      </div>
    </figure>
  );
}
export function Bench({
  selected,
  choose,
}: {
  selected: number;
  choose: (index: number) => void;
}) {
  const [tol, adjust] = useState(registered);
  const { cases, misses, hits } = inspectPeaks(episode.held_out, tol),
    c = cases[selected]!;
  const row = episode.held_out[selected]!,
    recorded = tol === registered;
  return (
    <div className="os-columns">
      <section>
        <span className="rc-kicker">
          {recorded ? "Recorded tolerance" : "Exploratory tolerance"} · Held-out systems
        </span>
        <h3>Where did the peak go?</h3>
        <p>
          The most responsive drive can change with the length of the observation. Inspect
          the archived grid winners. One grid step is 0.02 of each system’s natural
          frequency.
        </p>
        <div className="rc-scale">
          <label>
            Allowed difference <output>{tol.toFixed(4)}</output>
            <input
              aria-label="Allowed difference in drive ratio"
              type="range"
              min="0"
              max="0.1"
              step="0.0001"
              value={tol}
              onChange={(e) => adjust(+e.target.value)}
            />
          </label>
          <button onClick={() => adjust(registered)}>Reset to 0.0201</button>
          <p aria-live="polite">
            <strong>
              {misses} of {cases.length}
            </strong>{" "}
            short windows miss the long peak by more than this tolerance.{" "}
            <strong>
              {hits} of {cases.length}
            </strong>{" "}
            analytic predictions fall within it.
          </p>
          {!recorded && (
            <p className="rc-red">
              Exploratory recount. The registered test is unchanged.
            </p>
          )}
        </div>
        <h4>
          System {two(selected + 1)}{" "}
          <small>{c.miss ? "Outside tolerance" : "Within tolerance"}</small>
        </h4>
        <dl className="rc-values">
          <div>
            <dt>10 s</dt>
            <dd>{c.short.toFixed(2)}</dd>
          </div>
          <div>
            <dt>Long</dt>
            <dd>{c.long.toFixed(2)}</dd>
          </div>
          <div>
            <dt>Analytic</dt>
            <dd>{c.predicted.toFixed(4)}</dd>
          </div>
        </dl>
        <p>
          {c.matches
            ? "Formula agrees with the archived prediction within 10⁻¹²."
            : "Formula mismatch. Inspect source."}{" "}
          This checks the arithmetic only. The two runs also used different sampling
          settings.
        </p>
        <RecordDetail
          label="Formula, inputs and run digests"
          value={{
            rule: "ωᵣ/ω₀ = √max(0, 1 − b²/(2mk)). Compare grid ratios by absolute difference.",
            row,
          }}
        />
        <RecordDetail
          label="Original held-out test · 312 simulations"
          value={evidence.runs.filter(
            (r) => r.measurements.corrected_within_step !== undefined,
          )}
        />
      </section>
      <Grid selected={selected} choose={choose} tolerance={tol} />
    </div>
  );
}

export function Readings({ session: s }: { session: Snapshot }) {
  return (
    <div>
      <span className="rc-kicker">Host · Simulated evidence</span>
      <h3>Compare the windows</h3>
      <p>
        Root mean square displacement over each full window, including start-up. A host
        verdict concerns that window alone. A model’s steady-response hypothesis stays
        separate.
      </p>
      {!s.readings.length && <p>No measurements recorded yet.</p>}
      {s.readings.map((r) => {
        const max = Math.max(...r.runs.map((run) => run.rms));
        return (
          <figure key={r.window}>
            <figcaption>
              {r.window} · {r.seconds.toFixed(2)} s
            </figcaption>
            {r.runs.map((run, i) => (
              <div className="os-measure" key={run.hash}>
                {i ? "B" : "A"} · {run.omega.toFixed(5)} rad/s{" "}
                <strong>{run.rms.toPrecision(6)} m</strong>
                <meter
                  aria-label={"Drive " + (i ? "B" : "A")}
                  value={run.rms}
                  min={0}
                  max={max || 1}
                />
              </div>
            ))}
            <p>
              A/B {r.ratio.toPrecision(6)} · {r.verdict} · bars scaled to this pair
            </p>
            <RecordDetail label="Inspect both simulation records" value={r} />
          </figure>
        );
      })}
    </div>
  );
}
