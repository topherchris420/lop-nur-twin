import { useState } from "react";
import { Confirm, Load, Packet } from "./StudyPackets";
import {
  TransitionStudy,
  transitionLimits,
  transitionTemplate,
  type TransitionReport,
  type TransitionRequest,
} from "./transitionStudy";

function ImportPacket({
  title,
  action,
  apply,
}: {
  title: string;
  action: string;
  apply: (text: string) => void;
}) {
  const [error, fail] = useState("");
  return (
    <div className="is-stack">
      <Load
        title={title}
        action={action}
        apply={(text) => {
          try {
            apply(text);
            fail("");
          } catch (e) {
            fail(
              e instanceof Error &&
                !(e instanceof SyntaxError) &&
                e.message !== "Invalid notebook data"
                ? e.message
                : "Check the template, declarations, record count and values. Fill every blank.",
            );
            // Let the shared importer preserve the text for correction.
            throw e;
          }
        }}
      />
      {error && <small>{error}</small>}
    </div>
  );
}

function Setup({ start }: { start: (study: TransitionStudy) => void }) {
  const [pin, setPin] = useState("");
  return (
    <div className="is-stack">
      <h4>1 · Freeze the holdout</h4>
      <p>
        Use one normalized signal sampled at a common cadence. Choose 2–24 unfamiliar
        systems. For each, supply an ID, the last observed sample number and 2–24
        consecutive values ending there. Use equal history lengths.
      </p>
      <div className="is-sheet is-stack">
        <p>
          Set a horizon of 1–24 steps. A transition occurs if any future value reaches{" "}
          <code>eventLevel</code>. Every history value must be lower. DRR alerts at or
          above <code>alertLevel</code>. Both thresholds must exceed zero and be at most
          one.
        </p>
        <p>
          Both methods get the same history and one decision per system. The baseline
          extends the trend from the first to the last observation through the horizon.
        </p>
        <details>
          <summary>How to fill the design</summary>
          <p>
            Use short letters, digits, dots, underscores or hyphens for IDs. Give the
            signal, cadence and normalization. Number samples from one. Use 0–1 values
            with up to six decimals.
          </p>
          <p>
            Name the exact DRR method and history source. Supply the SHA-256 of each
            original artifact in lowercase. List every training or tuning system in{" "}
            <code>trainingIds</code>. Leave it empty only if none were used. Set{" "}
            <code>heldOut</code> to true only after checking for overlap.
          </p>
        </details>
        <Packet
          name="transition-design"
          label="Save blank design"
          value={transitionTemplate()}
        />
      </div>
      <ImportPacket
        title="Completed design"
        action="Freeze design"
        apply={(text) => start(new TransitionStudy(text))}
      />
      <details>
        <summary>Resume after committing forecasts</summary>
        <label>
          Commitment digest recorded separately
          <input
            autoComplete="off"
            maxLength={64}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </label>
        <ImportPacket
          title="Private forecast commitment"
          action="Restore commitment"
          apply={(text) => start(TransitionStudy.restore(text, pin.trim()))}
        />
      </details>
    </div>
  );
}

function Results({ report }: { report: TransitionReport }) {
  const c = report.comparison;
  return (
    <div className="is-stack">
      <h4>Paired comparison</h4>
      <p role="status" className="is-quote">
        DRR alone correct on {c.drrWins} · Trend alone correct on {c.trendWins} · {c.ties}{" "}
        tied
      </p>
      <p>
        {c.events} transitions and {c.nonEvents} non-events. Ties include shared mistakes.
        {!c.events && " No transitions occurred, so this panel cannot assess detection."}
        {!c.nonEvents &&
          " No non-events occurred, so this panel cannot assess false alarms."}
      </p>
      <div className="is-grid">
        {(["drr", "trend"] as const).map((key) => {
          const r = c[key];
          return (
            <div key={key} className="is-sheet is-stack">
              <h4>{key === "drr" ? "External DRR" : "Linear trend"}</h4>
              <p>
                {r.hits} hits · {r.misses} misses
                <br />
                {r.falseAlarms} false alarms · {r.correctRejections} correct rejections
              </p>
            </div>
          );
        })}
      </div>
      {c.pairs.map((pair, i) => {
        const { frozen, outcomes } = report.request;
        return (
          <details key={pair.id}>
            <summary>
              {pair.id} · {pair.winner} · DRR {pair.drr} · Trend {pair.trend}
            </summary>
            <p>
              Cutoff {pair.cutoff} · DRR probability {pair.probability} ·{" "}
              {pair.firstCrossingStep === null
                ? "No crossing"
                : "First crossing at step +" + pair.firstCrossingStep}
            </p>
            <p>History · {frozen.plan.design.systems[i]!.history.join(", ")}</p>
            <p>Observed · {outcomes.observations[i]!.future.join(", ")}</p>
          </details>
        );
      })}
      <p>{report.limitations}</p>
      <small>Report SHA-256 · {report.digest}</small>
      <Packet name="transition-report" label="Save full paired report" value={report} />
    </div>
  );
}

function Panel({ study }: { study: TransitionStudy }) {
  const [frozen, commit] = useState(() => study.commitment),
    [pending, stage] = useState<TransitionRequest>(),
    [report, finish] = useState<TransitionReport>();
  const { design, digest } = study.plan;
  return (
    <div className="is-stack">
      <div className="is-sheet is-stack">
        <h4>Frozen · {design.study}</h4>
        <p>
          {design.signal} · {design.cadence}
          <br />
          {design.systems.length} systems · {design.systems[0]!.history.length} observed
          steps · {design.horizon} future steps
        </p>
        <p>
          Event ≥ {design.eventLevel} · DRR alert ≥ {design.alertLevel}
          <br />
          Method · {design.drrMethod.label}
        </p>
        <small>Plan SHA-256 · {digest}</small>
        {!frozen && (
          <Packet name="transition-plan" label="Save frozen plan" value={study.plan} />
        )}
      </div>
      {!frozen ? (
        <div className="is-stack">
          <h4>2 · Commit external forecasts</h4>
          <p>
            Obtain separate human approval before any external work. Give the forecaster
            the frozen plan and this template. Enter one probability per system, in order,
            from the declared method. Supply an operator ID and source label and hash.
            Confirm both declarations only if the forecaster used the frozen history alone
            and saw no outcomes.
          </p>
          <Packet
            name="transition-forecasts"
            label="Save forecast template"
            value={study.forecastTemplate()}
          />
          <ImportPacket
            title="External DRR forecasts"
            action="Commit forecasts"
            apply={(text) => commit(study.commitForecasts(text))}
          />
        </div>
      ) : !pending ? (
        <div className="is-stack">
          <h4>3 · Receive independent outcomes</h4>
          <p>
            Keep this commitment private. Record its digest separately before requesting
            observations. Save both to resume later.
          </p>
          <code>{frozen.digest}</code>
          <Packet
            name="transition-commit"
            label="Save private forecast commitment"
            value={frozen}
          />
          <p>
            Give only the outcome template to a different custodian. They must supply an
            operator ID, source label and hash, and exactly {design.horizon} samples
            immediately after each cutoff. Set <code>forecastsUnseen</code> to true only
            if they never saw the forecasts.
          </p>
          <Packet
            name="transition-outcomes"
            label="Save outcome template"
            value={study.outcomeTemplate()}
          />
          <ImportPacket
            title="Independent observations"
            action="Prepare human review"
            apply={(text) => stage(study.stageOutcomes(text, crypto.randomUUID()))}
          />
        </div>
      ) : !report ? (
        <div className="is-stack">
          <h4>4 · Review before scoring</h4>
          <p>
            Verify every record, the source artifacts and the separately recorded
            commitment. The two supplied operator IDs are{" "}
            {pending.frozen.submission.operator} and {pending.outcomes.operator}.
          </p>
          <small>Forecast commitment · {pending.frozen.digest}</small>
          <p>
            {pending.frozen.plan.rule.baseline} {pending.frozen.plan.rule.paired}
          </p>
          <details>
            <summary>Check supplied values and source hashes</summary>
            {[
              design.drrMethod,
              design.historySource,
              pending.frozen.submission.source,
              pending.outcomes.source,
            ].map((s, i) => (
              <p key={i}>
                {["Method", "History", "Forecasts", "Outcomes"][i]} · {s.label}
                <br />
                <code>{s.sha256}</code>
              </p>
            ))}
            {design.systems.map((s, i) => (
              <p key={s.id}>
                {s.id} · Cutoff {s.cutoff} · DRR probability{" "}
                {pending.frozen.submission.forecasts[i]!.probability}
                <br />
                History · {s.history.join(", ")}
                <br />
                Observed · {pending.outcomes.observations[i]!.future.join(", ")}
              </p>
            ))}
          </details>
          <Packet
            name="transition-review"
            label="Save exact scoring request"
            value={pending}
          />
          <Confirm
            key={pending.digest}
            label="Score paired forecasts"
            digest={pending.digest}
            onConfirm={(typedPrefix, reviewed) =>
              finish(
                study.score({
                  operator: "human",
                  typedPrefix,
                  reviewed,
                  digest: pending.digest,
                }),
              )
            }
          >
            I reviewed the plan, forecasts, independent observations and decision rule. I
            approve scoring this comparison once.
          </Confirm>
        </div>
      ) : (
        <Results report={report} />
      )}
    </div>
  );
}

export function CenterResonance() {
  const [study, start] = useState<TransitionStudy>();
  return (
    <section className="is-stack">
      <h3>Project Resonance</h3>
      <p className="is-quote">
        Can Dynamic Resonance Rooting flag transitions on unfamiliar systems more
        accurately than a simple trend?
      </p>
      <p>
        Compare externally supplied DRR forecasts and independent observations offline.
        This panel runs no DRR model. Keep the files private and save them before closing
        the studio.
      </p>
      {study ? <Panel study={study} /> : <Setup start={start} />}
      {!study && <p className="is-notice">{transitionLimits}</p>}
      {study && (
        <details>
          <summary>Start over</summary>
          <p>Save your files first. Starting over clears the current comparison.</p>
          <button onClick={() => start(undefined)}>Clear comparison</button>
        </details>
      )}
    </section>
  );
}
