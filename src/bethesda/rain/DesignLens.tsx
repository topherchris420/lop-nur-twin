import { lazy, Suspense, useMemo, useState } from "react";
import { METRICS, METRIC_LABELS } from "./contracts";
import { SEED_PANELS } from "./standing";
import { optimize, type Audit, type Probe } from "./discrimination";

const TrialLog = lazy(() => import("./TrialLog"));

export function ProbeName({ probe: p }: { probe: Probe }) {
  return (
    <span>
      {METRIC_LABELS[p.metric]} at +{p.time} · |Δ| ≥ {p.threshold}{" "}
      {METRICS[p.metric].unit}
    </span>
  );
}

export function DesignLens({ audit: a }: { audit: Audit }) {
  const [budget, setBudget] = useState(2);
  const [example, setExample] = useState(false);
  const held = a.seeds.some((s) => SEED_PANELS.replication.some((t) => s === t));
  const design = useMemo(
    () => (held || a.seeds.length < 2 ? null : optimize(a, budget)),
    [a, held, budget],
  );
  const end = a.horizons.at(-1)!.elapsed;
  const quiet = "text-slate-300";
  return (
    <details
      data-design-lens=""
      className="mt-3 min-w-0 border-y border-teal-200/30 py-3 leading-relaxed [overflow-wrap:anywhere]"
    >
      <summary className="cursor-pointer font-semibold text-teal-100">
        Design the next observation
      </summary>
      <p className="mt-3 font-mono text-xs tracking-widest text-teal-200">
        01 / REPLAY · EXPLORATORY
      </p>
      <p>
        Seeds {a.seeds.join(", ")} · {a.candidates.length} available readings. The
        registered outcome remains {a.horizons.at(-1)!.status}.
      </p>
      <p className={quiet}>
        Record <code>{a.record_sha256.slice(0, 16)}</code> · no execution authority
      </p>
      {!held && a.seeds.length >= 2 && (
        <fieldset className="my-3 flex flex-wrap gap-2">
          <legend className="mb-1">Paired readings per seed</legend>
          {[1, 2].map((n) => (
            <label
              className="flex min-h-10 cursor-pointer items-center gap-2 rounded border border-slate-400/60 px-3 has-checked:border-teal-200 has-checked:bg-teal-800/50"
              key={n}
            >
              <input
                type="radio"
                value={n}
                name={"probes-" + a.record_sha256}
                checked={n === budget}
                onChange={() => setBudget(n)}
                className="accent-teal-200"
              />
              {n === 1 ? "One reading" : "Two readings"}
            </label>
          ))}
        </fieldset>
      )}
      {!design ? (
        <p className="my-2 text-amber-100">
          {held
            ? "Replication seeds are reserved. No schedule is fitted to this record."
            : "Need at least two pairs and a complete primary reading."}
        </p>
      ) : (
        <>
          <p
            aria-live="polite"
            data-design-score=""
            className="font-mono text-sm text-teal-100"
          >
            {design.separated} / 6 rival pairs separated · {design.considered} schedules ·
            last tick +{design.latency}
          </p>
          {design.training.rows.map((p) => (
            <div key={p.metric} className="my-3">
              <div aria-hidden="true" className="relative my-2 h-px bg-slate-500">
                <span
                  className="absolute -top-1 h-2 w-2 -translate-x-full rotate-45 bg-teal-200"
                  style={{ left: (100 * p.time) / end + "%" }}
                />
              </div>
              <strong>
                <ProbeName probe={p} />
              </strong>
              <p className={quiet}>
                Δ by seed (rounded){" "}
                {p.deltas
                  .map(
                    (v, i) =>
                      a.seeds[i] +
                      " (" +
                      (v === null ? "unknown" : Number(v.toFixed(2))) +
                      ")",
                  )
                  .join(" · ")}
              </p>
            </div>
          ))}
          <p>{design.objective}</p>
          <p className={quiet}>
            The training reference requires two consecutive crossings in one metric. A
            single tick can mistake a spike for a sustained response.
          </p>
          <details className="mt-2">
            <summary className="cursor-pointer text-teal-100">
              Other schedules considered
            </summary>
            {design.alternatives.length === 0 && <p>No other metric was eligible.</p>}
            {design.alternatives.map((alt, i) => (
              <div key={i} className="my-2 border-l border-slate-400 pl-2">
                {alt.probes.map((p) => (
                  <p key={p.metric}>
                    <ProbeName probe={p} />
                  </p>
                ))}
                {alt.separated} distinctions · {alt.correct} correct, {alt.errors}{" "}
                incorrect training labels
              </div>
            ))}
          </details>
          <p className="mt-4 font-mono text-xs tracking-widest text-teal-200">
            02 / COMPETING PREDICTIONS
          </p>
          <p>
            Host hypotheses for the selected ticks. A response means crossing the stated
            floor in either direction.
          </p>
          {design.rivals.map((r) => (
            <details key={r.perspective} className="border-b border-slate-500/40 py-2">
              <summary className="cursor-pointer">
                <strong className="text-teal-100">{r.perspective}</strong> · {r.status}
                <br />
                {r.claim}
              </summary>
              {r.predictions.map((p) => (
                <p key={p.metric}>
                  {METRIC_LABELS[p.metric]} · {p.expected ? "crosses" : "below floor"}
                </p>
              ))}
              <p className={quiet}>
                Supporting seeds {r.supporting.join(", ") || "none"} · contradicting{" "}
                {r.contradicting.join(", ") || "none"} · unknown{" "}
                {r.unknown.join(", ") || "none"}
              </p>
              <p>
                {r.assumption} {r.uncertainty}
              </p>
              <p>What would weaken it? {r.falsifier}</p>
            </details>
          ))}
          <p className="mt-4 font-mono text-xs tracking-widest text-teal-200">
            03 / NEXT DECISION
          </p>
          <p>
            {design.separated < 6
              ? "The missing channel leaves rival profiles indistinguishable."
              : "Challenge these predictions with fresh pairs."}{" "}
            This preview changes no experiment. The authorized controller independently
            freezes its own schedule before registration.
          </p>
        </>
      )}
      <button
        type="button"
        aria-expanded={example}
        data-trial-toggle=""
        onClick={() => setExample(!example)}
        className="mt-3 min-h-10 rounded border border-teal-200/60 px-3 py-2 font-semibold text-teal-100"
      >
        {example ? "Close" : "Inspect"} the scripted study
      </button>
      {example && (
        <Suspense fallback={<p role="status">Reading the study…</p>}>
          <TrialLog />
        </Suspense>
      )}
    </details>
  );
}
