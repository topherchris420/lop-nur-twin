import { useState } from "react";
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives";
import { OPERATOR } from "./contracts";
import { Confirm, Load, Packet } from "./StudyPackets";
import { questions, designOrigin, toneScope } from "./toneQuestions";
import {
  proposalBook,
  readPlan,
  registerTrial,
  repeatPlan,
  runRequest,
  runTrial,
  readRun,
  pairRequest,
  replayPair,
  type TonePlan,
  type ToneRun,
} from "./toneStudy";

function SequenceCard() {
  return (
    <figure className="tone-lines">
      {["AAABAAB", "AABAAAB"].map((text, i) => (
        <div key={text}>
          <strong>{i + 1}</strong>
          {Array.from(text, (tone, j) => (
            <span key={j} data-tone={tone}>
              {tone}
            </span>
          ))}
          <span>440</span>
        </div>
      ))}
      <figcaption>
        Seven 5-second tones followed by 30 seconds at 440. A = 220, B = 330. These are
        inputs to a simulation.
      </figcaption>
    </figure>
  );
}
function Protocol({ seat }: { seat: Perspective }) {
  const q = questions[seat];
  return (
    <section className="is-sheet is-stack">
      <h4>
        {seat} · {q.title}
      </h4>
      <strong>{q.ask}</strong>
      {seat === "Elena" && <SequenceCard />}
      <p>{q.prediction}</p>
      <p>{q.method}</p>
      <p>
        <strong>Control · </strong>
        {q.control}
      </p>
      <p>
        <strong>Decision · </strong>
        {q.rule}
      </p>
      <small>
        Primary seeds {q.first}–{q.first + q.training + q.tests - 1} · Repeat seeds{" "}
        {q.repeat}–{q.repeat + q.training + q.tests - 1}
      </small>
    </section>
  );
}
function Identity({ value, update }: { value: string; update: (s: string) => void }) {
  return (
    <label>
      Operator role label
      <input
        autoComplete="off"
        maxLength={64}
        value={value}
        onChange={(e) => update(e.target.value)}
      />
      <small>
        Use a distinct role with letters, numbers, dots, underscores or hyphens. Avoid
        personal information.
      </small>
      {value && !OPERATOR.test(value) && (
        <span role="alert">Check your operator label.</span>
      )}
    </label>
  );
}

function Pinned({
  title,
  action,
  apply,
}: {
  title: string;
  action: string;
  apply: (json: string, pin: string) => void;
}) {
  const [pin, change] = useState("");
  return (
    <div className="is-stack">
      <label>
        Expected digest for {title.toLowerCase()}
        <input
          autoComplete="off"
          spellCheck={false}
          value={pin}
          maxLength={64}
          onChange={(e) => change(e.target.value.trim())}
        />
      </label>
      <Load title={title} action={action} apply={(text) => apply(text, pin)} />
    </div>
  );
}
const metricNames: Record<string, string> = {
  hits: "Seeds meeting the rule",
  ties: "Tied assignments",
  controlTies: "Control ties",
  controlFailures: "Control failures",
  errors: "Mismatched coordinates",
  worstFullError: "Largest full-sector error",
  worstQuietError: "Largest silent error",
  length: "Mean vector length",
  controlLength: "Control mean length",
  maxControlLength: "Maximum control length",
  x: "Mean X",
  y: "Mean Y",
  controlX: "Control X",
  controlY: "Control Y",
};
function Summary({ run }: { run: ToneRun }) {
  return (
    <section className="is-sheet is-stack">
      <h4>
        {run.plan.seat} · {run.plan.stage} · {run.verdict}
      </h4>
      <p>
        Simulated seeds {run.plan.firstSeed}–{run.plan.lastSeed} · {run.plan.testCount}{" "}
        tests
      </p>
      {Object.entries(run.score.metrics).map(([k, v]) => (
        <div className="is-row" key={k}>
          <span>
            {k === "hits" && run.plan.seat === "Elena"
              ? "Correct assignments"
              : (metricNames[k] ?? k)}
          </span>
          <strong>{Number(v.toPrecision(6))}</strong>
        </div>
      ))}
      <p>{run.plan.rule}</p>
      <small>{run.plan.control}</small>
      <small>Receipt digest · {run.digest}</small>
      <Packet
        value={run}
        name={"tone-" + run.plan.stage}
        label={"Save " + run.plan.stage + " receipt"}
      />
    </section>
  );
}
function Task({ plan }: { plan: TonePlan }) {
  const [operator, change] = useState(""),
    [run, finish] = useState<ToneRun>();
  const request = OPERATOR.test(operator) ? runRequest(plan, operator) : null;
  const task = plan.stage === "primary" ? repeatPlan(plan) : undefined;
  return (
    <div className="is-stack">
      <Protocol seat={plan.seat} />
      <h4>
        {plan.stage === "primary" ? "Primary block" : "Blind repeat"} · {plan.firstSeed}–
        {plan.lastSeed}
      </h4>
      {run ? (
        <>
          <Summary run={run} />
          <p role="status">
            This block is complete. Save the receipt privately. A single block cannot
            establish replication.
          </p>
        </>
      ) : (
        <>
          <p>
            Keep a dated copy of the plan and its digest before proceeding. Starting the
            simulation requires a new decision on this device.
          </p>
          <small>Plan digest · {plan.digest}</small>
          <Packet label="Save frozen plan" name="tone-plan" value={plan} />
          <Identity value={operator} update={change} />
          {request && (
            <Confirm
              key={request.digest}
              digest={request.digest}
              label={"Run " + plan.stage + " simulation"}
              onConfirm={(typedPrefix, reviewed) =>
                finish(runTrial(plan, { operator, typedPrefix, reviewed }))
              }
            >
              I have reviewed the plan and authorize only this {plan.stage} simulation as{" "}
              {operator}.{!task && " I have not seen the first result."}
            </Confirm>
          )}
        </>
      )}
      {task && (
        <details>
          <summary>Prepare the blind repeat</summary>
          <p>
            With permission, give a separate operator only this task and send its digest
            separately. Do not include the first receipt, its outcome or your notes. The
            fixed seed ranges are public. The task withholds the observed result.
          </p>
          <small>Repeat plan digest · {task.digest}</small>
          <Packet value={task} name="tone-repeat-task" label="Save blind repeat task" />
        </details>
      )}
    </div>
  );
}
function Compare() {
  const [first, accept] = useState<ToneRun>(),
    [second, receive] = useState<ToneRun>(),
    [operator, change] = useState(""),
    [report, finish] = useState<ReturnType<typeof replayPair>>();
  if (!first)
    return (
      <Pinned
        title="Primary receipt"
        action="Check primary receipt"
        apply={(json, pin) => {
          const r = readRun(json, pin);
          if (r.plan.stage !== "primary") throw Error();
          accept(r);
        }}
      />
    );
  if (!second)
    return (
      <Pinned
        title="Repeat receipt"
        action="Check repeat receipt"
        apply={(json, pin) => {
          const r = readRun(json, pin);
          pairRequest(first, r, first.approval.operator);
          receive(r);
        }}
      />
    );
  if (report)
    return (
      <div className="is-stack">
        <h4 role="status">{report.verdict}</h4>
        <p>{report.scope}</p>
        {report.dot !== null && <p>Dot product of the mean contrasts · {report.dot}</p>}
        <div className="is-grid">
          <Summary run={first} />
          <Summary run={second} />
        </div>
        <Packet
          label="Save both blocks and replay checks"
          name="tone-comparison"
          value={report}
        />
      </div>
    );
  const request = OPERATOR.test(operator) ? pairRequest(first, second, operator) : null;
  return (
    <div className="is-stack">
      <Protocol seat={first.plan.seat} />
      <p>
        Both input records have consistent seals. Compare the two digests with your own
        records. Replaying computes both blocks again. Even small differences in the
        retained numbers will produce a mismatch.
      </p>
      {[first, second].map((r) => (
        <small key={r.digest}>
          {r.plan.stage} · {r.approval.operator} · {r.digest}
        </small>
      ))}
      <Identity value={operator} update={change} />
      {request && (
        <Confirm
          digest={request.digest}
          key={request.digest}
          label="Replay and compare both blocks"
          onConfirm={(typedPrefix, reviewed) =>
            finish(replayPair(first, second, { operator, typedPrefix, reviewed }))
          }
        >
          I authorize a fresh local replay of these two blocks and a comparison of their
          receipts.
        </Confirm>
      )}
    </div>
  );
}
export function CenterToneStudy() {
  const [seat, choose] = useState<Perspective>("Elena"),
    [plan, stage] = useState<TonePlan>(),
    [compare, open] = useState(false);
  return (
    <section className="is-stack">
      <h3>What the plate remembers</h3>
      {compare ? (
        <Compare />
      ) : plan ? (
        <Task plan={plan} />
      ) : (
        <>
          <p>
            Four independent proposals about tone history. Elena’s paired test is the lead
            question. Choose a proposal to examine its controls and what would count
            against it.
          </p>
          <div className="tone-seats">
            {PERSPECTIVES.map((s) => (
              <button key={s} aria-pressed={seat === s} onClick={() => choose(s)}>
                {s}
              </button>
            ))}
          </div>
          <Protocol seat={seat} />
          <button
            className="is-run"
            onClick={() => stage(registerTrial(seat, crypto.randomUUID()))}
          >
            Freeze {seat}’s plan
          </button>
          <small>Freezing creates a local record. No simulation starts.</small>
          <details>
            <summary>Restore a plan or open a blind repeat</summary>
            <p>
              Use the digest sent separately by the custodian. Keep the first result away
              from the repeat operator.
            </p>
            <Pinned
              title="Saved plan"
              action="Review saved plan"
              apply={(json, pin) => stage(readPlan(json, pin))}
            />
          </details>
          <button onClick={() => open(true)}>Check two completed receipts</button>
          <details>
            <summary>Proposal archive and design credits</summary>
            <p>{designOrigin}</p>
            <p>{proposalBook.brief}</p>
            <Packet
              label="Save the four proposals"
              name="tone-proposals"
              value={proposalBook}
            />
          </details>
        </>
      )}
      <p className="is-notice">
        {toneScope} The built-in repeat uses the same software. Independent implementation
        and physical testing require separate work. Keep files private unless sharing is
        approved.
      </p>
    </section>
  );
}
