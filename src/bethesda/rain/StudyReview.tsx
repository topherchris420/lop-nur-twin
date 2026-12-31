import { useState } from "react";
import {
  PERSPECTIVES,
  isPerspective,
  type Perspective,
} from "../../rain/meeting/perspectives";
import type { IndependentReveal } from "../../rain/curiosity/independent";
import { readInstrumentSummary, type InstrumentSummary } from "./instrumentSummary";
import { Load, Packet, savePacket } from "./StudyPackets";
import {
  bulletin,
  oppose,
  prepareReview,
  palimpsestQuestion,
  type Challenge,
} from "./reviewDossier";
import { type ReplicationReport } from "./blindReplication";
import { Replication } from "./StudyReplication";
import { StudyFoundry } from "./StudyFoundry";

function Opposition({
  round,
  lock,
}: {
  round: IndependentReveal;
  lock: (challenge: Challenge) => void;
}) {
  const [seat, choose] = useState<Perspective>("James"),
    [alternative, write] = useState(""),
    [check, propose] = useState(""),
    [error, fail] = useState(false);
  const target = round.replies.find((r) => r.seat === seat);
  return (
    <section className="is-stack">
      <h3>Opposition review</h3>
      <p>
        Before any trial, give the strongest competing explanation a fair hearing.
        Preserve the original reply and write a check that could distinguish the two.
      </p>
      <label>
        Whose conclusion will you challenge?
        <select
          value={seat}
          onChange={(e) => {
            const value = e.target.value;
            if (isPerspective(value)) {
              choose(value);
              write("");
              propose("");
            }
          }}
        >
          {PERSPECTIVES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <p className="is-quote">{target?.conclusion}</p>
      <label>
        Competing explanation
        <input
          maxLength={500}
          value={alternative}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <label>
        Distinguishing check
        <input maxLength={500} value={check} onChange={(e) => propose(e.target.value)} />
      </label>
      <button
        disabled={!alternative.trim() || !check.trim()}
        onClick={() => {
          try {
            lock(oppose(round, seat, alternative.trim(), check.trim()));
          } catch {
            fail(true);
          }
        }}
      >
        Record challenge
      </button>
      {error && <p role="alert">Write two distinct, printable lines.</p>}
    </section>
  );
}

function WriteUp({
  round,
  challenge,
  report,
}: {
  round: IndependentReveal;
  challenge: Challenge;
  report: ReplicationReport | null;
}) {
  const [instrument, attach] = useState<InstrumentSummary | null>(null);
  const [finding, write] = useState(""),
    [dissent, retain] = useState(""),
    [draft, show] = useState<ReturnType<typeof prepareReview>>(),
    [error, fail] = useState(false);
  return (
    <section className="is-stack">
      <h3>Bulletin &amp; institutional memory</h3>
      <p>
        Standing · {report?.outcome ?? "unreplicated"}. Remove identifying information
        from the summary. The private archive includes original responses and provenance.
      </p>
      {draft ? (
        <>
          <pre>{bulletin(draft)}</pre>
          <button
            onClick={() =>
              savePacket(
                "rain-bulletin-draft.txt",
                bulletin(draft),
                "text/plain;charset=utf-8",
              )
            }
          >
            Save private bulletin
          </button>
          <Packet
            name="review-archive"
            label="Save complete private archive"
            value={draft}
          />
          <button onClick={() => show(undefined)}>Edit summary</button>
          <h4>For a separate journal reviewer</h4>
          <p>
            Check the question, finding, dissent and references below. Import only this
            summary with the local Studio memory tool. A reviewer can approve, reject or
            revoke reuse. No journal entries are written here.
          </p>
          <pre>{JSON.stringify(draft.summary, null, 2)}</pre>
          <Packet name="memory" label="Save memory proposal" value={draft.summary} />
        </>
      ) : (
        <>
          <details>
            <summary>
              Optional sensor summary ·{" "}
              {instrument ? instrument.source : "offline CSV bench"}
            </summary>
            <p>
              Use an existing, separately approved bench export for this round. Include
              its declared origin in your finding. It cannot change the simulation
              verdict.
            </p>
            {instrument ? (
              <>
                <p>
                  {instrument.kind} · {instrument.stats.count} samples · RMS{" "}
                  {instrument.stats.rms} {instrument.unit}. Source and calibration
                  unverified.
                </p>
                <pre>{JSON.stringify(instrument, null, 2)}</pre>
                <button onClick={() => attach(null)}>Remove sensor record</button>
              </>
            ) : (
              <Load
                title="Instrument summary"
                limit={8192}
                action="Attach sensor record"
                apply={(json) => attach(readInstrumentSummary(json, round.digest))}
              />
            )}
          </details>
          <label>
            What did you learn?
            <input
              maxLength={600}
              value={finding}
              onChange={(e) => write(e.target.value)}
            />
          </label>
          <label>
            What remains disputed or unknown?
            <input
              maxLength={400}
              value={dissent}
              onChange={(e) => retain(e.target.value)}
            />
          </label>
          <button
            disabled={!finding.trim() || !dissent.trim()}
            onClick={() => {
              try {
                show(
                  prepareReview(
                    round,
                    challenge,
                    report,
                    finding.trim(),
                    dissent.trim(),
                    instrument,
                  ),
                );
                fail(false);
              } catch {
                fail(true);
              }
            }}
          >
            Preview private draft
          </button>
          {error && (
            <p role="alert">
              Check the provenance and printable, single-line summary fields. Questions
              must fit 500 characters.
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function StudyReview({ round }: { round: IndependentReveal }) {
  const [challenge, lock] = useState<Challenge>(),
    [report, finish] = useState<ReplicationReport>(),
    [path, choose] = useState<"compare" | "summarize">();
  const eligible = round.question === palimpsestQuestion;
  return (
    <div className="is-stack">
      <h3>Four first readings</h3>
      <p className="is-quote">{round.question}</p>
      <small>Round digest · {round.digest}</small>
      <Packet label="Save private round" value={round} name="round" />
      <div className="is-grid">
        {round.replies.map((r) => (
          <section key={r.seat} className="is-sheet is-stack">
            <h4>
              {r.seat} · {r.attribution} {r.model}
            </h4>
            <p>{r.conclusion}</p>
            <strong>What could change this view?</strong>
            <p>{r.falsifier}</p>
          </section>
        ))}
      </div>
      {!challenge ? (
        <Opposition round={round} lock={lock} />
      ) : (
        <>
          <div className="is-sheet is-stack">
            <h4>Challenge to {challenge.seat}</h4>
            <p>{challenge.alternative}</p>
            <p>Proposed check · {challenge.check}</p>
            <Packet name="opposition" label="Save opposition" value={challenge} />
          </div>
          {eligible && !path && (
            <>
              <h3>Choose the scope of this review</h3>
              <p>
                The built-in comparison supports this Palimpsest question only. Check that
                its method fits your question. A proposed check is never executed as an
                instruction.
              </p>
              <button onClick={() => choose("compare")}>
                Plan or resume a blinded comparison
              </button>
              <button onClick={() => choose("summarize")}>
                Document without replication
              </button>
            </>
          )}
          {path === "compare" && !report && (
            <Replication
              studyId={round.brief.id}
              roundDigest={round.digest}
              finish={finish}
            />
          )}
          {report && (
            <>
              <h3>Comparison · {report.outcome}</h3>
              <p role="status">
                Primary excess {report.primaryExcess} · Repeat excess{" "}
                {report.repeatExcess} plate radii. {report.scope}
              </p>
              <Packet value={report} label="Save verified comparison" name="comparison" />
              <StudyFoundry report={report} />
            </>
          )}
          {(!eligible || path === "summarize" || report) && (
            <WriteUp challenge={challenge} round={round} report={report ?? null} />
          )}
        </>
      )}
    </div>
  );
}
