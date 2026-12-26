import { useState } from "react";
import { sha256Json } from "../../rain/sha256.js";
import { type AttackStudy } from "./attackStudy";
import { episode } from "./commons";
import { RecordDetail } from "./StudioReplay";
import {
  calculateSheet,
  predictions,
  reading,
  worksheetScope,
  type Prediction,
  type Sheet,
} from "./worksheet";

const number = (i: number) => String(i + 1).padStart(2, "0");
const windows = ["early", "late", "continuous"] as const;
const labels = ["Start-up", "Delayed", "Same drive"];
const inks = ["var(--red)", "var(--blue)", "var(--quiet)"];

export function Curves({ answer: r }: { answer: AttackStudy }) {
  const max = Math.max(...windows.map((k) => r[k].rms)) * 1.06;
  const x = (u: number) => 54 + (315 * (u - 0.8)) / 0.24;
  const y = (v: number) => 230 - (v * 206) / max;
  return (
    <figure className="rc-plot rc-curves">
      <figcaption>
        <b>Fig. 03</b> Three readings <span>System {number(r.index)}</span>
      </figcaption>
      <svg
        viewBox="0 0 400 280"
        role="img"
        aria-label={
          "Calculated RMS displacement in metres against drive ratio. Grid peaks at " +
          windows.map((k, i) => labels[i] + " " + r[k].u.toFixed(2)).join(", ")
        }
      >
        <text x="54" y="12">
          RMS (m)
        </text>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={"translate(0 " + y((max * i) / 4) + ")"}>
            <text x="46" y="4" textAnchor="end">
              {((max * i) / 4).toPrecision(3)}
            </text>
            <path d="M54 0H369" stroke="currentColor" strokeWidth=".6" opacity=".4" />
          </g>
        ))}
        {r.rows.map(({ u }, i) => (
          <g key={u} transform={"translate(" + x(u) + " 230)"}>
            <path d="M0 0V5" stroke="currentColor" />
            {i % 2 === 0 && (
              <text y="21" textAnchor="middle">
                {u.toFixed(2)}
              </text>
            )}
          </g>
        ))}
        <text x="211" y="273" textAnchor="middle">
          Drive ratio · ω / ω₀
        </text>
        {windows.map((k, i) => (
          <g key={k} stroke={inks[i]} fill="none">
            <polyline
              points={r.rows.map((row) => x(row.u) + "," + y(row[k])).join(" ")}
              strokeWidth={i === 2 ? 1.6 : 2.3}
              strokeDasharray={["", "7 3", "2 3"][i]}
            />
            {r.rows.map((row) => (
              <circle
                key={row.u}
                cx={x(row.u)}
                cy={y(row[k])}
                r={row.u === r[k].u ? 5 : 1.6}
                fill={row.u === r[k].u ? "var(--sheet)" : inks[i]}
                strokeWidth="1.6"
              />
            ))}
          </g>
        ))}
      </svg>
      <p>
        <b className="rc-red">Solid · start-up</b> &ensp;{" "}
        <b className="rc-blue">Dashed · delayed</b> &ensp; Dotted · same drive
      </p>
      <p>
        Rings mark grid winners. Connecting lines guide the eye. No intermediate
        frequencies were evaluated.
      </p>
      <RecordDetail label="All 39 calculated values and method" value={r} />
    </figure>
  );
}

function Timing({ index }: { index: number }) {
  const { mass, damping } = episode.held_out[index]!.oscillator;
  const delay = (16 * mass) / damping;
  const dx = 300 / (delay + 10);
  return (
    <figure className="rc-plot">
      <figcaption>
        <b>Fig. 03</b> Exposure plan <span>System {number(index)}</span>
      </figcaption>
      <svg
        viewBox="0 0 380 196"
        role="img"
        aria-label={
          "Ten seconds from start and ten seconds beginning after " +
          delay.toFixed(3) +
          " seconds."
        }
      >
        {["Start-up · 0 s", "Delayed · " + delay.toFixed(2) + " s"].map((t, i) => (
          <g key={i} transform={"translate(37 " + (32 + i * 82) + ")"}>
            <text y="-9">{t}</text>
            <path d="M0 0H300 M0 32H300" stroke="currentColor" opacity=".45" />
            <rect
              x={dx * delay * i}
              width={dx * 10}
              height="32"
              fill={inks[i]}
              opacity=".17"
            />
            {Array.from({ length: 21 }, (_, n) => (
              <path
                key={n}
                d={"M" + n * 15 + " 32v" + (n % 5 ? 4 : 8)}
                stroke="currentColor"
              />
            ))}
            <path
              d={"M" + dx * delay * i + " 0v32h" + dx * 10 + "v-32"}
              fill="none"
              stroke={inks[i]}
              strokeWidth="1.8"
            />
          </g>
        ))}
        <text x="37" y="181">
          0 s
        </text>
        <text x="337" y="181" textAnchor="end">
          {(delay + 10).toFixed(2)} s
        </text>
      </svg>
      <p>
        Equally long windows. Both drives open the measuring window at the same phase. A
        third reading keeps the original drive running without phase alignment.
      </p>
    </figure>
  );
}

function Result({
  answer: r,
  prediction,
}: {
  answer: AttackStudy;
  prediction: Prediction;
}) {
  const { direction, limits } = reading(r);
  const sparse = episode.held_out[r.index]!.u_template;
  return (
    <>
      <h4>
        Exploratory calculation <small>Human prediction · {prediction}</small>
      </h4>
      <dl className="rc-values">
        {windows.map((k, i) => (
          <div key={k}>
            <dt>{labels[i]}</dt>
            <dd>{r[k].u.toFixed(2)}</dd>
          </div>
        ))}
      </dl>
      <p>
        <b>
          {direction === "Same"
            ? "Same grid point"
            : direction + " grid peak after the delay"}
          .
        </b>{" "}
        The delayed window opens at {r.delay.toFixed(3)} s. The same-drive reading follows
        the original trajectory through that delay.
      </p>
      {sparse !== r.early.u && (
        <p className="rc-red">
          The archived ten-second peak was {sparse.toFixed(2)}. It weighted 101 samples
          equally. This worksheet integrates the squared response over time. The peak
          depends on how the window is measured.
        </p>
      )}
      {limits.map((l) => (
        <p className="rc-red" key={l}>
          {l}
        </p>
      ))}
      <p>
        {r.stable && "Grid winners agree at both resolutions. "}Largest RMS difference
        between resolutions {r.maxDelta.toExponential(2)} m. This checks numerical
        sensitivity only.
      </p>
      <p className="os-note">
        Changing the initial drive phase and finite sampling can affect the result. This
        calculation cannot isolate the attack in the original recording.
      </p>
    </>
  );
}

export function WindowWorksheet({
  sheets,
  file,
  initial: index,
  selectSystem: select,
}: {
  sheets: Sheet[];
  file: (sheet: Sheet) => void;
  initial: number;
  selectSystem: (n: number) => void;
}) {
  const [prediction, predict] = useState<Prediction>();
  const [error, fail] = useState(false);
  const item = sheets.find((a) => a.scope.index === index);
  const scope = prediction && worksheetScope(index, prediction);
  const digest = scope && sha256Json(scope);
  return (
    <div className="os-columns rc-sheet">
      <section>
        <span className="rc-kicker">Analytic worksheet · Host calculation</span>
        <h3>What if we miss the attack?</h3>
        <p>
          Compare two ten-second windows. One starts with the first vibration. The other
          opens eight decay times later. Will the strongest drive shift?
        </p>
        <div className="rc-choose" role="group" aria-label="Worksheet system">
          {episode.held_out.map((_, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => {
                select(i);
                predict(undefined);
                fail(false);
              }}
            >
              {number(i)}
              {sheets.some((s) => s.scope.index === i) ? " •" : ""}
            </button>
          ))}
        </div>
        <h4>
          System {number(index)} <small>{sheets.length} of 12 filed this visit</small>
        </h4>
        {item ? (
          <div role="status">
            {item.answer ? (
              <Result answer={item.answer} prediction={item.scope.prediction} />
            ) : (
              <p role="alert">
                Calculation failed. Kept in the archive without a result.
              </p>
            )}
            <RecordDetail label="Prediction, method and record checksum" value={item} />
            <p className="os-note">
              Filed in Archive. Copy the notebook JSON before closing to keep this sheet.
            </p>
          </div>
        ) : (
          <>
            <p>
              Predict the delayed peak relative to start-up. Your first prediction stays
              with this sheet.
            </p>
            <div className="rc-choose" role="group" aria-label="Delayed peak prediction">
              {predictions.map((p) => (
                <button
                  key={p}
                  aria-pressed={prediction === p}
                  onClick={() => predict(p)}
                >
                  {p}
                </button>
              ))}
            </div>
            <p>
              One local calculation, 13 drive ratios, three readings each. No model or
              network. This uses the oscillator parameters from the archive and a new
              sampling method.
            </p>
            {digest && (
              <RecordDetail
                label={"Review inputs and prediction · " + digest.slice(0, 8)}
                value={{ scope, digest }}
              />
            )}
            <button
              className="os-primary"
              disabled={!digest}
              onClick={() => {
                if (!digest || !prediction) return;
                try {
                  file(calculateSheet(index, prediction, digest, sheets));
                } catch {
                  fail(true);
                }
              }}
            >
              Calculate system {number(index)}
            </button>
            {error && (
              <p role="alert">
                Unable to confirm this worksheet. Check the source and prediction.
              </p>
            )}
          </>
        )}
      </section>
      <aside>
        {item?.answer ? <Curves answer={item.answer} /> : <Timing index={index} />}
        <p className="os-note">
          Jasmine’s scripted card inspired this fixed worksheet. A calculated grid peak
          has no independent standing. The archived test remains unchanged.
        </p>
      </aside>
    </div>
  );
}
