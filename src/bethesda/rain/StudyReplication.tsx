import { useState } from "react";
import {
  planReplication,
  readBlindTask,
  runPrimary,
  readPrimary,
  runBlind,
  stageComparison,
  unblind,
  type BlindTask,
  type BlindReceipt,
  type ReplicationPlan,
  type PrimaryRun,
  type PendingComparison,
  type ReplicationReport,
} from "./blindReplication";
import { Confirm, Load, Packet } from "./StudyPackets";

export function RepeatStudy() {
  const [task, assign] = useState<BlindTask>(),
    [receipt, complete] = useState<BlindReceipt>();
  return (
    <section className="is-stack">
      <h3>Repeat a study</h3>
      <p>
        Use a clean workspace. Decline if you have seen the original result, its private
        plan or the first readings. Only the blind task belongs here.
      </p>
      {!task ? (
        <Load
          title="Blind task"
          limit={16384}
          action="Review method"
          apply={(json) => assign(readBlindTask(json))}
        />
      ) : (
        <>
          <p>{task.protocol}</p>
          <p>Repeat block starts at seed {task.seed}. Role · Replicator</p>
          {receipt ? (
            <>
              <p role="status">
                Repeat recorded. Return only this receipt to the custodian.
              </p>
              <Packet name="repeat" value={receipt} label="Save repeat receipt" />
            </>
          ) : (
            <Confirm
              key={task.digest}
              label="Run repeat"
              digest={task.digest}
              onConfirm={(typedPrefix, reviewed) =>
                complete(
                  runBlind(task, { operator: "Replicator", reviewed, typedPrefix }),
                )
              }
            >
              I am a separate operator. I have reviewed the method without the first
              result and approve this simulated repeat.
            </Confirm>
          )}
        </>
      )}
    </section>
  );
}

export function Replication({
  studyId,
  roundDigest,
  finish,
}: {
  studyId: string;
  roundDigest: string;
  finish: (r: ReplicationReport) => void;
}) {
  const [first, setFirst] = useState(""),
    [second, setSecond] = useState(""),
    [plan, freeze] = useState<ReplicationPlan>(),
    [primary, record] = useState<PrimaryRun>(),
    [pending, stage] = useState<PendingComparison>(),
    [error, fail] = useState(false);
  return (
    <section className="is-stack">
      <h3>Blinded replication</h3>
      {!primary ? (
        !plan ? (
          <>
            <p>
              Choose two non-overlapping blocks of six starting seeds. Each start must be
              between 1 and 999999. Save the private files separately.
            </p>
            <div className="is-grid">
              <label>
                Primary start
                <input
                  type="number"
                  min="1"
                  max="999999"
                  value={first}
                  onChange={(e) => setFirst(e.target.value)}
                />
              </label>
              <label>
                Repeat start
                <input
                  type="number"
                  min="1"
                  max="999999"
                  value={second}
                  onChange={(e) => setSecond(e.target.value)}
                />
              </label>
            </div>
            <button
              onClick={() => {
                try {
                  freeze(
                    planReplication(Number(first), Number(second), studyId, roundDigest),
                  );
                  fail(false);
                } catch {
                  fail(true);
                }
              }}
            >
              Review both seed blocks
            </button>
            {error && (
              <p role="alert">
                Use valid, non-overlapping blocks and a study created in this workspace.
              </p>
            )}
            <details>
              <summary>Resume from the saved primary</summary>
              <Load
                title="Private primary"
                action="Restore first run"
                limit={16384}
                apply={(text) => {
                  const loaded = readPrimary(text);
                  if (
                    loaded.plan.studyId !== studyId ||
                    loaded.plan.roundDigest !== roundDigest
                  )
                    throw new Error();
                  record(loaded);
                }}
              />
            </details>
          </>
        ) : (
          <>
            <p>{plan.protocol}</p>
            <p>
              Primary start {plan.primarySeed} · Repeat start {plan.repeatSeed} ·
              Custodian
            </p>
            <Packet name="private-plan" label="Save private plan" value={plan} />
            <Confirm
              key={plan.digest}
              label="Run primary"
              digest={plan.digest}
              onConfirm={(typedPrefix, reviewed) =>
                record(runPrimary(plan, { operator: "Custodian", typedPrefix, reviewed }))
              }
            >
              I approve the first simulated run under this plan. I will keep its results
              and private records from the replicator.
            </Confirm>
            <button onClick={() => freeze(undefined)}>Revise plan</button>
          </>
        )
      ) : (
        <>
          <p>
            Send only the blind task to a second operator in a fresh workspace. Ask them
            to choose “Repeat a study”. Keep the primary file and independent round
            private.
          </p>
          <Packet value={primary.task} name="blind-task" label="Save blind task" />
          <Packet value={primary} name="private-primary" label="Save private primary" />
          {!pending ? (
            <Load
              title="Returned repeat receipt"
              limit={16384}
              action="Check receipt"
              apply={(json) => stage(stageComparison(primary, json))}
            />
          ) : (
            <>
              <p>{primary.plan.protocol}</p>
              <p>
                Replay the primary from {primary.plan.primarySeed} and the repeat from{" "}
                {primary.plan.repeatSeed}. Both measurements must match exactly before
                comparison.
              </p>
              <small>
                Primary · {primary.digest}
                <br />
                Repeat · {pending.repeat.digest}
              </small>
              <Confirm
                key={pending.digest}
                label="Replay and unblind"
                digest={pending.digest}
                onConfirm={(typedPrefix, reviewed) =>
                  finish(
                    unblind(pending, {
                      operator: primary.approval.operator,
                      typedPrefix,
                      reviewed,
                    }),
                  )
                }
              >
                I am the original custodian. I reviewed the two records and approve both
                verification runs and disclosure of their comparison.
              </Confirm>
              <button onClick={() => stage(undefined)}>Replace receipt</button>
            </>
          )}
        </>
      )}
    </section>
  );
}
