import { useState } from "react";
import { Confirm, Load, Packet } from "./StudyPackets";
import { type ReplicationReport } from "./blindReplication";
import {
  approveCapture,
  captureLimit,
  captureTemplate,
  comparePhysical,
  planPhysical,
  preparePhysicalComparison,
  readCaptureAssignment,
  readPhysicalRegistration,
  readPhysicalTask,
  readSimulation,
  registerPhysical,
  sealCaptures,
  type CaptureAssignment,
  type PhysicalComparison,
  type PhysicalPlan,
  type PhysicalReceipt,
  type PhysicalRegistration,
  type PhysicalReview,
  type PhysicalTask,
} from "./physicalComparison";

function Pinned({
  title,
  action,
  apply,
  limit = 32768,
}: {
  title: string;
  action: string;
  apply: (text: string, pin: string) => void;
  limit?: number;
}) {
  const [pin, setPin] = useState("");
  return (
    <div className="is-stack">
      <label>
        Expected digest for {title.toLowerCase()}
        <input
          placeholder="64 lowercase hex characters"
          spellCheck={false}
          autoComplete="off"
          maxLength={64}
          value={pin}
          onChange={(e) => setPin(e.target.value.trim())}
        />
      </label>
      <Load
        title={title}
        action={action}
        limit={limit}
        apply={(text) => apply(text, pin)}
      />
    </div>
  );
}

function Protocol({ task }: { task: PhysicalTask | PhysicalPlan }) {
  const { source, error, calibrationDigest, tolerance } = task.setup;
  return (
    <div className="is-sheet is-stack">
      <strong>
        {source === "synthetic" ? "Synthetic rehearsal" : "Operator-declared recordings"}{" "}
        · plate radii
      </strong>
      <p>{task.method}</p>
      <p>{task.criterion}</p>
      <p>
        Maximum position error {error} · contrast allowance ±{4 * error} · model tolerance
        ±{tolerance}
      </p>
      <small>Setup and calibration record</small>
      <code>{calibrationDigest}</code>
    </div>
  );
}

function Prepare({
  simulation,
  finish,
}: {
  simulation: ReplicationReport;
  finish: (r: PhysicalRegistration) => void;
}) {
  const [calibration, setCalibration] = useState(""),
    [error, setError] = useState(""),
    [tolerance, setTolerance] = useState("");
  const [synthetic, rehearse] = useState(false),
    [plan, freeze] = useState<PhysicalPlan>(),
    [invalid, fail] = useState(false);
  const operator = simulation.approval.operator;
  return (
    <>
      <p>
        Simulation record checked for {operator}. Model verdict · {simulation.outcome}.
        Keep this report private.
      </p>
      {plan ? (
        <>
          <Protocol task={plan} />
          <Confirm
            digest={plan.digest}
            label="Register comparison"
            onConfirm={(typedPrefix, reviewed) =>
              finish(registerPhysical(plan, { operator, typedPrefix, reviewed }))
            }
          >
            I am the custodian. I reviewed the calibration and fixed the criterion before
            receiving any observations. I will preserve this registration and keep the
            simulation private.
          </Confirm>
          <button onClick={() => freeze(undefined)}>Revise before registration</button>
        </>
      ) : (
        <>
          <p>
            Agree on the setup, calibration, placement error and tolerance with the
            independent operator before data collection. Exclude model results from that
            record.
          </p>
          <label>
            SHA-256 of the setup and calibration record
            <input
              value={calibration}
              maxLength={64}
              spellCheck={false}
              onChange={(e) => setCalibration(e.target.value.trim())}
            />
          </label>
          <div className="is-grid">
            <label>
              Maximum position error in plate radii
              <input
                type="number"
                min="0.000001"
                step="any"
                value={error}
                onChange={(e) => setError(e.target.value)}
              />
            </label>
            <label>
              Model tolerance in plate radii
              <input
                type="number"
                min="0"
                max="2"
                step="any"
                value={tolerance}
                onChange={(e) => setTolerance(e.target.value)}
              />
            </label>
          </div>
          <small>
            Include coordinate rounding in the error bound. The tolerance must exceed four
            times this bound and be at most two radii.
          </small>
          <label className="is-check">
            <input
              type="checkbox"
              checked={synthetic}
              onChange={(e) => rehearse(e.target.checked)}
            />
            Synthetic rehearsal only
          </label>
          <button
            onClick={() => {
              try {
                freeze(
                  planPhysical(
                    simulation,
                    {
                      source: synthetic ? "synthetic" : "recorded",
                      calibrationDigest: calibration,
                      error: Number(error),
                      tolerance: Number(tolerance),
                    },
                    crypto.randomUUID(),
                  ),
                );
                fail(false);
              } catch {
                fail(true);
              }
            }}
          >
            Review criterion
          </button>
          {invalid && (
            <p role="alert">
              Check the setup digest and both bounds. Use a position error of at least
              0.000001 and a browser that supports secure UUIDs.
            </p>
          )}
        </>
      )}
    </>
  );
}

const number = (value: number) => String(Number(value.toPrecision(6)));
function Results({ result: r }: { result: PhysicalComparison }) {
  const { observed, control } = r;
  return (
    <>
      <h4 role="status">
        {r.setup.source === "synthetic" ? "Rehearsal" : "Comparison"} · {r.outcome}
      </h4>
      <p className="is-quote">{r.reason}</p>
      <p>
        {r.scope} This compares one endpoint. It cannot establish that the simulated
        mechanism describes a physical plate.
      </p>
      <div className="is-grid">
        <div className="is-sheet">
          <strong>A/B excess · {r.direction}</strong>
          <p>
            {number(observed.between)} across − {number(observed.within)} within ={" "}
            {number(observed.excess)} plate radii.
          </p>
          <p>
            Range {number(r.low)} to {number(r.high)}, including block omissions and ±
            {number(r.allowance)} positional allowance.
          </p>
          <small>
            Largest shift {number(observed.largest.shift)} when omitting A
            {observed.largest.block} and B{observed.largest.block}.
          </small>
        </div>
        <div className="is-sheet">
          <strong>Same-order controls</strong>
          <p>
            C/D excess {number(control.excess)}. Largest absolute contrast{" "}
            {number(r.controlPeak)} against a limit of {number(r.allowance)}.
          </p>
          <small>
            Largest shift {number(control.largest.shift)} when omitting C
            {control.largest.block} and D{control.largest.block}.
          </small>
        </div>
      </div>
      <h4>Observation minus simulation · plate radii</h4>
      <div className="is-grid">
        {r.simulation.map((value, i) => {
          const delta = r.residuals[i]!;
          return (
            <div key={i} className="is-sheet">
              <strong>
                {i === 0 ? "Primary" : "Repeat"} · simulated excess {number(value)}
              </strong>
              <p>
                Across difference {number(delta.between)} · within difference{" "}
                {number(delta.within)} · excess difference {number(delta.excess)}
              </p>
              <p>
                Difference range {number(delta.low)} to {number(delta.high)} against ±
                {r.setup.tolerance}.
              </p>
              <small>
                {Math.abs(delta.between) > Math.abs(delta.within)
                  ? "Check order labels and timing first."
                  : "Check repeatability of initial preparation and registration first."}
              </small>
            </div>
          );
        })}
      </div>
      <p>
        Ranges describe sensitivity, not statistical confidence. Keep both input files
        with this private result. A revised criterion needs a new registration and new
        observations.
      </p>
      <Packet
        name="physical-comparison"
        label="Save comparison and diagnostics"
        value={r}
      />
    </>
  );
}

function Review({ registration: r }: { registration: PhysicalRegistration }) {
  const [request, stage] = useState<PhysicalReview>(),
    [result, finish] = useState<PhysicalComparison>();
  if (result) return <Results result={result} />;
  if (request)
    return (
      <>
        <Protocol task={r.task} />
        <p>
          Sealed by {request.receipt.assignment.approval.operator}. Check the 24 source
          digests against the capture log before disclosure.
        </p>
        <details>
          <summary>Review capture log</summary>
          {request.receipt.data.captures.map((c) => (
            <p key={c.slot}>
              {c.slot} · {c.capturedAt}
              <br />
              <code>{c.captureDigest}</code>
            </p>
          ))}
        </details>
        <Confirm
          digest={request.digest}
          label="Compare and disclose"
          onConfirm={(typedPrefix, reviewed) =>
            finish(
              comparePhysical(request, {
                operator: r.approval.operator,
                reviewed,
                typedPrefix,
              }),
            )
          }
        >
          I am the custodian. I checked the records and approve the registered comparison.
        </Confirm>
        <button onClick={() => stage(undefined)}>Replace return packet</button>
      </>
    );
  return (
    <>
      <p>
        Save the private registration and retain its digest separately. Give the operator
        only the blind task. Send its digest separately for verification.
      </p>
      <div className="is-grid">
        <div className="is-stack is-sheet">
          <strong>Private registration</strong>
          <code>{r.digest}</code>
          <Packet
            name="physical-registration"
            value={r}
            label="Save private registration"
          />
        </div>
        <div className="is-stack is-sheet">
          <strong>Blind task</strong>
          <code>{r.task.digest}</code>
          <Packet name="physical-task" value={r.task} label="Save blind task" />
        </div>
      </div>
      <h4>When the independent operator returns</h4>
      <Pinned
        title="Sealed return"
        action="Check observations"
        limit={captureLimit}
        apply={(text, pin) => stage(preparePhysicalComparison(r, text, pin))}
      />
    </>
  );
}
function Custodian() {
  const [report, load] = useState<ReplicationReport>(),
    [registration, acceptRegistration] = useState<PhysicalRegistration>();
  if (registration) return <Review registration={registration} />;
  if (report) return <Prepare simulation={report} finish={acceptRegistration} />;
  return (
    <>
      <p>
        Use the comparison JSON saved after Studio’s verified replay and a digest from
        your trusted copy. This checks seals without rerunning the simulation.
      </p>
      <Pinned
        title="Simulation report"
        action="Check simulation"
        apply={(text, pin) => load(readSimulation(text, pin))}
      />
      <details>
        <summary>Resume a registered comparison</summary>
        <Pinned
          title="Private registration"
          action="Resume comparison"
          apply={(text, pin) => acceptRegistration(readPhysicalRegistration(text, pin))}
        />
      </details>
    </>
  );
}

function Observer() {
  const [task, assign] = useState<PhysicalTask>(),
    [assignment, confirm] = useState<CaptureAssignment>();
  const [operator, setOperator] = useState(""),
    [receipt, seal] = useState<PhysicalReceipt>();
  if (receipt)
    return (
      <>
        <p role="status">
          Observations sealed. Return this file to the custodian and send its digest
          through a separate channel. Keep original recordings private.
        </p>
        <code>{receipt.digest}</code>
        <Packet name="physical-return" value={receipt} label="Save sealed return" />
      </>
    );
  if (assignment)
    return (
      <>
        <Protocol task={assignment.task} />
        <p>
          Retain the assignment and its digest for resuming. Download the blank template.
          Each slot needs its original capture digest, UTC time and 512 distinct x,y
          centers in millionths of the plate radius.
        </p>
        <code>{assignment.digest}</code>
        <Packet
          name="capture-assignment"
          value={assignment}
          label="Save approved assignment"
        />
        <Packet
          name="grain-centers"
          value={captureTemplate(assignment)}
          label="Save blank coordinate template"
        />
        <details>
          <summary>Coordinate format</summary>
          <p>
            Preserve slot order, setup and units. Fill each xy array with 1,024 integers
            alternating x and y, with the origin at the plate center. Each pair must lie
            within a radius of 1,000,000. Use UTC timestamps with milliseconds and a final
            Z. Never reuse a capture or a set of coordinates.
          </p>
        </details>
        <Load
          title="Completed coordinates"
          action="Check and seal observations"
          limit={captureLimit}
          apply={(text) => seal(sealCaptures(assignment, text))}
        />
      </>
    );
  if (task)
    return (
      <>
        <Protocol task={task} />
        <label>
          Independent operator role label
          <input
            value={operator}
            autoComplete="off"
            maxLength={64}
            onChange={(e) => setOperator(e.target.value)}
          />
        </label>
        <small>
          Choose a distinct role with letters, digits, dots, underscores or hyphens. Do
          not enter personal details.
        </small>
        <Confirm
          key={operator}
          digest={task.digest}
          label="Approve capture plan"
          onConfirm={(typedPrefix, reviewed) =>
            confirm(approveCapture(task, { operator, reviewed, typedPrefix }))
          }
        >
          I am independent of the simulation operators and have not seen their results. I
          checked the setup and approve this plan before collection. I will obtain
          separate permission for any physical work.
        </Confirm>
      </>
    );
  return (
    <>
      <p>
        Use a clean workspace and decline if you have seen the simulation. Check the
        digest through a separate channel before entering any observations.
      </p>
      <Pinned
        title="Blind physical task"
        action="Review capture protocol"
        apply={(text, pin) => assign(readPhysicalTask(text, pin))}
      />
      <details>
        <summary>Resume after collection</summary>
        <Pinned
          title="Approved assignment"
          action="Resume recording review"
          apply={(text, pin) => confirm(readCaptureAssignment(text, pin))}
        />
      </details>
    </>
  );
}

export function CenterPalimpsest() {
  const [role, choose] = useState<"custodian" | "observer">();
  return (
    <section className="is-stack">
      <h3>Palimpsest · model and plate</h3>
      <p>
        Does reversing tone order change the final pattern by the amount the simulation
        predicts? Compare endpoints from an independent operator. This offline tool
        analyzes supplied files and controls no devices.
      </p>
      {!role ? (
        <div className="is-grid">
          <button onClick={() => choose("custodian")}>
            Register or compare as custodian
          </button>
          <button onClick={() => choose("observer")}>
            Open an independent capture task
          </button>
        </div>
      ) : role === "custodian" ? (
        <Custodian />
      ) : (
        <Observer />
      )}
      {role && (
        <p className="is-notice">
          Save files before leaving. Use separate workspaces for the two roles. Digests
          check consistency. They cannot establish identity, timing or independence.
        </p>
      )}
    </section>
  );
}
