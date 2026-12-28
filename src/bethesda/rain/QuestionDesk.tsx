import { useRef, useState } from "react";
import { OFFLINE_ROLES, type Perspective } from "../../rain/meeting/perspectives";
import { entry, passage } from "./evidencePilot";
import { Excerpt } from "./EvidencePilotView";
import {
  contradictions,
  decisions,
  draftQuestion,
  modelBytes,
  propose,
  questionContext,
  readModelPacket,
  recordReview,
  reviewFile,
  type ReviewBook,
  type Slate,
} from "./observatoryQuestions";
import "./observatoryQuestions.css";

export type QuestionLog = {
  current?: string;
  books: ReviewBook[];
  seat: Perspective;
};
export type QuestionDesk = {
  log: QuestionLog;
  update: (log: QuestionLog) => void;
  openNotebook: (seed: ReturnType<typeof draftQuestion>) => void;
};

const cases = contradictions();
const open = cases.filter((c) => c.claims.length);
const rounds = open.flatMap(({ edge, claims }) =>
  claims.map((c) => propose(edge.id, c.id)),
);
function download(book: ReviewBook) {
  const file = reviewFile(book);
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.download = "rain-review-" + file.digest.slice(0, 12) + ".json";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Review({
  book,
  seat,
  save,
  openNotebook,
}: {
  book: ReviewBook;
  seat: Perspective;
  save: (next: ReviewBook) => void;
  openNotebook: QuestionDesk["openNotebook"];
}) {
  const previous = book.history
    .slice()
    .reverse()
    .find((r) => r.seat === seat);
  const [decision, choose] = useState<(typeof decisions)[number]>(
    previous?.decision ?? "Defer",
  );
  const [reason, write] = useState("");
  const [error, fail] = useState(false);

  return (
    <div className="oq-review">
      <p>
        Keep a question for an editable notebook draft, defer it or decline it. Any
        experiment still needs separate human approval.
      </p>
      {book.history.length < 64 ? (
        <>
          <div className="oq-line">
            <label>
              Your decision
              <select
                value={decision}
                onChange={(e) => choose(e.target.value as typeof decision)}
              >
                {decisions.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Reason for this decision
              <input
                value={reason}
                maxLength={400}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <button
              disabled={!reason.trim()}
              onClick={() => {
                try {
                  save(recordReview(book, { seat, decision, reason: reason.trim() }));
                  write("");
                  fail(false);
                } catch {
                  fail(true);
                }
              }}
            >
              Record review
            </button>
          </div>
          {error && <p role="alert">Use visible text for the reason.</p>}
        </>
      ) : (
        <p>Review history full. Download this record to keep it.</p>
      )}
      <div role="status">
        {previous && (
          <p>
            Recorded · {previous.decision} · {previous.reason}
          </p>
        )}
      </div>
      {previous?.decision === "Keep for notebook" && (
        <button
          className="rg-run"
          disabled={!!reason || previous.decision !== decision}
          onClick={() => openNotebook(draftQuestion(book, seat))}
        >
          Prepare notebook draft
        </button>
      )}
    </div>
  );
}

function Questions({
  desk,
  book,
  select,
}: {
  desk: QuestionDesk;
  book: ReviewBook;
  select: (b: ReviewBook) => void;
}) {
  const { log, update, openNotebook } = desk;
  const { seat } = log;
  const { slate, history } = book;
  const context = questionContext(slate.edgeId, slate.claimId);
  const current = slate.proposals.find((p) => p.seat === seat)!;
  const [objection, target] = context.records;
  return (
    <>
      <div className="oq-case">
        <div>
          <div className="rg-kicker">Recorded contradiction</div>
          <h4>
            {objection!.label} <em>contradicts</em> {target!.label}
          </h4>
          <p>{context.reason}</p>
        </div>
        <div>
          <div className="rg-kicker">Still under review</div>
          <b>{context.path.map((id) => entry(id).label).join(" → ")}</b>
          <p>{entry(slate.claimId).note}</p>
        </div>
      </div>
      <details className="oq-sources">
        <summary>Read both sides and trace the claim</summary>
        {context.records.map((r, i) => (
          <section key={r.id}>
            <strong>
              {i === 0 ? "Objection" : i === 1 ? "Disputed step" : "Dependent claim"} ·{" "}
              {r.label} · {r.status}
            </strong>
            <p>{r.note}</p>
            {r.excerpts.map((e) => (
              <details key={e.key}>
                <summary>Passage · {e.key}</summary>
                <Excerpt id={e.key} />
              </details>
            ))}
          </section>
        ))}
        <code>Graph SHA-256 · {context.graph}</code>
      </details>
      {slate.model ? (
        <p className="oq-warning">
          Imported copy · {slate.model}. Authorship and interpretation are unverified.
          Check the citations before using a question.
        </p>
      ) : (
        <p>
          Each perspective reads the same records independently using offline rules. No
          live model is connected here.
        </p>
      )}
      <div className="oq-spread">
        <div className="oq-seats" role="group" aria-label="Proposing perspectives">
          {slate.proposals.map((p) => (
            <button
              key={p.seat}
              aria-pressed={p.seat === seat}
              onClick={() => update({ ...log, seat: p.seat })}
            >
              <b>{p.seat}</b>
              <span>
                {p.question === null
                  ? "Abstained"
                  : (history
                      .slice()
                      .reverse()
                      .find((r) => r.seat === p.seat)?.decision ?? "For review")}
              </span>
            </button>
          ))}
        </div>
        <section className="oq-card" key={seat} aria-label={seat + " proposal"}>
          <div className="rg-kicker">
            {seat} · {OFFLINE_ROLES[seat]}
          </div>
          <h4>{current.question ?? "No question proposed"}</h4>
          <p>{current.rationale}</p>
          <details>
            <summary>Inspect citations ({current.cites.length})</summary>
            {current.cites.map((k) => (
              <div key={k}>
                <b>
                  {k} · {passage(k).repository}
                </b>
                <Excerpt id={k} />
              </div>
            ))}
          </details>
          {current.question !== null && (
            <Review book={book} seat={seat} save={select} openNotebook={openNotebook} />
          )}
        </section>
      </div>
      <details>
        <summary>Review history for this set ({history.length})</summary>
        {history.length === 0 && <p>No decisions yet.</p>}
        <ol>
          {history.map((r, i) => (
            <li key={i}>
              <strong>
                {r.seat} · {r.decision}
              </strong>{" "}
              · {r.reason}
            </li>
          ))}
        </ol>
        <p>Decisions leave all graph records and previous reviews intact.</p>
      </details>
      <button onClick={() => download(book)}>Download review</button>
      <p>
        Includes all four responses, cited sources and review history for this set. Check
        private notes before sharing. Download before closing the studio or starting a new
        session.
      </p>
    </>
  );
}

export default function ObservatoryQuestions(desk: QuestionDesk) {
  const { log, update } = desk;
  const [message, tell] = useState("");
  const [busy, reading] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const imported = log.books.filter((b) => b.slate.model !== null);
  const first = rounds[0];
  const book =
    log.books.find((b) => b.slate.digest === log.current) ??
    (first && { slate: first, history: [] });
  function select(next: ReviewBook) {
    const other = log.books.filter((b) => b.slate.digest !== next.slate.digest);
    update({ seat: log.seat, current: next.slate.digest, books: [...other, next] });
  }
  function choose(s: Slate) {
    select(
      log.books.find((b) => b.slate.digest === s.digest) ?? { slate: s, history: [] },
    );
  }
  async function load(file: File) {
    reading(true);
    try {
      if (file.size > modelBytes) throw new Error();
      const data = readModelPacket(
        new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()),
      );
      if (!input.current) return;
      choose(data);
      tell("Opened an unverified copy. No decisions were imported.");
    } catch {
      tell("Could not open this set. Check the file, graph version and citations.");
    } finally {
      reading(false);
    }
  }
  return (
    <section className="oq ep" aria-label="Unresolved contradictions">
      <p className="rg-question">
        Which claims still need evidence? Follow each contradiction to a claim under
        review. The recorded objection stays on file.
      </p>
      {book ? (
        <>
          <div className="oq-tools">
            <label>
              Open implications · {open.length} contradictions
              <select
                disabled={busy}
                value={book.slate.digest}
                onChange={(e) => {
                  const found = [...rounds, ...imported.map((b) => b.slate)].find(
                    (r) => r.digest === e.target.value,
                  );
                  if (found) {
                    choose(found);
                    tell("");
                  }
                }}
              >
                {open.map(({ edge }) => (
                  <optgroup key={edge.id} label={entry(edge.from).label}>
                    {rounds
                      .filter((r) => r.edgeId === edge.id)
                      .map((r) => (
                        <option key={r.digest} value={r.digest}>
                          {entry(r.claimId).label}
                        </option>
                      ))}
                  </optgroup>
                ))}
                {imported.length > 0 && (
                  <optgroup label="Unverified imports">
                    {imported.map(({ slate: s }) => (
                      <option key={s.digest} value={s.digest}>
                        {entry(s.claimId).label} · {s.model} · {s.digest.slice(0, 6)}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <input
              hidden
              ref={input}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void load(file);
              }}
            />
            <button
              disabled={busy || imported.length >= 8}
              onClick={() => input.current?.click()}
            >
              Open local model file
            </button>
          </div>
          <div role="status">{busy ? "Checking file…" : message}</div>
          {imported.length >= 8 && (
            <p>Eight imported sets are open. Save your reviews before closing.</p>
          )}
          <fieldset disabled={busy}>
            <legend className="sr-only">Question review</legend>
            <Questions key={book.slate.digest} book={book} desk={desk} select={select} />
          </fieldset>
        </>
      ) : (
        <p>No contradictions with open implications in this reading.</p>
      )}
      <details>
        <summary>Excluded contradictions ({cases.length - open.length})</summary>
        {cases
          .filter((c) => !c.claims.length)
          .map(({ edge, withdrawn }) => (
            <section key={edge.id}>
              <strong>
                {entry(edge.from).label} → {entry(edge.to).label}
              </strong>
              <p>
                {withdrawn ? "Withdrawn" : "No remaining claim under review"} ·{" "}
                {edge.reason}
              </p>
              <p>{entry(edge.to).note}</p>
              {entry(edge.to).citations.map((k) => (
                <Excerpt key={k} id={k} />
              ))}
            </section>
          ))}
        <p>
          Only explicit contradiction links with an affected claim under review qualify.
          Negative results, limits and challenges keep their original status in the
          evidence pilot.
        </p>
      </details>
    </section>
  );
}
