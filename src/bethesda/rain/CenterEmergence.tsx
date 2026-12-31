import { useState } from "react";
import { Confirm, Load, Packet } from "./StudyPackets";
import {
  EmergenceStudy,
  registerEmergence,
  type EmergencePlan,
  type EmergenceReport,
  type Judgment,
} from "./emergenceStudy";

const template = {
  schema: "rain-emergence-key/v1",
  study: "pilot-01",
  allowModel: false,
  salt: "<fresh private random 64 lowercase hex digits>",
  periods: [
    {
      start: "<YYYY-MM-DD>",
      end: "<YYYY-MM-DD>",
      cases: [
        {
          id: "case-01",
          question: "<Held-out question with options A and B>",
          answer: "<A or B>",
          source: "<64 lowercase hex digits for the source SHA-256>",
        },
      ],
    },
  ],
};

function Custodian() {
  const [plan, setPlan] = useState<EmergencePlan>();
  return (
    <section className="is-stack">
      <h4>Independent key custodian</h4>
      {plan ? (
        <>
          <p>
            Keep the original key private. Give only this plan and its separately recorded
            digest to the coordinator. Release the key once every team judgment or
            omission has been locked and you have the decision digest.
          </p>
          <code>{plan.digest}</code>
          <Packet name="emergence-plan" label="Save blinded plan" value={plan} />
        </>
      ) : (
        <>
          <p>
            Use a separate workspace. Choose held-out cases with externally documented
            answers. Replace all placeholders, including a fresh private salt. Use one to
            six ordered, non-overlapping periods and up to 24 distinct cases. Each
            question must fit on one line of 500 characters.
          </p>
          <Packet
            name="emergence-template"
            label="Save private key template"
            value={template}
          />
          <Load
            title="Private key JSON"
            action="Prepare blinded registration"
            apply={(json) => setPlan(registerEmergence(json))}
          />
        </>
      )}
    </section>
  );
}

type State = ReturnType<EmergenceStudy["status"]>;

function Collect({
  study,
  item,
  state,
  refresh,
}: {
  study: EmergenceStudy;
  item: NonNullable<State["current"]>;
  state: State;
  refresh: () => void;
}) {
  const [pin, setPin] = useState(""),
    [missing, setMissing] = useState(false);
  const { pending } = state;
  const plan = study.plan;
  const period = plan.periods.find((p) => p.cases.some((c) => c.id === item.id))!;
  function record(answer: Judgment | null) {
    study.record(item.id, pending?.round ?? null, answer);
    refresh();
  }
  return (
    <section className="is-sheet is-stack">
      <h4>
        Case {state.decisions.length + 1} of {state.total} · {item.id}
      </h4>
      <small>
        Registered period · {period.start} to {period.end}
      </small>
      <p className="is-quote">{item.question}</p>
      {pending ? (
        <>
          <p>
            First judgments ·{" "}
            {pending.first.map((r) => r.seat + " " + r.answer).join(" · ")}
          </p>
          <small>Verified reveal · {pending.round}</small>
          <p>After discussion, record the team's answer once. It cannot be revised.</p>
          <div className="is-row">
            <button onClick={() => record("A")}>Team A</button>
            <button onClick={() => record("B")}>Team B</button>
            <button onClick={() => record("abstain")}>Team abstained</button>
          </div>
        </>
      ) : (
        <>
          <p>
            In Independent Studies use this exact question, no reading or memory and model
            assistance {plan.allowModel ? "permitted" : "disabled"}. Each conclusion must
            be exactly A, B or abstain. Keep the falsifier separate.
          </p>
          <label>
            Completed round digest from the separate record
            <input
              value={pin}
              maxLength={64}
              autoComplete="off"
              onChange={(e) => setPin(e.target.value)}
            />
          </label>
          <Load
            title="Private four-seat reveal"
            action="Verify first judgments"
            apply={(json) => {
              study.readRound(json, pin.trim());
              setMissing(false);
              refresh();
            }}
          />
        </>
      )}
      <label className="is-check">
        <input
          type="checkbox"
          checked={missing}
          onChange={(e) => setMissing(e.target.checked)}
        />
        {pending
          ? "No team answer was recorded."
          : "No complete, eligible round was recorded."}
      </label>
      <button disabled={!missing} onClick={() => record(null)}>
        Retain {pending ? "missing team answer" : "missing case"} and continue
      </button>
    </section>
  );
}

function points(n: number | null) {
  return n === null ? "unavailable" : (n > 0 ? "+" : "") + n.toFixed(1) + " pp";
}

function Summary({ result }: { result: EmergenceReport["overall"] }) {
  const { registered, team, first, pairs } = result;
  return (
    <div className="is-stack">
      <p className="is-quote">
        Team minus first readings · {points(result.differencePoints)}
      </p>
      <p>
        Team · {team.correct}/{registered} correct · {team.abstained} abstentions ·{" "}
        {team.missing} missing
        <br />
        First · {first.correct}/{registered * result.seats.length} correct ·{" "}
        {first.abstained} abstentions · {first.missing} missing
      </p>
      <p>
        {result.compared} answered pairs · {pairs.improved} improvements ·{" "}
        {pairs.regressed} regressions · {pairs.stableCorrect} stayed correct ·{" "}
        {pairs.stableWrong} stayed wrong · {pairs.unavailable} unavailable. Paired
        difference · {points(result.pairedDifferencePoints)}.
      </p>
      {!result.compared && (
        <p>
          No answered pairs. The registered score cannot show whether the team corrected
          an individual answer.
        </p>
      )}
      {team.missing + first.missing > 0 && (
        <p>
          Possible range if missing answers had been observed ·{" "}
          {points(result.missingRangePoints.low)} to{" "}
          {points(result.missingRangePoints.high)}.
        </p>
      )}
    </div>
  );
}

function Results({ report }: { report: EmergenceReport }) {
  return (
    <section className="is-stack">
      <h4>All registered cases · {report.study}</h4>
      <Summary result={report.overall} />
      <details>
        <summary>First readings by perspective</summary>
        {report.overall.seats.map((s) => (
          <p key={s.seat}>
            {s.seat} · {s.correct} correct · {s.wrong} wrong · {s.abstained} abstained ·{" "}
            {s.missing} missing
          </p>
        ))}
      </details>
      <h4>Change over time</h4>
      {report.periods.length === 1 ? (
        <p>One period was registered. A trend requires at least two periods.</p>
      ) : (
        <div className="is-grid">
          {report.periods.map((period, i) => (
            <div key={period.start} className="is-sheet is-stack">
              <strong>
                {period.start} to {period.end}
              </strong>
              <Summary result={period} />
              {i > 0 && (
                <p>Change from previous period · {points(period.changePoints)}</p>
              )}
            </div>
          ))}
        </div>
      )}
      <p>
        pp means percentage points. Four comparisons share each team answer. Case
        difficulty and response coverage can change. These descriptive results cannot
        establish learning or a causal effect of discussion.
      </p>
      <p>
        Keep the report private. It contains the answer labels for these retired cases.
      </p>
      <Packet name="emergence-report" label="Save scored report" value={report} />
    </section>
  );
}

function DecisionReview({
  plan,
  decisions,
}: {
  plan: EmergencePlan;
  decisions: State["decisions"];
}) {
  return (
    <div className="is-stack">
      <p>
        Registered plan · model assistance {plan.allowModel ? "permitted" : "disabled"}
      </p>
      <code>{plan.digest}</code>
      {plan.periods.map((p) => (
        <section key={p.start} className="is-sheet is-stack">
          <strong>
            {p.start} to {p.end}
          </strong>
          {p.cases.map((item) => {
            const d = decisions.find((choice) => choice.id === item.id)!;
            return (
              <div key={item.id}>
                <p>
                  {item.id} · {item.question}
                </p>
                <p>
                  {d.reading?.first.map((s) => s.seat + " " + s.answer).join(" · ") ??
                    "Missing round"}
                  {" · "}
                  <strong>Team {d.team ?? "missing"}</strong>
                </p>
                {d.reading && <small>Reveal · {d.reading.round}</small>}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function Coordinator({ study }: { study: EmergenceStudy }) {
  const [state, update] = useState(() => study.status()),
    [started, start] = useState(false),
    [report, complete] = useState<EmergenceReport>();
  const { plan } = study;
  const { current, receipt } = state;
  const refresh = () => update(study.status());
  return (
    <section className="is-stack">
      <h4>
        {plan.study} · {state.total} registered cases
      </h4>
      <p>{plan.protocol}</p>
      {!started ? (
        <>
          <p>
            Compare the registration digest with the custodian's separate record. Preserve
            the first eligible round for every case, including failures.
          </p>
          <details>
            <summary>Review roster and periods</summary>
            {plan.periods.map((p) => (
              <div key={p.start}>
                <strong>
                  {p.start} to {p.end}
                </strong>
                {p.cases.map((c) => (
                  <p key={c.id}>
                    {c.id} · {c.question}
                  </p>
                ))}
              </div>
            ))}
          </details>
          <Confirm
            label="Open registered roster"
            digest={plan.digest}
            onConfirm={() => start(true)}
          >
            I checked the plan against the preregistration. I have not seen the answer
            key.
          </Confirm>
        </>
      ) : report ? (
        <Results report={report} />
      ) : current ? (
        <Collect
          key={current.id}
          state={state}
          study={study}
          item={current}
          refresh={refresh}
        />
      ) : !receipt ? (
        <>
          <h4>Review before release of the key</h4>
          <DecisionReview plan={plan} decisions={state.decisions} />
          <button
            className="is-run"
            onClick={() => {
              study.lock();
              refresh();
            }}
          >
            Lock all judgments and omissions
          </button>
        </>
      ) : !state.ready ? (
        <>
          <p>
            Save the decisions. Give only this digest to the custodian before requesting
            the original key.
          </p>
          <code>{receipt.digest}</code>
          <Packet
            name="emergence-decisions"
            label="Save private decisions"
            value={receipt}
          />
          <Load
            title="Released private key"
            action="Verify key against registration"
            apply={(json) => {
              study.receiveKey(json);
              refresh();
            }}
          />
        </>
      ) : (
        <>
          <h4>Locked decisions · released key matched</h4>
          <DecisionReview plan={plan} decisions={receipt.decisions} />
          <Confirm
            key={receipt.digest}
            digest={receipt.digest}
            label="Score this study once"
            onConfirm={(typedPrefix, reviewed) =>
              complete(
                study.score({
                  operator: "human",
                  digest: receipt.digest,
                  typedPrefix,
                  reviewed,
                }),
              )
            }
          >
            I checked the locked decisions and the independent key release. I approve this
            local score only.
          </Confirm>
        </>
      )}
    </section>
  );
}

export function CenterEmergence() {
  const [role, choose] = useState<"custodian" | "coordinator">(),
    [study, open] = useState<EmergenceStudy>();
  return (
    <div className="is-stack">
      <h3>Project Emergence</h3>
      <p>
        Does the team answer more held-out questions correctly after discussion? Compare
        James, Jasmine, Luca and Elena's separate first judgments with one later team
        decision per case. Get human approval separately before any experiment.
      </p>
      {!role ? (
        <div className="is-grid">
          <button onClick={() => choose("custodian")}>Prepare a blinded plan</button>
          <button onClick={() => choose("coordinator")}>
            Coordinate a registered study
          </button>
        </div>
      ) : (
        <>
          {role === "custodian" ? (
            <Custodian />
          ) : study ? (
            <Coordinator study={study} />
          ) : (
            <Load
              title="Blinded registration"
              action="Review study"
              apply={(json) => open(new EmergenceStudy(json))}
            />
          )}
          <details>
            <summary>Clear this workspace</summary>
            <p>Save your files first. Unsaved judgments will be lost.</p>
            <button
              onClick={() => {
                open(undefined);
                choose(undefined);
              }}
            >
              Discard this visit
            </button>
          </details>
        </>
      )}
      <p className="is-notice">
        Use separate operators and profiles. This page keeps no saved state. Only explicit
        downloads survive closing it. Digests check consistency and cannot prove
        authorship, timing or independence.
      </p>
    </div>
  );
}
