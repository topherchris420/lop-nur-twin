import { useState } from "react";
import {
  checks,
  emptyChecks,
  emptyPairs,
  emptyPlan,
  freezePlan,
  review,
  syntheticChecks,
  syntheticPairs,
  syntheticPlan,
  type CheckId,
  type Plan,
  type Status,
} from "./verification";

const fields = [
  ["objective", "James · Outcome to improve"],
  ["baseline", "Baseline revision or artifact"],
  ["candidate", "Candidate revision or artifact"],
  ["workload", "Luca · Matched workload, environment and method"],
  ["metric", "Metric"],
  ["unit", "Unit"],
  ["falsifier", "Jasmine · What must not regress / what would disprove success"],
] as const;
const outcomeLabels = {
  blocked: "Blocked: a reported check or measurement failed",
  incomplete: "Incomplete: evidence or review requirements remain",
  "reported-ready-for-human-review": "Reported checks met: ready for human review only",
};
export default function VerificationWorkbench() {
  const [draft, setDraft] = useState<Plan>({ ...emptyPlan });
  const [plan, setPlan] = useState<Readonly<Plan> | null>(null);
  const [pairs, setPairs] = useState(emptyPairs);
  const [observations, setObservations] = useState(emptyChecks);
  const [matched, setMatched] = useState(false);
  const [limits, setLimits] = useState("");
  const [synthetic, setSynthetic] = useState(false);
  const [error, setError] = useState("");
  const [history, record] = useState<ReturnType<typeof review>[]>([]);
  const result = plan
    ? review(plan, pairs, matched, observations, limits, synthetic)
    : null;
  function reset() {
    setDraft({ ...emptyPlan });
    setPlan(null);
    setPairs(emptyPairs());
    setObservations(emptyChecks());
    setMatched(false);
    setLimits("");
    setSynthetic(false);
    record([]);
    setError("");
  }
  function example() {
    setDraft({ ...syntheticPlan });
    setPlan(freezePlan(syntheticPlan));
    setPairs(syntheticPairs());
    setObservations(syntheticChecks());
    setMatched(true);
    setLimits(
      "Invented readings only; no real test, application, or deployment was run.",
    );
    setSynthetic(true);
    setError("");
  }
  function updateCheck(id: CheckId, status: Status, evidence: string) {
    setObservations((previous) => ({ ...previous, [id]: { status, evidence } }));
  }
  return (
    <section className="rc-paper">
      <span className="rc-kicker">Engineering review / Offline</span>
      <h3>Verification Workbench</h3>
      <p>
        Define success before measuring it. Preserve failures even when the headline
        metric improves.
      </p>
      <p className="os-note">
        Human-entered role prompts, not model messages. This desk calculates from entered
        numbers; it runs no tests or models, grants no authority, and does not update the
        research ledger. Record a snapshot before revising a failed or incomplete check,
        and copy the review before leaving; the desk keeps no saved copy.
      </p>
      <div className="rc-choose" role="group" aria-label="Verification examples">
        <button
          type="button"
          onClick={example}
          disabled={
            plan !== null ||
            Object.entries(draft).some(([k, v]) => v !== emptyPlan[k as keyof Plan])
          }
        >
          Open synthetic example
        </button>
        <button type="button" onClick={reset}>
          Clear / start new review
        </button>
      </div>
      {synthetic && (
        <p role="status">
          <b>Synthetic example · invented measurements, not real performance.</b>
        </p>
      )}
      {!plan ? (
        <>
          <h4>1. Freeze the plan</h4>
          {fields.map(([key, label]) => (
            <label key={key}>
              {label}
              <textarea
                maxLength={400}
                value={draft[key]}
                onChange={(e) => setDraft((p) => ({ ...p, [key]: e.target.value }))}
              />
            </label>
          ))}
          <label>
            Direction
            <select
              value={draft.direction}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  direction: e.target.value === "higher" ? "higher" : "lower",
                }))
              }
            >
              <option value="lower">Lower is better</option>
              <option value="higher">Higher is better</option>
            </select>
          </label>
          <label>
            Median target (numeric)
            <input
              value={draft.target}
              maxLength={40}
              inputMode="decimal"
              onChange={(e) => setDraft((p) => ({ ...p, target: e.target.value }))}
            />
          </label>
          <button
            type="button"
            className="os-primary"
            onClick={() => {
              const frozen = freezePlan(draft);
              if (!frozen) {
                setError(
                  "Complete every field, choose distinct revisions and enter a finite target.",
                );
                return;
              }
              setPlan(frozen);
              setError("");
            }}
          >
            Freeze plan before measuring
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <>
          <h4>1. Frozen plan</h4>
          <dl>
            {fields.map(([key, label]) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{plan[key]}</dd>
              </div>
            ))}
            <dt>Target</dt>
            <dd>
              {plan.direction === "lower" ? "At most" : "At least"} {plan.target}{" "}
              {plan.unit}
            </dd>
          </dl>
          <h4>2. Luca · Record three matched repeats</h4>
          <p>
            Enter observed values in {plan.unit}. All repeats must improve and the
            candidate median must meet the target. Descriptive only, not a statistical
            test.
          </p>
          <label>
            <input
              type="checkbox"
              checked={matched}
              onChange={(e) => setMatched(e.target.checked)}
            />{" "}
            I report that both revisions used the frozen workload and comparable
            conditions.
          </label>
          {pairs.map((pair, i) => (
            <fieldset key={i} className="rc-item">
              <legend>Repeat {i + 1}</legend>
              {(["before", "after"] as const).map((key) => (
                <label key={key}>
                  {key === "before" ? "Baseline" : "Candidate"}{" "}
                  <input
                    aria-label={`Repeat ${i + 1} ${key === "before" ? "baseline" : "candidate"}`}
                    inputMode="decimal"
                    maxLength={40}
                    value={pair[key]}
                    onChange={(e) =>
                      setPairs((p) =>
                        p.map((row, j) =>
                          j === i ? { ...row, [key]: e.target.value } : row,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </fieldset>
          ))}
          {result?.metric ? (
            <p role="status">
              Baseline median {result.metric.baselineMedian} {plan.unit}; candidate median{" "}
              {result.metric.candidateMedian} {plan.unit}. Target{" "}
              {result.metric.targetMet ? "met" : "missed"}; all repeats improved:{" "}
              {result.metric.allPairsImproved ? "yes" : "no"}.
            </p>
          ) : (
            <p role="status">
              No comparable metric: complete all three pairs and attest matching
              conditions.
            </p>
          )}
          <h4>3. Jasmine · Required regression checks</h4>
          {checks.map(({ id, label }) => (
            <fieldset key={id} className="rc-item">
              <legend>{label}</legend>
              <label>
                Recorded outcome
                <select
                  aria-label={label + " outcome"}
                  value={observations[id].status}
                  disabled={
                    observations[id].status === "fail" &&
                    !history.some((snapshot) =>
                      snapshot.checklist.some(
                        (row) =>
                          row.id === id &&
                          row.status === "fail" &&
                          row.evidence === observations[id].evidence,
                      ),
                    )
                  }
                  onChange={(e) => updateCheck(id, e.target.value as Status, "")}
                >
                  <option value="not-run">Not run / not verified</option>
                  <option value="pass">Reported pass</option>
                  <option value="fail">Reported failure</option>
                </select>
              </label>
              {observations[id].status === "fail" &&
                !history.some((snapshot) =>
                  snapshot.checklist.some(
                    (row) =>
                      row.id === id &&
                      row.status === "fail" &&
                      row.evidence === observations[id].evidence,
                  ),
                ) && (
                  <p role="status">
                    Record a snapshot below before changing a failed outcome.
                  </p>
                )}
              <label>
                Method and evidence
                <textarea
                  aria-label={label + " evidence"}
                  maxLength={400}
                  value={observations[id].evidence}
                  onChange={(e) =>
                    updateCheck(id, observations[id].status, e.target.value)
                  }
                />
              </label>
              {observations[id].status === "pass" &&
                !observations[id].evidence.trim() && (
                  <p role="status">
                    No supporting method or evidence; counted as not run.
                  </p>
                )}
            </fieldset>
          ))}
          <h4>4. Elena · Review and limitations</h4>
          <label>
            Unverified conditions, remaining risks or limits
            <textarea
              value={limits}
              maxLength={400}
              onChange={(e) => setLimits(e.target.value)}
            />
          </label>
          {result && (
            <>
              <p role="status">
                <b>{outcomeLabels[result.disposition]}</b>
              </p>
              <p className="os-note">
                A reported pass is not independently validated. Nothing here authorizes
                execution, changes or publication.
              </p>
              <button
                type="button"
                disabled={history.length >= 8}
                onClick={() => record((old) => [...old, structuredClone(result)])}
              >
                Record review snapshot ({history.length}/8)
              </button>
              <p className="os-note">
                Earlier snapshots remain unchanged until you explicitly clear or leave
                this desk. Copy the JSON before starting a new plan.
              </p>
              <label>
                Inspect or copy the review JSON
                <textarea
                  readOnly
                  rows={8}
                  value={JSON.stringify({ current: result, snapshots: history }, null, 2)}
                />
              </label>
            </>
          )}
        </>
      )}
    </section>
  );
}
