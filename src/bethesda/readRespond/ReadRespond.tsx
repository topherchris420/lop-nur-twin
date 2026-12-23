import { ReplayTools } from "./ReplayTools";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { benchmark, MODEL, TEST_SEEDS, type Frame } from "./model";
import { makePairedReplay, type PulseRule } from "./pairedReplay";
import "./readRespond.css";
import { titlePage } from "@/lib/pageMeta";

const stats = benchmark();
// Deliberately selected for teaching, not as a representative effect estimate.
const example = 1010;

function Trace({
  frames,
  dashed,
  channel = "motor",
}: {
  frames: Frame[];
  dashed?: Frame[];
  channel?: "motor" | "sensory";
}) {
  const all = [...frames, ...(dashed ?? [])].map((f) => f[channel]);
  const lower = Math.min(-1, ...all);
  const upper = Math.max(2, ...all);
  const points = (values: Frame[]) =>
    values
      .map(
        (f, i) =>
          `${(i * 360) / (values.length - 1)},${88 - ((f[channel] - lower) / (upper - lower)) * 80}`,
      )
      .join(" ");
  return (
    <svg viewBox="0 0 360 96" className="rr-trace" aria-hidden="true">
      <path
        d="M0 24H360 M0 48H360 M0 72H360 M90 0V96 M180 0V96 M270 0V96"
        className="rr-grid"
      />
      <polyline
        points={points(frames)}
        className="rr-signal"
        vectorEffect="non-scaling-stroke"
      />
      {dashed && (
        <polyline
          points={points(dashed)}
          className="rr-sham"
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  );
}

function responseLabel(step: number | null) {
  return step === null ? "No escape in the response window" : `Escape at tick +${step}`;
}

export default function ReadRespond() {
  useEffect(() => {
    titlePage("/read-respond");
  }, []);
  const comparisonHeading = useRef<HTMLHeadingElement>(null);
  const [seed, setSeed] = useState(example);
  const [guess, setGuess] = useState<boolean | null>(null);
  const [mode, setMode] = useState<PulseRule>("pulse");
  const [stage, setStage] = useState(0);
  const comparison = makePairedReplay(seed, mode, stats.threshold);
  const {
    preResponse: frames,
    decoder: { predictsEscape: estimate },
    sham,
    selected: trial,
  } = comparison;

  function downloadReplay() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(comparison, null, 2) + "\n"], {
        type: "application/json",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `read-respond-${seed}-${mode}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function selectTrial(next: number) {
    setSeed(next);
    setGuess(null);
    setStage(0);
  }

  return (
    <main data-document className="rr-shell">
      <div className="rr-wrap">
        <nav aria-label="Exhibit navigation" className="rr-nav">
          <Link to="/">← Lop Nur Twin</Link>
          <Link to="/guide">Field guide</Link>
          <span>R.A.I.N. LAB / SIGNAL BENCH</span>
        </nav>
        <header className="rr-header">
          <p className="rr-kicker">01 / An offline experiment</p>
          <h1>Read &amp; Respond</h1>
          <p>
            Can you tell when a fly is about to flee? Read a trace, make a call, then see
            what changes when you feed a signal back in.
          </p>
          <p className="rr-badge">Synthetic teaching model · No live flies or hardware</p>
        </header>
        <section className="rr-panel" aria-labelledby="rr-read">
          <p className="rr-kicker">01 / Observe</p>
          <h2 id="rr-read">Read before movement</h2>
          <div className="rr-controls">
            <label htmlFor="rr-seed">Held-out trial</label>
            <select
              id="rr-seed"
              value={seed}
              onChange={(e) => selectTrial(Number(e.target.value))}
            >
              {TEST_SEEDS.map((id) => (
                <option key={id} value={id}>
                  {id === example ? `${id} · paired example` : id}
                </option>
              ))}
            </select>
          </div>
          <p>
            These are the last 24 simulated ticks before the response window. The fly
            hasn’t moved yet. What do you think happens next?
          </p>
          <div className="rr-traces">
            <div>
              <h3>Sensory activity</h3>
              <Trace frames={frames} channel="sensory" />
            </div>
            <div>
              <h3>Motor activity</h3>
              <Trace frames={frames} />
            </div>
          </div>
          <details>
            <summary>Read the trace as numbers</summary>
            <table>
              <caption>Pre-response activity, in model units</caption>
              <thead>
                <tr>
                  <th scope="col">Tick</th>
                  <th scope="col">Sensory</th>
                  <th scope="col">Motor</th>
                </tr>
              </thead>
              <tbody>
                {frames.map((f, i) => (
                  <tr key={i}>
                    <th scope="row">{i - frames.length}</th>
                    <td>{f.sensory.toFixed(3)}</td>
                    <td>{f.motor.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <div className="rr-actions">
            <button
              type="button"
              aria-pressed={guess === true}
              disabled={stage >= 2}
              onClick={() => {
                setGuess(true);
                setStage(Math.max(stage, 1));
              }}
            >
              Predict escape
            </button>
            <button
              type="button"
              aria-pressed={guess === false}
              disabled={stage >= 2}
              onClick={() => {
                setGuess(false);
                setStage(Math.max(stage, 1));
              }}
            >
              Predict it stays
            </button>
            <button type="button" onClick={() => setStage(Math.max(stage, 2))}>
              Reveal outcome
            </button>
          </div>
          <div role="status">
            {stage >= 1 && (
              <p>
                <strong>Decoder:</strong> {estimate ? "Escape" : "No escape"}. It uses
                only the last eight motor samples shown above.
              </p>
            )}
            {stage >= 2 && (
              <p>
                <strong>Untreated outcome:</strong> {responseLabel(sham.firstEscape)}.
                {guess !== null &&
                  ((sham.firstEscape !== null) === guess
                    ? " Your prediction matched."
                    : " Your prediction missed.")}
              </p>
            )}
          </div>
        </section>
        <section className="rr-panel" aria-labelledby="rr-respond">
          <p className="rr-kicker">02 / Intervene</p>
          <h2 id="rr-respond" ref={comparisonHeading} tabIndex={-1}>
            Run it twice
          </h2>
          <p className="rr-kicker">Trial {seed}</p>
          <p>
            Both runs branch from the same saved state and get the same noise. Only one
            can receive a virtual pulse. Compare when each crosses the model’s escape
            threshold.
          </p>
          <fieldset>
            <legend>Pulse rule</legend>
            <label>
              <input
                type="radio"
                name="rr-mode"
                checked={mode === "pulse"}
                onChange={() => {
                  setMode("pulse");
                  if (stage === 3) setStage(2);
                }}
              />{" "}
              Always send a pulse
            </label>
            <label>
              <input
                type="radio"
                name="rr-mode"
                checked={mode === "feedback"}
                onChange={() => {
                  setMode("feedback");
                  if (stage === 3) setStage(2);
                }}
              />{" "}
              Send only if the decoder predicts escape
            </label>
          </fieldset>
          <button type="button" onClick={() => setStage(3)}>
            Compare paired runs
          </button>
          <div role="status">
            {stage === 3 && (
              <div className="rr-result">
                <p>
                  <strong>Dashed · No pulse:</strong> {responseLabel(sham.firstEscape)}.
                </p>
                <p>
                  <strong>
                    Solid ·{" "}
                    {trial.pulse ? "Virtual pulse" : "Feedback withheld the pulse"}:
                  </strong>{" "}
                  {responseLabel(trial.firstEscape)}.
                </p>
                <h3>Motor activity after the checkpoint</h3>
                <Trace frames={trial.frames} dashed={sham.frames} />
                <p>
                  <strong>Distance after 32 ticks:</strong>{" "}
                  {sham.frames.at(-1)?.distance.toFixed(2)} without a pulse,{" "}
                  {trial.frames.at(-1)?.distance.toFixed(2)} under the selected rule
                  (model units).
                </p>
                {trial.firstEscape === sham.firstEscape && (
                  <p>No change in the recorded escape outcome for this trial.</p>
                )}
              </div>
            )}
          </div>
          {stage === 3 && (
            <button type="button" onClick={downloadReplay}>
              Download paired replay
            </button>
          )}
        </section>
        <section className="rr-panel" aria-labelledby="rr-check">
          <p className="rr-kicker">03 / Check the decoder</p>
          <h2 id="rr-check">Did it beat a simple guess?</h2>
          <p>
            Calibrated on {stats.trainingSize} synthetic seeds, then scored once on{" "}
            {stats.total} different seeds. The baseline always predicts the most common
            outcome in calibration ({stats.majorityEscape ? "escape" : "no escape"}).
          </p>
          <p>
            <strong>
              Decoder: {stats.tp + stats.tn}/{stats.total} correct.
            </strong>{" "}
            Baseline: {stats.baseline}/{stats.total}.
          </p>
          <p>
            {stats.tp} escapes detected · {stats.fn} escapes missed · {stats.fp} false
            alarms · {stats.tn} correct rejections.
          </p>
          <p>
            This tests a toy circuit with planted structure, not biological neural
            decoding. The pulse has no physical units and cannot control a device. Nothing
            reads, writes or contacts Eva or ECHO.
          </p>
          <small>{MODEL}</small>
        </section>
        <ReplayTools
          threshold={stats.threshold}
          open={(next, rule) => {
            selectTrial(next);
            setMode(rule);
            setStage(3);
            comparisonHeading.current?.focus();
            comparisonHeading.current?.scrollIntoView({ block: "start" });
          }}
        />
      </div>
    </main>
  );
}
