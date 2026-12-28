import { useCallback, useEffect, useMemo, useState } from "react";
import { type Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { RecordDetail } from "./StudioReplay";
import { InstitutionMap } from "./InstitutionMap";
import { Dispatch, captions } from "./ObservatoryRecord";
import {
  available,
  budget,
  charterFor,
  contextCards,
  defaults,
  digestOf,
  last,
  status,
  transition,
  type Command,
  type Entry,
  type Topic,
  type Institution,
  type Change,
  type Selection,
} from "./institution";
import {
  criterion,
  media,
  numberOf,
  question,
  windowTitles,
  type Medium,
  type Procedure,
} from "./institutionLab";
import StudyDesk from "./StudyDesk";
import "./observatory.css";

type Submit = (c: Command) => void;
type Inspect = (seq: number | null) => void;
type Page = "Exchange" | "Glossary" | "Governance" | "Study";
type Open = (v: "Notebooks" | "Gallery" | "Archive" | "Workbench") => void;
const pages: Page[] = ["Exchange", "Glossary", "Governance", "Study"];

function CharterDesk({
  state,
  submit,
  cancel,
}: {
  state: Institution;
  submit: Submit;
  cancel?: () => void;
}) {
  const [choice, choose] = useState<Selection>(() => defaults(state));
  const [review, show] = useState(false);
  const charter = useMemo(() => charterFor(state, choice), [state, choice]);
  const digest = useMemo(() => sha256Json(charter), [charter]);
  const q = question(choice.lead, charter.procedure);
  const cards = useMemo(() => contextCards(state), [state]);
  const select = (field: "experiment" | "evaluation", n: number) => {
    const other = field === "experiment" ? "evaluation" : "experiment";
    choose({
      ...choice,
      [field]: n,
      ...(choice[other] === n && { [other]: choice[field] }),
    });
  };
  function edit(lead: Perspective) {
    show(false);
    choose({ ...choice, lead });
  }
  return (
    <div className="io-spread">
      <div>
        <InstitutionMap
          team={charter.team}
          events={[]}
          round={charter.round}
          selected={choice.lead}
          select={edit}
          preview
        />
        <p className="io-small io-caption">
          Choose a name to change the opening question. The invited seat may decline. The
          examiner stays outside the pair.
        </p>
      </div>
      <section className="io-brief">
        <span className="rc-kicker">
          {choice.lead} proposes · Group {numberOf(charter.round)} / 04
        </span>
        <h3>{q.title}</h3>
        <p className="io-deck">{q.hypothesis}</p>
        {review ? (
          <div className="io-consent">
            <h4>Review this group</h4>
            <p>
              {charter.team.lead} invites {charter.team.invited}. {charter.team.reviewer}{" "}
              checks the revision on a separate system. {choice.medium} ·{" "}
              {windowTitles[charter.procedure.window]}.
            </p>
            <p>
              Systems {numberOf(choice.experiment + 1)} and{" "}
              {numberOf(choice.evaluation + 1)} · two analytic worksheets, one optional
              salon redirect. No model, network or registry access.
            </p>
            <p>
              <b>Would count against it</b> · {q.falsifier}
            </p>
            {charter.context && (
              <div className="io-context">
                <h4>Historical question only</h4>
                <p>{charter.context.question}</p>
                <p>
                  <b>{charter.context.word}</b> · {charter.context.meaning}
                </p>
                <p>{charter.context.observation}</p>
                <p>{charter.context.objection}</p>
                <p>{charter.context.outcome}</p>
                <p>
                  Procedure v{charter.context.version}. Revisit “{charter.context.word}”
                  without carrying over a conclusion.
                </p>
                <p>
                  <b>Test a salon question</b> · {charter.context.salon.author} · #
                  {charter.context.salon.seq}
                  <br />
                  {charter.context.salon.question} Prediction ·{" "}
                  {charter.context.salon.prediction}. A different reading challenges it.
                </p>
              </div>
            )}
            <RecordDetail
              label={"Charter and source · " + digest.slice(0, 10)}
              value={{ charter, digest }}
            />
            <div className="io-actions">
              <button
                className="os-primary"
                onClick={() =>
                  submit({ action: "open", selection: choice, reviewed: digest })
                }
              >
                {charter.context ? "Authorize with reviewed context" : "Authorize group"}
              </button>
              <button onClick={() => show(false)}>Edit</button>
            </div>
          </div>
        ) : (
          <>
            <div className="io-form">
              {(["experiment", "evaluation"] as const).map((key, i) => (
                <label key={key}>
                  {i ? "Independent check" : "First experiment"}
                  <select
                    value={choice[key]}
                    onChange={(e) => select(key, +e.target.value)}
                  >
                    {available(state).map((n) => (
                      <option value={n} key={n}>
                        System {numberOf(n + 1)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label>
                Salon medium
                <select
                  value={choice.medium}
                  onChange={(e) =>
                    choose({ ...choice, medium: e.target.value as Selection["medium"] })
                  }
                >
                  {["Open call", ...media].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                Prior context
                <select
                  value={choice.context ?? ""}
                  onChange={(e) => choose({ ...choice, context: e.target.value || null })}
                >
                  <option value="">Start fresh</option>
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.origin} · {c.word}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <p className="io-small">
              Two ten-second worksheets on archived oscillators. Procedure v
              {charter.procedure.version} · {windowTitles[charter.procedure.window]}. The
              group can propose a change. You decide.
            </p>
            <div className="io-actions">
              <button className="os-primary" onClick={() => show(true)}>
                Review charter →
              </button>
              {cancel && <button onClick={cancel}>Back to record</button>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Rule({ rule }: { rule: Procedure }) {
  return (
    <div className="io-rule">
      <b>v{rule.version}</b>
      <div>
        <strong>{windowTitles[rule.window]}</strong>
        <p>The {rule.chair} selects the medium on open calls and curates the salon.</p>
      </div>
    </div>
  );
}
function Decision({
  state,
  change,
  submit,
}: {
  state: Institution;
  change: Change;
  submit: Submit;
}) {
  const digest = digestOf(state, change);
  const [typed, type] = useState("");
  const action = change.reverses ? "rollback" : "adopt";
  const check = state.events[change.assessment - 1]!;
  return (
    <section className="io-decision">
      <h4>{change.reverses ? "Restore earlier procedure" : "Awaiting human approval"}</h4>
      <p>
        {change.reverses
          ? "Undo adoption #" +
            change.reverses +
            ". The evaluation and dissent stay on record."
          : check.data.author +
            " · Scripted check #" +
            check.seq +
            ". " +
            check.data.text}
      </p>
      {!change.reverses && (
        <details>
          <summary>Criterion fixed in the charter</summary>
          <p>{criterion}</p>
        </details>
      )}
      <Rule rule={change.before} />
      <Rule rule={change.after} />
      <p className="io-small">
        Applies only to later groups this visit. Earlier entries stay intact. This local
        approval cannot change models or tools.
      </p>
      <RecordDetail label="Inspect exact change and digest" value={{ change, digest }} />
      <label>
        Type <strong>{digest.slice(0, 6)}</strong> to confirm this change
        <input
          aria-label="Confirmation code"
          autoComplete="off"
          maxLength={6}
          value={typed}
          onChange={(e) => type(e.target.value)}
        />
      </label>
      <button
        className="os-primary"
        disabled={typed !== digest.slice(0, 6)}
        onClick={() => submit({ action, reviewed: digest })}
      >
        {change.reverses ? "Confirm rollback" : "Approve and adopt"}
      </button>
    </section>
  );
}

function Controls({
  state,
  submit,
  running,
  run,
}: {
  state: Institution;
  submit: Submit;
  running: boolean;
  run: (b: boolean) => void;
}) {
  const v = status(state);
  const [confirm, ask] = useState<"reject" | "end" | null>(null);
  const [medium, pick] = useState<Medium>("Poem");
  const [text, write] = useState("");
  const awaiting = v.assessment && !v.next && !v.paused && v.active;
  return (
    <div className="io-controls">
      {!confirm && (
        <div className="io-actions">
          {v.next && (
            <button
              className="os-primary"
              disabled={running}
              onClick={() => submit({ action: "advance" })}
            >
              {v.next} →
            </button>
          )}
          {v.next && (
            <button onClick={() => run(!running)}>
              {running ? "Stop stepping" : "Run to review"}
            </button>
          )}
          {v.active && (
            <>
              <button
                disabled={!v.paused && !v.canPause}
                onClick={() => submit({ action: v.paused ? "resume" : "pause" })}
              >
                {v.paused ? "Resume" : "Pause"}
              </button>
              <button
                className="os-stop"
                onClick={() => {
                  run(false);
                  ask("reject");
                  write("");
                }}
              >
                Reject
              </button>
            </>
          )}
          {!v.ended && (
            <button
              className="os-stop"
              onClick={() => {
                run(false);
                ask("end");
              }}
            >
              End
            </button>
          )}
        </div>
      )}
      {confirm ? (
        <div className="io-confirm">
          {confirm === "reject" ? (
            <label>
              Reason for{" "}
              {v.proposal ? "rejecting this revision" : "abandoning this question"}{" "}
              (optional)
              <input
                maxLength={200}
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          ) : (
            <p>
              End the entire demonstration? The journal stays readable until you close
              Open Studio.
            </p>
          )}
          <div className="io-actions">
            <button
              className="os-stop"
              onClick={() =>
                submit(
                  confirm === "reject"
                    ? { action: "reject", note: text }
                    : { action: "end" },
                )
              }
            >
              {confirm === "reject" ? "Record rejection" : "End demonstration"}
            </button>
            <button onClick={() => ask(null)}>Cancel</button>
          </div>
        </div>
      ) : v.canRedirect ? (
        <div className="io-confirm">
          <p>Redirect the salon once. The measurements and the budget stay fixed.</p>
          <div className="io-form">
            <label>
              New medium
              <select value={medium} onChange={(e) => pick(e.target.value as Medium)}>
                {media.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <label>
              Operator note (optional)
              <input
                maxLength={200}
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            </label>
          </div>
          <button onClick={() => submit({ action: "redirect", medium, note: text })}>
            Redirect
          </button>
        </div>
      ) : (
        <p className="io-small">
          {v.ended
            ? "Ended · Read-only record"
            : v.paused
              ? "Paused. Resume to continue."
              : !v.active
                ? "Group disbanded · This record stays in Archive."
                : v.failed
                  ? "Failed worksheet. Reject to close the group."
                  : awaiting
                    ? v.change
                      ? "Review the proposed procedure below."
                      : "The revision did not pass. Reject to close the group."
                    : running
                      ? "Stepping through scripted events. Stops before a decision."
                      : v.canPause
                        ? "Pause to redirect. Run to review stops before adoption."
                        : "Pause limit reached. You can still stop stepping, reject or end."}
        </p>
      )}
      {!confirm && v.change && !v.change.reverses && (
        <Decision state={state} change={v.change} submit={submit} key={state.head} />
      )}
    </div>
  );
}

function TimeLine({
  state,
  at,
  inspect,
}: {
  state: Institution;
  at: number | null;
  inspect: Inspect;
}) {
  const n = at ?? state.events.length;
  return (
    <div className="io-time">
      <div>
        <b>{at ? "Historical view" : "Present"}</b>
        <span>
          Event {n} of {state.events.length}
        </span>
      </div>
      <input
        type="range"
        aria-label="View journal at event"
        min={1}
        max={state.events.length}
        value={n}
        onChange={(e) => inspect(+e.target.value)}
      />
      <div className="io-actions">
        <button
          disabled={n < 2}
          onClick={() => inspect(n - 1)}
          aria-label="Previous event"
        >
          ←
        </button>
        <button
          disabled={n >= state.events.length}
          onClick={() => inspect(n + 1)}
          aria-label="Next event"
        >
          →
        </button>
        {at !== null && <button onClick={() => inspect(null)}>Return to present</button>}
      </div>
    </div>
  );
}

function Lineage({
  events,
  history,
  inspect,
}: {
  events: Entry[];
  history: Entry[];
  inspect: Inspect;
}) {
  const stages: Topic[] = [
    "question",
    "experiment",
    "critique",
    "proposal",
    "assessment",
    "adopt",
  ];
  const opened = history.filter((e) => e.data.type === "open");
  return (
    <section className="io-lineage">
      <h4>Research lineage</h4>
      <ol>
        {stages.map((stage, i) => {
          const e = last(events, stage);
          const rejected = stage === "adopt" && last(events, "reject");
          const target = e || rejected;
          const label = rejected
            ? "Rejected"
            : [
                "Hypothesis",
                "Experiment",
                "Critique",
                "Revision",
                "Evaluation",
                "Adoption",
              ][i]!;
          return (
            <li key={stage}>
              {target ? (
                <button onClick={() => inspect(target.seq)}>
                  {label} <span>#{numberOf(target.seq)}</span>
                </button>
              ) : (
                <span>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
      {opened.length > 1 && (
        <>
          <h4>Across groups</h4>
          <div className="io-trail">
            {opened.map(({ seq, data }) => {
              if (data.type !== "open") return null;
              const { charter, round } = data;
              const group = history.filter((e) => e.data.round === round);
              const coin = last(group, "coin");
              const outcome =
                last(group, "adopt") ?? last(group, "reject") ?? last(group, "end");
              return (
                <div key={seq}>
                  <button className="rc-link" onClick={() => inspect(seq)}>
                    Group {numberOf(round)} · {charter.team.lead} · v
                    {charter.procedure.version}
                  </button>
                  <p>{question(charter.team.lead, charter.procedure).title}</p>
                  <div className="io-refs">
                    {data.refs.map((n) => (
                      <button key={n} onClick={() => inspect(n)}>
                        {history[n - 1]?.data.type === "coin"
                          ? "Revisits"
                          : history[n - 1]?.data.type === "salon"
                            ? "Tests art from"
                            : "Rule from"}{" "}
                        #{n}
                      </button>
                    ))}
                    {coin && (
                      <button onClick={() => inspect(coin.seq)}>
                        {coin.data.term.word} #{coin.seq}
                      </button>
                    )}
                    {outcome && (
                      <button onClick={() => inspect(outcome.seq)}>
                        {captions[outcome.data.type]} #{outcome.seq}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function Glossary({ state, inspect }: { state: Institution; inspect: Inspect }) {
  const terms = state.events.filter((e) => e.data.type === "coin");
  return (
    <section className="io-list">
      <h3>Working vocabulary</h3>
      <p>
        Each name describes a pattern in one worksheet. Reuse is a citation. It confers no
        scientific standing.
      </p>
      {!terms.length && (
        <p>
          After the first experiment, choose <b>Name the pattern</b> to see a term here.
        </p>
      )}
      {terms.map((e) => {
        const d = e.data;
        if (d.type !== "coin") return null;
        const uses = state.events.filter((t) => t.data.refs.includes(e.seq));
        const adoption = state.events.find(
          (t) => t.data.round === d.round && t.data.type === "adopt",
        );
        const earlier = terms.find(
          (t) =>
            t.seq < e.seq && t.data.type === "coin" && t.data.term.word === d.term.word,
        );
        return (
          <article className="io-word" key={e.seq}>
            <small>
              #{numberOf(e.seq)} · {d.author} · Scripted · Group {numberOf(d.round)}
            </small>
            <h5>{d.term.word}</h5>
            <p>{d.term.meaning}</p>
            {earlier && d.repeated === null && (
              <p className="io-small">
                The same name occurred in group {numberOf(earlier.data.round)}. This group
                started without prior context.
              </p>
            )}
            <div className="io-refs">
              <button onClick={() => inspect(e.seq)}>First use</button>
              {uses.map((t) => (
                <button key={t.seq} onClick={() => inspect(t.seq)}>
                  #{t.seq}{" "}
                  {t.data.type === "coin" && t.data.repeated !== null
                    ? t.data.repeated
                      ? "Repeated pattern"
                      : "Counterexample"
                    : captions[t.data.type]}{" "}
                  · {t.data.author}
                </button>
              ))}
              {adoption && (
                <button onClick={() => inspect(adoption.seq)}>
                  Method adopted #{adoption.seq}
                </button>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
function Governance({
  state,
  inspect,
  submit,
}: {
  state: Institution;
  inspect: Inspect;
  submit: Submit;
}) {
  const v = status(state);
  const decisions = state.events.filter((e) =>
    ["proposal", "assessment", "adopt", "reject", "rollback", "end"].includes(
      e.data.type,
    ),
  );
  return (
    <div className="io-spread">
      <div>
        <h4>Operative procedure</h4>
        <Rule rule={v.rule} />
        <p className="io-small">
          The group may propose a measurement window and permission to curate the next
          salon. A proposal needs a separate check and a local operator’s approval.
          Restoring an earlier procedure creates a new version.
        </p>
        {v.change && (
          <Decision state={state} change={v.change} submit={submit} key={state.head} />
        )}
        <details>
          <summary>Evaluation criterion</summary>
          <p>{criterion}</p>
        </details>
      </div>
      <section>
        <h4>Governance history</h4>
        {!decisions.length && (
          <p>
            Procedure v1 starts at switch-on. New proposals and all rulings appear here,
            including rejected ideas.
          </p>
        )}
        {[...decisions].reverse().map((e) => (
          <Dispatch key={e.seq} entry={e} events={state.events} inspect={inspect} />
        ))}
      </section>
    </div>
  );
}

export default function Observatory({
  state,
  record,
  initial,
  open,
  openQuestions,
}: {
  state: Institution;
  openQuestions?: () => void;
  record: (state: Institution) => void;
  initial: number | null;
  open: Open;
}) {
  const [page, navigate] = useState<Page>("Exchange");
  const [at, seek] = useState(initial);
  const [planning, plan] = useState(!state.events.length);
  const [selected, select] = useState<Perspective | null>(null);
  const [running, run] = useState(false);
  const [error, fail] = useState("");
  const live = status(state);
  const events = at ? state.events.slice(0, at) : state.events;
  const v = at ? status({ ...state, events, head: events.at(-1)!.sha256 }) : live;
  const latest = events.at(-1);
  const group = v.events;
  function locate(n: number | null) {
    run(false);
    plan(false);
    navigate("Exchange");
    select(null);
    seek(n);
    document.querySelector(".os[open]")?.scrollTo(0, 0);
  }
  const submit = useCallback(
    (command: Command) => {
      try {
        const next = transition(state, command, new Date().toISOString());
        if (command.action !== "advance" || !status(next).next) run(false);
        record(next);
        fail("");
        plan(false);
        select(null);
        seek(null);
      } catch (err) {
        run(false);
        fail(err instanceof Error ? err.message : "Step unavailable.");
      }
    },
    [state, record],
  );
  // The explicit play control only advances this model-free journal. Leaving
  // the view or hiding the document cancels it. Never step through consent.
  useEffect(() => {
    if (!running || !live.next || page !== "Exchange" || at !== null) return;
    const stop = () => run(false);
    const timer = window.setTimeout(
      () => (document.hidden ? stop() : submit({ action: "advance" })),
      1450,
    );
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", stop);
    };
  }, [running, live.next, page, at, submit]);
  const visible = group.filter(
    (e) =>
      !selected ||
      e.data.author === selected ||
      e.data.refs.some((n) => events[n - 1]?.data.author === selected) ||
      ((e.data.type === "question" || e.data.type === "decline") &&
        e.data.invite === selected),
  );
  const intro = planning && live.canOpen;
  const qs = v.charter && question(v.charter.team.lead, v.charter.procedure);
  return (
    <div className="io">
      <div className="io-mast">
        <div>
          <h3>Commons Observatory</h3>
          <p>Scripted seats · No model calls</p>
        </div>
        <nav aria-label="Observatory">
          {pages.map((p) => (
            <button
              key={p}
              aria-current={page === p ? "page" : undefined}
              onClick={() => {
                run(false);
                navigate(p);
                seek(null);
                fail("");
                select(null);
              }}
            >
              {p}
            </button>
          ))}
        </nav>
      </div>
      {openQuestions && (
        <button onClick={openQuestions}>
          Research Observatory · Review open questions
        </button>
      )}
      {error && (
        <p role="alert" className="os-error">
          {error}
        </p>
      )}
      {page === "Exchange" && intro && (
        <CharterDesk
          key={state.head}
          state={state}
          submit={submit}
          cancel={state.events.length ? () => plan(false) : undefined}
        />
      )}
      {page === "Exchange" && !intro && v.charter && (
        <>
          <div className="io-spread">
            <aside>
              <InstitutionMap
                team={v.charter.team}
                events={group}
                round={v.round}
                selected={selected}
                select={(p) => select(p === selected ? null : p)}
                ended={!v.active}
                seek={locate}
              />
              <TimeLine
                state={state}
                at={at}
                inspect={(n) => {
                  run(false);
                  seek(n);
                  select(null);
                }}
              />
              <Lineage events={group} history={events} inspect={locate} />
              <div className="io-actions">
                <button onClick={() => open("Notebooks")}>Notebooks</button>
                <button onClick={() => open("Gallery")}>Gallery</button>
                <button onClick={() => open("Archive")}>Archive</button>
              </div>
            </aside>
            <section className="io-exchange">
              <span className="rc-kicker">
                Group {numberOf(v.round)} · v{v.charter.procedure.version} ·{" "}
                {at
                  ? "Historical view"
                  : v.ended
                    ? "Ended"
                    : v.active
                      ? v.paused
                        ? "Paused"
                        : "In session"
                      : "Closed"}
              </span>
              <h3>{qs?.title}</h3>
              {at ? (
                <div className="io-actions">
                  <button onClick={() => locate(null)}>Return to present</button>
                </div>
              ) : (
                <>
                  <Controls
                    key={[live.round, live.paused, live.active, live.ended].join("-")}
                    state={state}
                    submit={submit}
                    running={running}
                    run={run}
                  />
                  {!live.active && (
                    <div className="io-actions">
                      {live.canOpen && (
                        <button
                          className="os-primary"
                          onClick={() => {
                            select(null);
                            plan(true);
                            document.querySelector(".os[open]")?.scrollTo(0, 0);
                          }}
                        >
                          Next group →
                        </button>
                      )}
                      {live.change?.reverses && (
                        <button onClick={() => navigate("Governance")}>
                          Review rollback
                        </button>
                      )}
                      <button onClick={() => open("Archive")}>Keep a copy</button>
                    </div>
                  )}
                </>
              )}
              {latest && (
                <span role="status" className="io-sr">
                  Event {latest.seq}. {captions[latest.data.type]}. {latest.data.text}
                </span>
              )}
              <h4>
                Communication board <small>{selected ?? "Newest first"}</small>
              </h4>
              {selected && (
                <button className="rc-link" onClick={() => select(null)}>
                  Show all seats
                </button>
              )}
              {!visible.length && <p>No exchanges involving this seat yet.</p>}
              {[...visible].reverse().map((e) => (
                <Dispatch entry={e} key={e.seq} events={events} inspect={locate} />
              ))}
            </section>
          </div>
        </>
      )}
      {page === "Glossary" && <Glossary state={state} inspect={locate} />}
      {page === "Governance" && (
        <Governance state={state} inspect={locate} submit={submit} />
      )}
      {page === "Study" && <StudyDesk />}
      <div className="io-foot">
        <span>
          {live.round} / {budget.groups} groups · {state.events.length} / {budget.events}{" "}
          events
        </span>
        <span>Procedure v{live.rule.version} · In memory until you close the studio</span>
      </div>
    </div>
  );
}
