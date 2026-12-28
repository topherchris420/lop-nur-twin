import { useEffect, useState, type FormEvent } from "react";
import { TEAM, PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives";
import { CuriosityEditor } from "./CuriosityEditor";
import {
  manual,
  moves,
  review,
  type Brief,
  type Post,
  type Scope,
} from "../../rain/curiosity/protocol";
import { CuriositySession, type Notebook } from "../../rain/curiosity/session";
import {
  exercise,
  exerciseAdapter,
  fixtureBackend,
  calibrate,
} from "../../rain/curiosity/trial";
import { nodes } from "./evidencePilot";
import { verifyChain } from "./studioProtocol";
import { CuriosityArtifact } from "./CuriosityArtifact";
import "./curiosity.css";

function Mast() {
  return (
    <header className="cq-mast">
      <div>
        <small>R.A.I.N. &nbsp; / &nbsp; Open Studio &nbsp; 01</small>
        <h3>Curiosity Protocol</h3>
        <p>Curiosity without a prescribed form of expression.</p>
      </div>
      <svg viewBox="0 0 266 144" aria-hidden="true" fill="none">
        {Array.from({ length: 13 }, (_, i) => (
          <ellipse
            key={i}
            cx="133"
            cy="72"
            rx="109"
            ry="31"
            transform={"rotate(" + (i - 6) * 5 + " 133 72)"}
            stroke={i === 6 ? "#ffb576" : "#90ccc0"}
            strokeWidth={i === 6 ? 2 : 0.9}
          />
        ))}
        {[
          [-30, 24],
          [15, 242],
          [-15, 242],
          [30, 24],
        ].map(([angle, x]) => (
          <circle
            key={angle}
            cx={x}
            cy="72"
            r="5"
            transform={"rotate(" + angle + " 133 72)"}
            fill="#ffb576"
          />
        ))}
      </svg>
    </header>
  );
}
function Source({ reading: r }: { reading: Scope["reading"] }) {
  if (!r) return null;
  return (
    <details className="cq-source">
      <summary>
        {r.standing} · {r.label}
      </summary>
      <p>{r.editorial}</p>
      <small>Editorial reading · two hops upstream</small>
      <p>
        {r.inputs.map((n) => n.id + " (" + n.hops + ")").join(", ") ||
          "No inputs reached."}{" "}
        {!r.complete && "Further dependencies unknown."}
      </p>
      {r.context.map((edge) => (
        <p key={edge.id}>
          {edge.from} {edge.relation} {edge.to} · {edge.reason}
        </p>
      ))}
      {r.excerpts.map((e) => (
        <details key={e.key}>
          <summary>Passage · {e.key}</summary>
          <blockquote>{e.quote}</blockquote>
          <small>
            {e.repository} / {e.path} · lines {e.first}–{e.last}
            <br />
            Revision {e.commit}
            <br />
            SHA-256 {e.sha256}
          </small>
        </details>
      ))}
    </details>
  );
}
function RecordText({ value, label }: { value: unknown; label: string }) {
  const [shown, show] = useState(false);
  return (
    <details onToggle={(e) => show(e.currentTarget.open)}>
      <summary>{label}</summary>
      {shown && (
        <textarea
          aria-label={label}
          rows={8}
          readOnly
          value={JSON.stringify(value, null, 2)}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </details>
  );
}
function Comparison() {
  const [seed, change] = useState("41");
  const [result, put] = useState<Awaited<ReturnType<typeof calibrate>>>();
  const [error, fail] = useState(false);
  const [busy, set] = useState(false);
  async function run() {
    set(true);
    fail(false);
    try {
      put(await calibrate(Number(seed)));
    } catch {
      fail(true);
    } finally {
      set(false);
    }
  }
  const r = result?.report;
  return (
    <section className="cq-compare">
      <small>Instrument check · scripted</small>
      <h4>Can a repeatable answer still be wrong?</h4>
      <p>
        Each condition sees the same six synthetic problems, twice, with fresh notebooks.
        A fixed rule always answers “tie”. Compare accuracy with agreement on a second
        attempt.
      </p>
      <div className="cq-row">
        <label>
          Fixture seed
          <input
            value={seed}
            type="number"
            min={0}
            max={4294967295}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <button
          className="cq-go"
          disabled={busy || !/^\d{1,10}$/.test(seed) || Number(seed) > 4294967295}
          onClick={() => void run()}
        >
          Run 24 offline checks
        </button>
      </div>
      {error && <p role="alert">The check could not finish. No comparison available.</p>}
      {result && r && (
        <>
          <p role="status">
            Seed {result.seed} · {r.delta.gains} gains, {r.delta.losses} losses for
            flexible collaboration. Both arms used the same script.
          </p>
          <table>
            <caption>Accuracy and repeat agreement</caption>
            <thead>
              <tr>
                <th>Condition</th>
                <th>Correct</th>
                <th>Repeated</th>
              </tr>
            </thead>
            <tbody>
              {(["conventional", "flexible"] as const).map((a) => (
                <tr key={a}>
                  <th scope="row">{a}</th>
                  <td>
                    {r[a].correct} / {r[a].assigned}
                  </td>
                  <td>
                    {r[a].reproducibility === null
                      ? "Unknown"
                      : 100 * r[a].reproducibility + "%"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            No model calls or charges. Originality and usefulness await two blinded
            readers. This check cannot measure an effect of creative freedom.
          </p>
          <details>
            <summary>Inspect six paired tasks</summary>
            {r.rows
              .filter((a) => a.arm === "conventional")
              .map((a) => (
                <p key={a.id}>
                  {a.objective}
                  <br />
                  <b>
                    Key {a.truth} · Both chose tie · {a.correct ? "correct" : "miss"}
                  </b>
                </p>
              ))}
          </details>
          <RecordText label="Paired scores and all journals · JSON" value={result} />
        </>
      )}
    </section>
  );
}

const draft: Brief = {
  ...exercise,
  id: "human-notebook",
  direction: "directed",
  objective: "How should a reconstruction miss change the claim we would test next?",
  reading: "miss",
};
export type Seed = Pick<Brief, "objective" | "reading"> & { digest: string } & (
    | { origin?: "Exchange" }
    | { origin: "Observatory"; seat: Perspective; imported: boolean }
  );
function Setup({ start, seed }: { start: (s: CuriositySession) => void; seed?: Seed }) {
  const [brief, edit] = useState(
      seed
        ? { ...draft, id: seed.digest, objective: seed.objective, reading: seed.reading }
        : draft,
    ),
    [mode, select] = useState("Notebook");
  const demo = mode === "Walkthrough";
  const current = demo ? exercise : brief;
  const [error, fail] = useState("");
  const ready = (() => {
    try {
      return review(current, demo ? fixtureBackend : manual);
    } catch {
      return null;
    }
  })();
  function begin() {
    if (!ready) return;
    try {
      start(
        new CuriositySession(
          { ...current },
          {
            digest: ready.digest,
            confirmed: true,
            operator: "human",
            allowHosted: false,
          },
          demo ? exerciseAdapter() : undefined,
        ),
      );
    } catch {
      fail("Review the objective and limits before starting.");
    }
  }
  return (
    <>
      <div className="cq-modes" role="group" aria-label="Curiosity instruments">
        {["Notebook", "Walkthrough", "Comparison"].map((m) => (
          <button key={m} aria-pressed={m === mode} onClick={() => select(m)}>
            {m}
          </button>
        ))}
      </div>
      {mode === "Comparison" ? (
        <Comparison />
      ) : (
        <div className="cq-grid">
          <section>
            <small>
              {demo
                ? "Scripted · Synthetic sensors"
                : "Human entries · Evidence optional"}
            </small>
            <h4>{demo ? "Follow a disagreement" : "Start with a question"}</h4>
            {!demo && seed && (
              <p className="cq-muted">
                {seed.origin === "Observatory" ? (
                  <>
                    Draft from Research Observatory · {seed.seat} ·{" "}
                    {seed.imported ? "unverified import" : "offline rules"} ·{" "}
                    {seed.digest.slice(0, 12)}. Review the question and reading.
                    Experiment approval remains separate.
                  </>
                ) : (
                  <>
                    Draft from Exchange question {seed.digest.slice(0, 12)}. Review this
                    editable draft. The original notes stay in Exchange.
                  </>
                )}
              </p>
            )}
            {demo ? (
              <>
                <p>{exercise.objective}</p>
                <p>
                  Advance a fixed exchange one turn at a time. Redirects are recorded but
                  cannot change the script. No creative work is scripted.
                </p>
              </>
            ) : (
              <>
                <label>
                  Original objective
                  <textarea
                    rows={3}
                    maxLength={800}
                    value={brief.objective}
                    onChange={(e) => edit({ ...brief, objective: e.target.value })}
                  />
                </label>
                <label>
                  Observatory reading
                  <select
                    value={brief.reading ?? ""}
                    onChange={(e) => edit({ ...brief, reading: e.target.value || null })}
                  >
                    <option value="">None · start without a source</option>
                    {nodes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Source reading={ready?.scope.reading ?? null} />
                <div className="cq-row">
                  <label>
                    Method
                    <select
                      value={brief.arm}
                      onChange={(e) =>
                        edit({ ...brief, arm: e.target.value as Brief["arm"] })
                      }
                    >
                      <option value="flexible">Flexible</option>
                      <option value="conventional">Conventional</option>
                    </select>
                  </label>
                  <label>
                    Turns
                    <select
                      value={brief.turns}
                      onChange={(e) => edit({ ...brief, turns: +e.target.value })}
                    >
                      {[4, 8, 12, 16].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Minutes
                    <select
                      value={brief.seconds / 60}
                      onChange={(e) => edit({ ...brief, seconds: 60 * +e.target.value })}
                    >
                      {[2, 5, 10].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                </div>
              </>
            )}
            <p className="cq-muted">
              {current.turns} turns · {current.seconds / 60} minutes including pauses · No
              model or network access. Leaving this panel clears the notebook.
            </p>
            <button className="cq-go" disabled={!ready} onClick={begin}>
              {demo ? "Authorize scripted walkthrough" : "Authorize offline notebook"}
            </button>
            {error && <p role="alert">{error}</p>}
          </section>
          <aside>
            <small>Four research perspectives</small>
            <p>
              {demo
                ? "The host wrote all eight turns."
                : "Write at any seat. Every entry stays attributed to you."}
            </p>
            {TEAM.map((m, i) => (
              <details key={m.name}>
                <summary>
                  <b>
                    0{i + 1} &nbsp; {m.name}
                  </b>
                  <span>{m.role}</span>
                </summary>
                <p>{m.focus}</p>
              </details>
            ))}
            <p className="cq-muted">
              No contribution establishes consciousness. Only a separately verified
              experiment can settle an objection.
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
function Composer({
  n,
  session,
  refresh,
}: {
  n: Notebook;
  session: CuriositySession;
  refresh: () => void;
}) {
  const [seat, choose] = useState<Perspective>(PERSPECTIVES[n.board.length % 4]!);
  const [move, setMove] = useState<Post["move"]>("question");
  const [reply, respond] = useState(0),
    [error, fail] = useState("");
  const method = n.board[reply - 1]?.post.method;
  const flexible = n.scope.brief.arm === "flexible";
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const raw = Object.fromEntries([...data.entries()].filter(([, v]) => v !== ""));
    try {
      session.contribute(seat, {
        ...raw,
        move,
        ...(reply ? { reply } : {}),
        ...(raw.artifact ? { artifact: JSON.parse(String(raw.artifact)) } : {}),
      });
      refresh();
    } catch (ex) {
      fail(
        ex instanceof SyntaxError
          ? "Complete the attachment or choose None."
          : ex instanceof Error
            ? ex.message
            : "Check this contribution.",
      );
    }
  }
  return (
    <form onSubmit={submit} className="cq-compose">
      <small>Human author · Turn {n.board.length + 1}</small>
      <div className="cq-row">
        <label>
          Perspective
          <select value={seat} onChange={(e) => choose(e.target.value as Perspective)}>
            {PERSPECTIVES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Contribution
          <select value={move} onChange={(e) => setMove(e.target.value as Post["move"])}>
            {moves.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>
      {move === "invite" && (
        <label>
          Invite
          <select name="invite">
            {PERSPECTIVES.filter((p) => p !== seat).map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      )}
      {move === "answer" && (
        <label>
          Forced choice
          <select name="answer">
            <option>A</option>
            <option>B</option>
            <option>tie</option>
          </select>
        </label>
      )}
      {!!n.board.length && (
        <label>
          Reply to
          <select value={reply} onChange={(e) => respond(+e.target.value)}>
            <option value={0}>New thread</option>
            {n.board.map((m) => (
              <option key={m.turn} value={m.turn}>
                #{m.turn} {m.seat} · {m.post.move}
              </option>
            ))}
          </select>
        </label>
      )}
      {n.scope.reading && (
        <label>
          Cite a passage
          <select name="cite">
            <option value="">No citation</option>
            {n.scope.reading.excerpts.map((e) => (
              <option key={e.key} value={e.key}>
                {e.key} · lines {e.first}–{e.last}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Notebook entry
        <textarea name="text" rows={3} maxLength={800} required />
      </label>
      {flexible && move === "proposal" && (
        <label>
          Optional method
          <input name="method" maxLength={80} />
        </label>
      )}
      {flexible && move === "note" && method && (
        <CuriosityEditor key={reply} method={method} />
      )}
      {flexible && (
        <p className="cq-muted">
          To attach work, name a method in a proposal. Reply to it with a note.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <button className="cq-go">Add entry</button>
    </form>
  );
}

function Desk({ session, reset }: { session: CuriositySession; reset: () => void }) {
  const [n, display] = useState(() => session.snapshot());
  const [text, edit] = useState(""),
    [error, fail] = useState("");
  const { brief, backend, reading } = n.scope;
  const active = n.phase === "running" || n.phase === "paused";
  const refresh = () => display(session.snapshot());
  useEffect(() => {
    if (!active) return;
    const ticker = setInterval(() => display(session.snapshot()), 1000);
    const leave = () => session.stop();
    window.addEventListener("pagehide", leave);
    return () => {
      clearInterval(ticker);
      window.removeEventListener("pagehide", leave);
    };
  }, [session, active]);
  async function act(fn: () => void | Promise<void>) {
    try {
      fail("");
      await fn();
    } catch {
      fail("Action unavailable. Check the time and control limits.");
    }
    refresh();
  }
  const intact = verifyChain(n.journal, n.head);
  return (
    <>
      <div className="cq-control">
        <span role="status">
          {backend.kind === "manual" ? "Human" : "Scripted"} · {n.phase} ·{" "}
          {n.board.length}/{brief.turns} turns
        </span>
        <span>
          {Math.max(0, brief.seconds - Math.floor(n.usage.elapsedMs / 1000))} s left
        </span>
        {active ? (
          <>
            <button
              onClick={() =>
                void act(() =>
                  n.phase === "paused" ? session.resume() : session.pause(),
                )
              }
            >
              {n.phase === "paused" ? "Resume" : "Pause"}
            </button>
            <button className="os-stop" onClick={() => void act(() => session.stop())}>
              Stop
            </button>
          </>
        ) : (
          <button onClick={reset}>New notebook</button>
        )}
      </div>
      <div className="cq-grid">
        <section>
          <small>Original objective · {brief.arm}</small>
          <h4>{brief.objective}</h4>
          <Source reading={reading} />
          {n.directions.map((d, i) => (
            <p key={i}>
              Human direction {i + 1} · {d}
            </p>
          ))}
          {!n.board.length && <p>The shared notebook is empty.</p>}
          {[...n.board].reverse().map(({ turn, seat, post: p, generation }, i) => (
            <article key={turn} className="cq-entry">
              <small>
                #{turn} ·{" "}
                {generation === "person"
                  ? "Human writing at " + seat + "’s seat"
                  : seat + " · scripted"}{" "}
                · {p.move} {p.invite && "→ " + p.invite} {p.reply && "↳ #" + p.reply}
              </small>
              <p>{p.text}</p>
              {p.cite && <small>Reading · {p.cite}</small>}
              {p.answer && <b>Choice {p.answer}</b>}
              {p.method && <p>Method · {p.method}</p>}
              {p.artifact && <CuriosityArtifact artifact={p.artifact} />}
              {i === 0 && <span className="cq-latest">Latest</span>}
            </article>
          ))}
        </section>
        <aside>
          {n.phase === "paused" && (
            <>
              <label>
                Redirect within the objective
                <input
                  maxLength={240}
                  value={text}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <button
                disabled={!text.trim() || n.directions.length >= 4}
                onClick={() =>
                  void act(() => {
                    session.redirect(text);
                    edit("");
                  })
                }
              >
                Record direction
              </button>
              <p>
                Time continues.{" "}
                {backend.kind === "scripted" && "Scripted turns stay fixed."}
              </p>
            </>
          )}
          {active && backend.kind === "manual" && (
            <fieldset disabled={n.phase === "paused"} hidden={n.phase === "paused"}>
              <Composer key={n.board.length} n={n} session={session} refresh={refresh} />
            </fieldset>
          )}
          {n.phase === "running" && backend.kind === "scripted" && (
            <>
              <small>Fixed script · No model</small>
              <button className="cq-go" onClick={() => void act(() => session.advance())}>
                Next turn · {PERSPECTIVES[n.board.length % 4]}
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          {!active && (
            <p>{n.reason}. Copy your record before leaving or starting again.</p>
          )}
          <h4>Open threads</h4>
          {n.open.length ? (
            n.open.map((t) => (
              <p key={t}>
                #{t} · {n.board[t - 1]!.post.text}
              </p>
            ))
          ) : (
            <p>No open questions, invitations or objections.</p>
          )}
          <small>
            {intact ? "Journal chain intact" : "Check failed"} · {n.journal.length} events
            · 0 model calls
          </small>
          {intact && <RecordText value={n} label="Notebook and audit trail · JSON" />}
        </aside>
      </div>
    </>
  );
}

export default function Curiosity({ seed }: { seed?: Seed }) {
  const [session, set] = useState<CuriositySession | null>(null);
  useEffect(() => () => session?.stop(), [session]);
  return (
    <div className="cq">
      <Mast />
      {session ? (
        <Desk session={session} reset={() => set(null)} />
      ) : (
        <Setup start={set} seed={seed} />
      )}
    </div>
  );
}
