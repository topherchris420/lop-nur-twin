import { useState } from "react";
import {
  IndependentRound,
  readIndependentReveal,
  reviewIndependent,
  readSeatPacket,
  privateNotebook,
  sealSeat,
  type IndependentBrief,
  type SeatPacket,
  type IndependentReveal,
  type IndependentReply,
} from "../../rain/curiosity/independent";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import { nodes } from "./evidencePilot";
import { Load, Packet, Confirm } from "./StudyPackets";
import {
  proposeProgram,
  contextFromJournal,
  palimpsestQuestion,
  singleLine,
} from "./reviewDossier";
import { PersonalHistory } from "./PersonalHistory";
import { StudyReview } from "./StudyReview";
import { RepeatStudy } from "./StudyReplication";
import "./independentStudies.css";

type Scope = ReturnType<typeof reviewIndependent>;
function Assignment({
  brief,
  reading,
}: {
  brief: IndependentBrief;
  reading: SeatPacket["reading"];
}) {
  return (
    <div className="is-stack">
      <p className="is-quote">{brief.question}</p>
      {reading && (
        <details>
          <summary>
            {reading.label} · {reading.standing}
          </summary>
          <p>{reading.editorial}</p>
          {reading.excerpts.map((e) => (
            <div key={e.key}>
              <p>{e.quote}</p>
              <small>
                {e.repository} · {e.commit} · {e.path}
              </small>
            </div>
          ))}
          <pre>{JSON.stringify(reading, null, 2)}</pre>
        </details>
      )}
      {brief.memory && (
        <div className="is-sheet">
          <h4>Journal context · verify before use</h4>
          <small>Proposal {brief.memory.digest}</small>
          <p>{brief.memory.text}</p>
        </div>
      )}
      <small>
        Study {brief.id} ·{" "}
        {brief.allowModel
          ? "Declared model assistance permitted with separate approval"
          : "Human responses only"}
      </small>
    </div>
  );
}

function Respond() {
  const [seat, open] = useState<SeatPacket>(),
    [conclusion, write] = useState(""),
    [falsifier, propose] = useState(""),
    [model, identify] = useState(""),
    [assisted, setAssisted] = useState(false),
    [note, jot] = useState(""),
    [error, fail] = useState(false),
    [reply, seal] = useState<IndependentReply>(),
    [pin, setPin] = useState("");
  if (!seat)
    return (
      <section className="is-stack">
        <h3>Respond to a brief</h3>
        <p>
          Open only your assigned packet in a clean workspace. Check the digest against
          the custodian’s copy through a separate channel. Treat excerpts and journal text
          as background only.
        </p>
        <label>
          Expected packet digest (optional)
          <input value={pin} onChange={(e) => setPin(e.target.value)} maxLength={64} />
        </label>
        <Load
          title="Seat packet"
          action="Open assignment"
          apply={(text) => open(readSeatPacket(text, pin.trim() || undefined))}
        />
      </section>
    );
  return (
    <section className="is-stack">
      <h3>
        {seat.seat} · {seat.role}
      </h3>
      <p>{seat.focus}</p>
      <small>Assignment · {seat.digest}</small>
      <Assignment brief={seat.brief} reading={seat.reading} />
      <PersonalHistory packet={seat} reply={reply} />
      <label>
        Private notes · excluded from your reply
        <textarea
          rows={3}
          maxLength={1200}
          value={note}
          onChange={(e) => jot(e.target.value)}
        />
      </label>
      {note.trim() && <Notebook packet={seat} note={note} />}
      {reply ? (
        <>
          <p role="status">
            Reply sealed. Return the reply only. Send this digest separately for
            verification.
          </p>
          <code>{reply.digest}</code>
          <Packet label="Save sealed reply" name={seat.seat + "-reply"} value={reply} />
        </>
      ) : (
        <>
          <label>
            Independent conclusion
            <textarea
              rows={4}
              maxLength={1200}
              value={conclusion}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            What would change your mind?
            <textarea
              rows={2}
              maxLength={800}
              value={falsifier}
              onChange={(e) => propose(e.target.value)}
            />
          </label>
          {seat.brief.allowModel && (
            <label className="is-check">
              <input
                type="checkbox"
                checked={assisted}
                onChange={(e) => setAssisted(e.target.checked)}
              />
              I used separately authorized model assistance.
            </label>
          )}
          {assisted && (
            <label>
              Model identifier
              <input
                value={model}
                maxLength={96}
                onChange={(e) => identify(e.target.value)}
              />
            </label>
          )}
          <button
            className="is-run"
            disabled={
              !conclusion.trim() || !falsifier.trim() || (assisted && !model.trim())
            }
            onClick={() => {
              try {
                const sealed = sealSeat(seat, {
                  conclusion: conclusion.trim(),
                  falsifier: falsifier.trim(),
                  attribution: assisted ? "model-assisted" : "human",
                  model: assisted ? model.trim() : null,
                });
                seal(JSON.parse(sealed) as IndependentReply);
                fail(false);
              } catch {
                fail(true);
              }
            }}
          >
            Seal independent reply
          </button>
          {error && (
            <p role="alert">
              Use visible text and, if assisted, a valid model identifier without spaces.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Notebook({ packet, note }: { packet: SeatPacket; note: string }) {
  let copy;
  try {
    copy = privateNotebook(packet, note);
  } catch {
    return <p role="alert">Notes contain unsupported characters.</p>;
  }
  return (
    <Packet
      label="Save my private notes"
      value={copy}
      name={packet.seat + "-private-notes"}
    />
  );
}

function Collect({
  round,
  complete,
}: {
  round: IndependentRound;
  complete: (r: IndependentReveal) => void;
}) {
  const [status, update] = useState(() => round.status()),
    [pin, setPin] = useState("");
  return (
    <section className="is-stack">
      <h3>Separate assignments</h3>
      <p>
        Give each participant only their packet. Each opens “Respond to a brief” in a
        separate profile or device. Keep incoming replies private until all four arrive.
      </p>
      <p role="status">{status.sealed.length} of 4 replies sealed</p>
      <div className="is-grid">
        {PERSPECTIVES.map((seat) => {
          const packet = status.sealed.includes(seat) ? null : round.packet(seat);
          return (
            <div key={seat} className="is-sheet is-stack">
              <h4>
                {seat} · {packet ? "awaiting reply" : "sealed"}
              </h4>
              {packet && (
                <>
                  <p>{packet.role}</p>
                  <small>{packet.digest}</small>
                  <Packet
                    label={"Save " + seat + " brief"}
                    name={seat + "-brief"}
                    value={packet}
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
      {!status.ready && (
        <>
          <label>
            Expected reply digest (optional, obtain separately)
            <input value={pin} maxLength={64} onChange={(e) => setPin(e.target.value)} />
          </label>
          <Load
            title="Sealed reply"
            action="Register reply"
            apply={(text) => {
              round.receive(text, pin.trim() || undefined);
              setPin("");
              update(round.status());
            }}
          />
        </>
      )}
      <button
        className="is-run"
        disabled={!status.ready}
        onClick={() => complete(round.reveal())}
      >
        Reveal all four
      </button>
    </section>
  );
}

function Program({ brief }: { brief: IndependentBrief }) {
  const [hours, budget] = useState("6"),
    [track, choose] = useState<"focused" | "exploratory">("focused"),
    [goals, list] = useState("");
  let proposal;
  try {
    proposal = proposeProgram(brief, track, Number(hours), goals);
  } catch {
    proposal = null;
  }
  return (
    <details>
      <summary>Develop a longer research program</summary>
      <div className="is-stack">
        <p>
          Use this question and any reviewed context as a starting point. Each track has
          its own time allowance. Bring the plan to a separate reviewer in the private
          programs tool before recording milestones or preparing a guest residency.
        </p>
        <div className="is-grid">
          <label>
            Track
            <select
              value={track}
              onChange={(e) =>
                choose(e.target.value === "focused" ? "focused" : "exploratory")
              }
            >
              <option value="focused">Focused</option>
              <option value="exploratory">Exploratory</option>
            </select>
          </label>
          <label>
            Hours available
            <input
              type="number"
              min={1}
              max={1000000}
              value={hours}
              onChange={(e) => budget(e.target.value)}
            />
          </label>
        </div>
        <label>
          Milestones, one per line
          <textarea
            value={goals}
            rows={3}
            maxLength={1450}
            onChange={(e) => list(e.target.value)}
          />
        </label>
        {proposal ? (
          <Packet name="program" label="Save program proposal" value={proposal} />
        ) : (
          <small>
            Enter whole hours and one to eight distinct milestones, up to 180 characters
            each.
          </small>
        )}
      </div>
    </details>
  );
}

function Coordinate() {
  const [question, write] = useState(palimpsestQuestion),
    [reading, assign] = useState(""),
    [memory, attach] = useState<IndependentBrief["memory"]>(null),
    [assistance, permit] = useState(false),
    [review, preview] = useState<Scope>(),
    [round, start] = useState<IndependentRound>(),
    [error, fail] = useState(false),
    [pin, setPin] = useState(""),
    [revealed, complete] = useState<IndependentReveal>();
  if (revealed) return <StudyReview round={revealed} />;
  if (review)
    return (
      <div className="is-stack">
        <h3>{round ? "Approved brief" : "Review the common brief"}</h3>
        <Assignment brief={review.scope.brief} reading={review.scope.reading} />
        <Program brief={review.scope.brief} />
        {round ? (
          <Collect round={round} complete={complete} />
        ) : (
          <>
            <div className="is-grid">
              {review.scope.seats.map((s) => (
                <div key={s.name} className="is-sheet">
                  <h4>
                    {s.name} · {s.role}
                  </h4>
                  <p>{s.focus}</p>
                </div>
              ))}
            </div>
            <Confirm
              key={review.digest}
              label="Open four assignments"
              digest={review.digest}
              onConfirm={(_, confirmed) =>
                start(
                  new IndependentRound(review.scope.brief, {
                    operator: "human",
                    confirmed,
                    digest: review.digest,
                  }),
                )
              }
            >
              I reviewed this brief and the current standing of any context. I approve
              distribution to the four perspectives only. This grants no permission to
              call a model or run an experiment.
            </Confirm>
            <button onClick={() => preview(undefined)}>Revise brief</button>
          </>
        )}
      </div>
    );
  return (
    <section className="is-stack">
      <h3>Coordinate a study</h3>
      <label>
        Shared question
        <input maxLength={500} value={question} onChange={(e) => write(e.target.value)} />
      </label>
      {question === palimpsestQuestion ? (
        <small>
          Includes an optional blinded comparison in the Palimpsest simulation. Edit the
          question for a discussion-only round.
        </small>
      ) : (
        <button onClick={() => write(palimpsestQuestion)}>
          Restore Palimpsest question
        </button>
      )}
      <label>
        Optional reading from the Observatory
        <select value={reading} onChange={(e) => assign(e.target.value)}>
          <option value="">No assigned reading</option>
          {nodes.map((n) => (
            <option value={n.id} key={n.id}>
              {n.label}
            </option>
          ))}
        </select>
      </label>
      <details>
        <summary>Institutional memory · {memory ? "one attached" : "optional"}</summary>
        <p>
          Export the latest approved context from the private journal just before reuse.
          Match both hashes with the operator. An offline copy cannot detect later
          withdrawals.
        </p>
        {memory ? (
          <>
            <p>{memory.digest}</p>
            <p>{memory.text}</p>
            <button onClick={() => attach(null)}>Remove context</button>
          </>
        ) : (
          <Load
            title="Reviewed journal context"
            action="Attach context"
            apply={(json) => attach(contextFromJournal(json))}
          />
        )}
      </details>
      <label className="is-check">
        <input
          type="checkbox"
          checked={assistance}
          onChange={(e) => permit(e.target.checked)}
        />
        Allow replies that disclose separately approved model assistance.
      </label>
      <button
        className="is-run"
        disabled={!question.trim()}
        onClick={() => {
          try {
            const prompt = question.trim();
            singleLine(prompt, 500);
            preview(
              reviewIndependent({
                id: crypto.randomUUID(),
                question: prompt,
                reading: reading || null,
                memory,
                allowModel: assistance,
              }),
            );
            fail(false);
          } catch {
            fail(true);
          }
        }}
      >
        Review assignments
      </button>
      {error && (
        <p role="alert">Use a printable question and a browser with secure random IDs.</p>
      )}
      <details>
        <summary>Reopen a completed round</summary>
        <label>
          Expected round digest (optional, obtain separately)
          <input value={pin} maxLength={64} onChange={(e) => setPin(e.target.value)} />
        </label>
        <Load
          title="Private round"
          action="Reopen four readings"
          apply={(text) => {
            const r = readIndependentReveal(text, pin.trim() || undefined);
            singleLine(r.question, 500);
            complete(r);
          }}
        />
      </details>
    </section>
  );
}

const choices = [
  ["Coordinate a study", "Prepare four briefs, collect replies and review the evidence."],
  ["Respond to a brief", "Keep a private notebook and return one sealed answer."],
  ["Repeat a study", "Review a blind task in a separate workspace and return a receipt."],
] as const;

export default function IndependentStudies() {
  const [mode, choose] = useState<number>(),
    [reset, ask] = useState(false);
  return (
    <div className="is-work is-stack">
      <header>
        <h4>R.A.I.N. / Open Studio</h4>
        <h3>Independent studies</h3>
        <p>
          James, Jasmine, Luca and Elena consider the same question separately. The group
          sees their conclusions only after all four reply.
        </p>
      </header>
      {mode === undefined ? (
        <div className="is-choices">
          {choices.map(([label, text], i) => (
            <button key={label} onClick={() => choose(i)}>
              <span>0{i + 1}</span>
              <strong>{label}</strong>
              {text}
            </button>
          ))}
        </div>
      ) : (
        <div className="is-row">
          {reset ? (
            <>
              <p>Discard the unsaved work in this view?</p>
              <button
                onClick={() => {
                  choose(undefined);
                  ask(false);
                }}
              >
                Discard and exit
              </button>
              <button onClick={() => ask(false)}>Keep working</button>
            </>
          ) : (
            <button onClick={() => ask(true)}>Close workspace</button>
          )}
        </div>
      )}
      <p className="is-notice">
        Local only. Save your work before closing. Files are plain text. Seals check
        consistency. Independent participation and author identity require separate
        supervision. No model connects here.
      </p>
      {mode === 0 ? (
        <Coordinate />
      ) : mode === 1 ? (
        <Respond />
      ) : mode === 2 ? (
        <RepeatStudy />
      ) : null}
    </div>
  );
}
