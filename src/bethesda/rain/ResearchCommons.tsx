import { lazy, Suspense, useState } from "react";
import { MODEL_ROLES, type Perspective } from "../../rain/meeting/perspectives";
import {
  companion,
  episode,
  evidence,
  invitation,
  material,
  sourceOf,
  type Note,
} from "./commons";
import { RecordDetail, StudioReplay } from "./StudioReplay";
import { WindowWorksheet, Curves } from "./WindowWorksheet";
import type { Sheet } from "./worksheet";
import { Plate, Bench, Readings } from "./Instruments";
import type { Snapshot, Turn } from "./studioProtocol";
import type { Institution } from "./institution";
import type { QuestionLog } from "./QuestionDesk";
import type { Seed } from "./Curiosity";
import type { Room } from "./PalimpsestView";

const ResearchCenter = lazy(() => import("./ResearchCenter"));
const IndependentStudies = lazy(() => import("./IndependentStudies"));
const ResearchExchange = lazy(() => import("./ResearchExchange"));
const Curiosity = lazy(() => import("./Curiosity"));
const NocaAudit = lazy(() => import("./NocaAudit"));
const Palimpsest = lazy(() => import("./PalimpsestView"));
const ResearchGraph = lazy(() => import("./ResearchGraph"));
const VerificationWorkbench = lazy(() => import("./VerificationWorkbench"));
const CreativeExhibition = lazy(() => import("./CreativeExhibition"));
const UrbanStudio = lazy(() => import("./UrbanStudio"));
const Observatory = lazy(() => import("./Observatory"));
const StudioWorks = lazy(() => import("./ObservatoryRecord"));

type View =
  | "Board"
  | "Observatory"
  | "Exchange"
  | "Curiosity"
  | "Research Center"
  | "Independent studies"
  | "NOCA Audit"
  | "Notebooks"
  | "Workbench"
  | "Gallery"
  | "Archive"
  | "Replay"
  | "Urban Studio"
  | "Palimpsest";
const seats: Perspective[] = ["James", "Luca", "Jasmine", "Elena"];
const sections: View[] = ["Board", "Notebooks", "Workbench", "Gallery", "Archive"];
type Shelf = {
  notes: Note[];
  sessions: Snapshot[];
  sheets: Sheet[];
  observatory?: Institution;
};
type Props = {
  initial?: "Board" | "Observatory";
  session?: Snapshot;
  shelf: Shelf;
  file: (s: Sheet) => void;
  add: (n: Note) => void;
  record?: (s: Institution) => void;
  setup?: (question?: string) => void;
};
function Contribution({
  item: t,
  s,
  open,
  worksheet,
}: {
  item: Turn;
  s?: Snapshot;
  open?: (view: View) => void;
  worksheet?: () => void;
}) {
  const { name, turn, post: p } = t,
    board = s?.board ?? companion,
    a = p.salon;
  return (
    <article className="rc-post" data-seat={name}>
      <header>
        <b>{name}</b> <small>{MODEL_ROLES[name]}</small>
        <span>№ {String(turn).padStart(2, "0")}</span>
      </header>
      <p>{p.text}</p>
      {a?.question && <p className="rc-question">{a.question}</p>}
      <div className="rc-edges">
        <span>
          {p.move === "disagree" ? "Dissent" : p.move}
          {p.reply && " ↳ #" + p.reply}
        </span>
        {a?.invite && (
          <span>
            Invited {a.invite} · {invitation(board, t)}
          </span>
        )}
        {a?.response && (
          <span>
            {a.response.choice === "accept" ? "Joined" : "Declined"} #{a.response.turn}
          </span>
        )}
        {p.credit && <span>Credits #{p.credit}</span>}
      </div>
      {s && <p className="os-note">Steady A &gt; B · model hypothesis · {p.decision}</p>}
      {a?.experiment && (
        <details>
          <summary>{s ? "Proposed test · unrun" : "Test design · scripted"}</summary>
          <p>{a.experiment.test}</p>
          <p>
            <b>Would count against it</b>&ensp;{a.experiment.falsifier}
          </p>
        </details>
      )}
      {!s && a?.experiment && worksheet && (
        <button className="rc-link" onClick={worksheet}>
          Open the ten-second worksheet →
        </button>
      )}
      {p.artifact && open && (
        <button className="rc-link" onClick={() => open("Gallery")}>
          See {p.artifact.kind} in gallery →
        </button>
      )}
      <RecordDetail
        label={
          s ? "Cited simulation · " + p.cite + " window" : "Source material · simulated"
        }
        value={material(t, s)}
      />
    </article>
  );
}
function OpenQuestions({ s, setup }: Pick<Props, "setup"> & { s?: Snapshot }) {
  const questions = (s?.board ?? companion).flatMap(({ turn, name, post: p }) => {
    const q = p.salon?.question ?? (p.move === "question" ? p.text : null);
    return q ? [{ q, turn, name }] : [];
  });
  return (
    <section>
      <h4>
        Questions to revisit <small>Unadjudicated</small>
      </h4>
      {!questions.length && <p>No explicit questions recorded.</p>}
      {questions.map(({ q, name, turn }) => (
        <div className="rc-item" key={turn}>
          <small>
            {name} · #{turn} · {sourceOf(s)}
          </small>
          <p>{q}</p>
          {setup && q.length <= 300 && (
            <button className="rc-link" onClick={() => setup(q)}>
              Draft a salon brief →
            </button>
          )}
        </div>
      ))}
    </section>
  );
}
function Archive({ session: s, shelf, setup }: Props) {
  return (
    <div className="os-columns">
      <section>
        {s ? (
          <>
            <h4>
              Session record <small>{sourceOf(s)}</small>
            </h4>
            <h3>{s.phase}</h3>
            <p>{s.reason || "Session open"}</p>
            <p>
              No model contribution has independent scientific standing. The host checks
              finite-window simulations only.
            </p>
            {s.board
              .filter((t) => t.post.move === "disagree" || t.post.move === "revise")
              .map((t) => (
                <Contribution key={t.turn} item={t} s={s} />
              ))}
            <RecordDetail
              label="Inspect collaboration ledger"
              value={JSON.parse(s.journal)}
            />
            {s.artifactHash && (
              <RecordDetail
                label="Meeting file and checked SHA-256"
                value={{ sha256: s.artifactHash, file: JSON.parse(s.artifact ?? "null") }}
              />
            )}
          </>
        ) : (
          <>
            <span className="rc-kicker">Demonstration B · Scripted</span>
            <h3>The record keeps its mistakes.</h3>
            <p>
              Host standings from the archived simulation. The accepted correction is
              textbook physics. No independent physical result or new discovery is
              claimed.
            </p>
            {evidence.claims.map((c) => (
              <div className="rc-item" key={c.claim_id}>
                <small>
                  {c.claim_id} · {c.author}{" "}
                  {c.supersedes && " · replaces " + c.supersedes}
                </small>
                <b className={c.standing === "refuted" ? "rc-red" : "rc-blue"}>
                  &ensp;{c.standing}
                </b>
                <p>{c.statement}</p>
                <RecordDetail
                  label="Claim, cited runs and challenges"
                  value={{
                    claim: c,
                    runs: evidence.runs.filter((r) =>
                      c.evidence_run_ids.includes(r.run_id),
                    ),
                    challenges: evidence.challenges.filter(
                      (h) => h.target_claim_id === c.claim_id,
                    ),
                  }}
                />
              </div>
            ))}
            <RecordDetail
              label="Source, limits and seal"
              value={{
                limits: evidence.limitations,
                provenance: evidence.provenance,
                digest: evidence.sha256,
              }}
            />
            <RecordDetail label="All 14 original events" value={episode.journal} />
          </>
        )}
      </section>
      <aside>
        <OpenQuestions s={s} setup={setup} />
        {!s && (
          <>
            <h4>
              Analytic worksheets <small>Exploratory · this visit</small>
            </h4>
            {!shelf.sheets.length && (
              <p>No calculations yet. Try the ten-second worksheet on the Workbench.</p>
            )}
            {!!shelf.sheets.length && (
              <p>
                {shelf.sheets.filter((x) => x.answer?.phaseSensitive).length} of{" "}
                {shelf.sheets.filter((x) => x.answer).length} completed sheets have
                different delayed winners under the two phase conventions. These systems
                were selected by hand.
              </p>
            )}
            {shelf.sheets.map((sheet) => (
              <RecordDetail
                key={sheet.scope.index}
                label={
                  "System " +
                  String(sheet.scope.index + 1).padStart(2, "0") +
                  " · " +
                  sheet.scope.prediction +
                  " predicted · " +
                  (sheet.answer ? "calculated" : "failed")
                }
                value={sheet}
              />
            ))}
            <h4>
              Closed sessions <small>This visit</small>
            </h4>
            {!shelf.sessions.length && (
              <p>
                No closed local sessions this visit. Failures and interrupted work are
                retained here until you close the studio.
              </p>
            )}
            {shelf.sessions.map((x) => (
              <details key={x.id}>
                <summary>
                  {sourceOf(x)} · {x.brief.mode} · {x.phase} · {x.id.slice(0, 8)}
                </summary>
                <p>{x.brief.objective}</p>
                <p>{x.reason}</p>
                <OpenQuestions s={x} setup={setup} />
                <RecordDetail label="Full record, including turns and cost" value={x} />
              </details>
            ))}
          </>
        )}
        {!s && !!shelf.observatory?.events.length && (
          <RecordDetail
            label={
              "Observatory · " + shelf.observatory.events.length + " demonstration events"
            }
            value={shelf.observatory}
          />
        )}
        <h4>Private copy</h4>
        <p>
          Notes, worksheets, the Observatory journal and sessions stay in this open
          studio. To keep a copy, select and copy the JSON before closing. It may contain
          private text. No session key is included.
        </p>
        <details>
          <summary>View local notebook JSON</summary>
          <textarea
            aria-label="Local notebook JSON"
            readOnly
            onFocus={(e) => e.target.select()}
            value={JSON.stringify(
              {
                schema: shelf.observatory?.events.length
                  ? "rain-commons-notebook/v2"
                  : "rain-commons-notebook/v1",
                ...(shelf.observatory?.events.length && {
                  observatory: shelf.observatory,
                }),
                companionSource: evidence.sha256,
                notes: shelf.notes,
                worksheets: shelf.sheets,
                sessions:
                  s && !shelf.sessions.some((x) => x.id === s.id)
                    ? [...shelf.sessions, s]
                    : shelf.sessions,
              },
              null,
              2,
            )}
          />
        </details>
      </aside>
    </div>
  );
}

export function ResearchCommons(props: Props) {
  const { session: s, setup, shelf, add, file } = props;
  const journal = !s && props.record ? shelf.observatory : undefined;
  const [arriveAt, trace] = useState<number | null>(null);
  const [room, changeRoom] = useState<Room | null>(null);
  const [centerVisited, visitCenter] = useState(false);
  const [studiesVisited, visitStudies] = useState(false);
  const [exchangeVisited, visitExchange] = useState(false);
  const [notebookSeed, prepareNotebook] = useState<Seed>();
  const [questions, setQuestions] = useState<QuestionLog>({ books: [], seat: "James" });
  const [startWithQuestions, showQuestions] = useState(false);
  function openQuestions() {
    showQuestions(true);
    selectInstrument("graph");
    open("Workbench");
  }
  function draftNotebook(seed: Seed) {
    prepareNotebook(seed);
    open("Curiosity");
  }
  const [urbanVisited, visitUrban] = useState(false);
  const [view, change] = useState<View>(
      journal && props.initial ? props.initial : "Board",
    ),
    [seat, choose] = useState<Perspective>("James"),
    [draft, write] = useState(""),
    [noteRef, cite] = useState(0),
    [instrument, selectInstrument] = useState<
      "survey" | "sheet" | "graph" | "verification"
    >("survey"),
    [index, chooseSystem] = useState(1);
  function openSheet() {
    selectInstrument("sheet");
    open("Workbench");
  }
  const board = s?.board ?? companion,
    art = board.filter((t) => t.post.artifact),
    proposals = board.filter((t) => t.post.salon?.experiment);
  const source = s ? s.id : "Demonstration B";
  const cited = journal?.events[noteRef - 1];
  function open(v: View) {
    trace(null);
    if (v === "Palimpsest" && room === null) changeRoom("Instrument");
    if (v === "Research Center") visitCenter(true);
    if (v === "Independent studies") visitStudies(true);
    if (v === "Exchange") visitExchange(true);
    if (v !== "Curiosity") prepareNotebook(undefined);
    if (v === "Urban Studio") visitUrban(true);
    change(v);
    document.querySelector(".os[open]")?.scrollTo(0, 0);
  }
  function inspect(n: number) {
    open("Observatory");
    trace(n);
  }
  const tabs: View[] = s
    ? sections
    : [
        "Board",
        ...(journal ? ["Observatory" as const] : []),
        "Exchange",
        "Curiosity",
        "Independent studies",
        "Research Center",
        "NOCA Audit",
        ...sections.slice(1),
        "Replay",
        "Urban Studio",
        "Palimpsest",
      ];
  return (
    <>
      <nav aria-label="Research commons" className="rc-nav">
        {tabs.map((v) => (
          <button
            key={v}
            aria-current={view === v ? "page" : undefined}
            onClick={() => open(v)}
          >
            {v}
          </button>
        ))}
        <small>
          {view === "Research Center"
            ? "Offline · Review required"
            : view === "Independent studies"
              ? "Offline · Separate briefs"
              : view === "Exchange"
                ? "Offline · Questions only"
                : view === "NOCA Audit"
                  ? "External receipt · Offline"
                  : view === "Curiosity"
                    ? "Offline · No model"
                    : view === "Observatory"
                      ? "Offline demonstration"
                      : view === "Palimpsest"
                        ? "Interactive study"
                        : view === "Urban Studio"
                          ? "Scripted designs"
                          : view === "Gallery" && !s
                            ? "External art + scripted companion"
                            : !s && view === "Workbench" && instrument === "graph"
                              ? "Research Observatory · Offline"
                              : sourceOf(s)}
        </small>
      </nav>
      {!s && room && (
        <div hidden={view !== "Palimpsest"}>
          <Suspense fallback={<p role="status">Opening The Palimpsest…</p>}>
            <Palimpsest active={view === "Palimpsest"} room={room} change={changeRoom} />
          </Suspense>
        </div>
      )}
      {!s && centerVisited && (
        <div hidden={view !== "Research Center"}>
          <Suspense fallback={<p role="status">Opening the Research Center…</p>}>
            <ResearchCenter studies={() => open("Independent studies")} />
          </Suspense>
        </div>
      )}
      {!s && studiesVisited && (
        <div hidden={view !== "Independent studies"}>
          <Suspense fallback={<p role="status">Opening independent studies…</p>}>
            <IndependentStudies />
          </Suspense>
        </div>
      )}
      {!s && exchangeVisited && (
        <div hidden={view !== "Exchange"}>
          <Suspense fallback={<p role="status">Opening the Exchange…</p>}>
            <ResearchExchange openNotebook={draftNotebook} />
          </Suspense>
        </div>
      )}
      {!s && urbanVisited && (
        <div hidden={view !== "Urban Studio"}>
          <Suspense fallback={<p role="status">Opening the drawing table…</p>}>
            <UrbanStudio />
          </Suspense>
        </div>
      )}
      <div className="rc-page" key={view}>
        {!s && view === "NOCA Audit" && (
          <Suspense fallback={<p role="status">Opening the audit desk…</p>}>
            <NocaAudit />
          </Suspense>
        )}
        {!s && view === "Curiosity" && (
          <Suspense fallback={<p role="status">Opening the notebook…</p>}>
            <Curiosity seed={notebookSeed} />
          </Suspense>
        )}
        {view === "Observatory" && journal && props.record && (
          <Suspense fallback={<p role="status">Opening the Observatory…</p>}>
            <Observatory
              state={journal}
              record={props.record}
              openQuestions={openQuestions}
              initial={arriveAt}
              open={open}
            />
          </Suspense>
        )}
        {!s && (view === "Archive" || view === "Gallery" || view === "Workbench") && (
          <div className="pa-entry">
            <span>
              {view === "Archive"
                ? "Exploratory Salon 001 · External ChatGPT discussion"
                : "The Palimpsest · Interactive sand simulation"}
            </span>
            <button
              className="rc-link"
              onClick={() => {
                open("Palimpsest");
                changeRoom(
                  view === "Archive"
                    ? "Salon 001"
                    : view === "Gallery"
                      ? "Instrument"
                      : "Experiment",
                );
              }}
            >
              {view === "Archive"
                ? "Read The Memory of Sound"
                : view === "Gallery"
                  ? "Play the plate"
                  : "Compare histories"}{" "}
              →
            </button>
          </div>
        )}
        {view === "Board" && (
          <div className={s ? "os-columns" : "os-columns rc-board"}>
            <section>
              {!s ? (
                <>
                  <span className="rc-kicker">
                    Salon 01&ensp;/&ensp;Sound &amp; measurement
                  </span>
                  <h3>The first ten seconds</h3>
                  <p className="rc-deck">
                    Four host-written role cards revisit a recorded oscillator experiment.
                    Read the original exchange in Replay.
                  </p>
                </>
              ) : (
                <>
                  <span className="rc-kicker">
                    {sourceOf(s)} · Advisory contributions
                  </span>
                  <h3>Conversation board</h3>
                </>
              )}
              {!board.length && (
                <p>
                  The board is empty. Advance one turn to invite the first contribution.
                </p>
              )}
              {(s ? [...board].reverse() : board).map((t) => (
                <Contribution
                  item={t}
                  s={s}
                  key={t.turn}
                  open={open}
                  worksheet={openSheet}
                />
              ))}
            </section>
            <aside>
              {!s && (
                <button className="rc-observe" onClick={openQuestions}>
                  <span>Research Observatory · Offline</span>
                  <b>
                    Review open questions <span aria-hidden="true">↗</span>
                  </b>
                  See what each perspective asks when a contradiction affects a claim.
                </button>
              )}
              {!s && (
                <button className="rc-observe" onClick={() => open("Exchange")}>
                  <span>Open questions · Offline</span>
                  <b>
                    Research Exchange <span aria-hidden="true">↗</span>
                  </b>
                  Compare project sources and share a question before designing a study.
                </button>
              )}
              {!s && (
                <button className="rc-observe" onClick={() => open("Curiosity")}>
                  <span>Experimental · Offline</span>
                  <b>
                    Curiosity Protocol <span aria-hidden="true">↗</span>
                  </b>
                  Start with a research question. Choose the method as you go.
                </button>
              )}
              {journal && (
                <button className="rc-observe" onClick={() => open("Observatory")}>
                  <span>Offline demonstration</span>
                  <b>
                    Visit the Observatory <span aria-hidden="true">↗</span>
                  </b>
                  Form a working group, test an idea and review a new rule.
                </button>
              )}
              {s ? <OpenQuestions s={s} /> : <Plate />}
              <button
                className="rc-link"
                onClick={() => {
                  selectInstrument("survey");
                  open("Workbench");
                }}
              >
                {s ? "Inspect the measurements" : "Compare twelve systems"} →
              </button>
            </aside>
          </div>
        )}
        {view === "Notebooks" && (
          <div className="os-columns">
            <section>
              <span className="rc-kicker">{sourceOf(s)} · Seat notebooks</span>
              <h3>Notes in the margin</h3>
              <div className="rc-choose" role="group" aria-label="Seat notebooks">
                {seats.map((name) => (
                  <button
                    key={name}
                    aria-pressed={name === seat}
                    onClick={() => choose(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
              {board
                .filter((t) => t.name === seat)
                .map((t) => (
                  <Contribution
                    item={t}
                    s={s}
                    key={t.turn}
                    open={open}
                    worksheet={openSheet}
                  />
                ))}
              {!board.some((t) => t.name === seat) && (
                <p>{seat} has no accepted turns yet.</p>
              )}
              {journal && !!journal.events.length && (
                <Suspense fallback={<p>Opening notebook…</p>}>
                  <StudioWorks state={journal} seat={seat} inspect={inspect} />
                </Suspense>
              )}
            </section>
            <aside className="rc-paper">
              <h4>
                Human notes <small>Filed with {seat}</small>
              </h4>
              <p>Visible here until you close the studio. Never sent to the model.</p>
              {!!journal?.events.length && (
                <label>
                  Research record
                  <select value={noteRef} onChange={(e) => cite(+e.target.value)}>
                    <option value={0}>Demonstration B</option>
                    {journal.events.map(({ seq, data }) => (
                      <option key={seq} value={seq}>
                        #{seq} · Group {data.round} · {data.author} · {data.type}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {cited && <p>{cited.data.text}</p>}
              <label>
                Observation or question
                <textarea
                  maxLength={600}
                  value={draft}
                  placeholder="What would change your mind?"
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <button
                className="os-primary"
                disabled={!draft.trim() || shelf.notes.length >= 64}
                onClick={() => {
                  add({
                    seat,
                    source: cited ? "Observatory" : source,
                    text: draft.trim(),
                    ...(cited && { citation: { seq: cited.seq, sha256: cited.sha256 } }),
                  });
                  write("");
                }}
              >
                File with {seat}
              </button>
              {shelf.notes.length >= 64 && (
                <p>Notebook full. Copy the record in Archive.</p>
              )}
              {shelf.notes
                .filter((n) => n.seat === seat)
                .map((n, i) => (
                  <div className="rc-item" key={i}>
                    <small>
                      Human · {n.source === source ? "This record" : n.source}
                    </small>
                    <p>{n.text}</p>
                    {n.citation &&
                      journal?.events[n.citation.seq - 1]?.sha256 ===
                        n.citation.sha256 && (
                        <button
                          className="rc-link"
                          onClick={() => inspect(n.citation!.seq)}
                        >
                          Trace event #{n.citation.seq} →
                        </button>
                      )}
                  </div>
                ))}
            </aside>
          </div>
        )}
        {view === "Workbench" && (
          <>
            {s ? (
              <div className="os-columns">
                <Readings session={s} />
                <OpenQuestions s={s} />
              </div>
            ) : (
              <>
                <div
                  className="rc-choose rc-bench-nav"
                  role="group"
                  aria-label="Workbench instruments"
                >
                  <button
                    aria-pressed={instrument === "survey"}
                    onClick={() => selectInstrument("survey")}
                  >
                    Archived survey
                  </button>
                  <button
                    aria-pressed={instrument === "sheet"}
                    onClick={() => selectInstrument("sheet")}
                  >
                    Ten-second worksheet
                  </button>
                  <button
                    aria-pressed={instrument === "verification"}
                    onClick={() => selectInstrument("verification")}
                  >
                    Verification workbench
                  </button>
                  <button
                    aria-pressed={instrument === "graph"}
                    onClick={() => selectInstrument("graph")}
                  >
                    Research graph
                  </button>
                </div>
                <p className="os-note">
                  <a
                    href="/rain-reasoning/index.html"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open the Algorithmic Reasoning Workshop (new tab)
                  </a>{" "}
                  · Host-written, offline parity and graph instruments. No model or live
                  study.
                </p>
                {instrument === "verification" ? (
                  <Suspense
                    fallback={<p role="status">Opening verification workbench…</p>}
                  >
                    <VerificationWorkbench />
                  </Suspense>
                ) : instrument === "graph" ? (
                  <Suspense fallback={<p role="status">Opening the research graph…</p>}>
                    <ResearchGraph
                      startWithQuestions={startWithQuestions}
                      desk={{
                        log: questions,
                        update: setQuestions,
                        openNotebook: draftNotebook,
                      }}
                    />
                  </Suspense>
                ) : instrument === "sheet" ? (
                  <WindowWorksheet
                    sheets={shelf.sheets}
                    file={file}
                    initial={index}
                    selectSystem={chooseSystem}
                  />
                ) : (
                  <Bench selected={index} choose={chooseSystem} />
                )}
              </>
            )}
            <section className="rc-tests">
              <h4>
                {s ? "Proposed experiments" : "Design notes"}{" "}
                <small>{s ? "No execution" : "Host-written"}</small>
              </h4>
              {!proposals.length && <p>No formal proposals yet.</p>}
              {proposals.map((t) => (
                <div className="rc-item" key={t.turn}>
                  <small>
                    {t.name} · #{t.turn} · {s ? "Unrun" : "Scripted example"}
                  </small>
                  <p>{t.post.salon!.experiment!.test}</p>
                  <p>
                    <b>Falsifier</b>&ensp;{t.post.salon!.experiment!.falsifier}
                  </p>
                  <RecordDetail label="Source material" value={material(t, s)} />
                </div>
              ))}
            </section>
          </>
        )}
        {view === "Gallery" && !s && (
          <Suspense fallback={<p role="status">Opening the exhibition…</p>}>
            <CreativeExhibition />
          </Suspense>
        )}
        {view === "Gallery" && journal && !!journal.events.length && (
          <Suspense fallback={<p>Hanging the salon works…</p>}>
            <StudioWorks state={journal} inspect={inspect} />
          </Suspense>
        )}
        {view === "Gallery" && (
          <div className="os-columns">
            <section>
              <span className="rc-kicker">
                Artifact gallery&ensp;/&ensp;{sourceOf(s)}
              </span>
              <h3>Ways of seeing</h3>
              <p>
                Explanatory work has no scientific standing. A credit records influence as
                described by a contributor.
              </p>
              {!art.length && <p>No artifacts offered.</p>}
              {!s &&
                shelf.sheets.map(
                  ({ answer }) =>
                    answer && (
                      <div className="rc-item" key={answer.index}>
                        <h4>
                          Worksheet {String(answer.index + 1).padStart(2, "0")}{" "}
                          <small>Host · Exploratory</small>
                        </h4>
                        <Curves answer={answer} />
                      </div>
                    ),
                )}
              {art.map((t) => {
                const a = t.post.artifact!;
                return (
                  <figure key={t.turn} className="rc-art">
                    <figcaption>
                      {t.name} · {a.kind} · #{t.turn}
                    </figcaption>
                    <pre>{a.text}</pre>
                    {a.ratio !== null && <p>Proposed A/B {a.ratio}</p>}
                    <p>
                      {board
                        .filter((b) => b.post.credit === t.turn)
                        .map((b) => "Credited by " + b.name + " #" + b.turn)
                        .join(" · ") || "No explicit credit"}
                    </p>
                    <RecordDetail
                      label="Source and attribution"
                      value={{ turn: t, source: material(t, s) }}
                    />
                  </figure>
                );
              })}
            </section>
            {s?.readings[0] ? (
              <aside>
                <Plate reading={s.readings[0]} />
                <p className="os-note">
                  Host drawing using the short window’s two drive rates. The model did not
                  make this drawing.
                </p>
              </aside>
            ) : (
              !s && (
                <aside>
                  <Plate />
                  <p className="os-note">
                    Host drawing after the scripted Luca card. Try matching its exposure
                    to the time of a recorded run.
                  </p>
                </aside>
              )
            )}
          </div>
        )}
        {view === "Archive" && <Archive {...props} />}
        {view === "Replay" && setup && <StudioReplay setup={() => setup()} />}
      </div>
    </>
  );
}
