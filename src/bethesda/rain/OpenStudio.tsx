import { useEffect, useRef, useState } from "react";
import { MODEL_ID } from "../../rain/protocol";
import { sha256Json } from "../../rain/sha256";
import type { Sheet } from "./worksheet";
import { institution, type Institution } from "./institution";
import { ResearchCommons } from "./ResearchCommons";
import { intact, sourceOf, type Note } from "./commons";
import {
  briefSchema,
  checked,
  closed,
  snapshotOf,
  studioPath,
  type Brief,
  type Snapshot,
} from "./studioProtocol";
import { RecordDetail } from "./StudioReplay";
import "./openStudio.css";

const initial: Brief = {
  objective:
    "Explain how the observation window changes the comparison of drives A and B. Which produces the larger steady displacement?",
  mode: "creative",
  turns: 4,
  seconds: 180,
  tokens: 65536,
  experiments: 4,
};
type Review = {
  scope: {
    key: string;
    brief: Brief;
    model: string;
    oscillator: Record<string, number>;
    A: number;
    B: number;
    roster: string;
    policy: string;
  };
  digest: string;
};
const hash = { type: "string", pattern: "^[a-f0-9]{64}$" };
const positive = { type: "number", minimum: 0, maximum: 100 };
const reviewSchema = closed({
  scope: closed({
    brief: briefSchema,
    key: { type: "string", pattern: "^[a-f0-9]{32}$" },
    model: { type: "string", pattern: MODEL_ID.source },
    oscillator: closed({
      mass: positive,
      stiffness: positive,
      damping: positive,
      force: positive,
    }),
    A: positive,
    B: positive,
    roster: hash,
    policy: hash,
  }),
  digest: hash,
});
const onLoopback = () => ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
async function call(action: string, args: object) {
  if (!onLoopback()) throw new Error("Local only");
  const response = await fetch(studioPath, {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    headers: { "content-type": "application/json", "x-rain-studio": "1" },
    body: JSON.stringify({ action, ...args }),
    keepalive: action === "end",
  });
  if (!response.ok) throw new Error("Studio unavailable");
  return (await response.json()) as unknown;
}
type Memory = {
  shelf: {
    notes: Note[];
    sessions: Snapshot[];
    sheets: Sheet[];
    observatory: Institution;
  };
  record: (s: Institution) => void;
  file: (s: Sheet) => void;
  add: (note: Note) => void;
};
function Live({
  back,
  seed,
  archive,
  ...memory
}: Memory & { back: () => void; seed: Brief; archive: (s: Snapshot) => void }) {
  const [brief, edit] = useState(seed),
    [review, show] = useState<Review | null>(null);
  const [prefix, type] = useState(""),
    [direction, setDirection] = useState("");
  const [s, display] = useState<Snapshot | null>(null),
    [error, fail] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const [busy, lock] = useState(false),
    [advancing, wait] = useState(false);
  const key = useRef(""),
    sequence = useRef(0);
  const active = s && (s.phase === "running" || s.phase === "paused");
  useEffect(() => {
    const stop = () => {
      sequence.current++;
      if (key.current) void call("end", { key: key.current }).catch(() => {});
      key.current = "";
    };
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
  async function act(action: string, extra: object = {}) {
    const ticket = ++sequence.current;
    if (action === "advance") wait(true);
    else lock(true);
    fail("");
    try {
      if (action === "review") {
        const r = checked<Review>(await call("review", { brief }), reviewSchema);
        if (
          sha256Json(r.scope) !== r.digest ||
          sha256Json(brief) !== sha256Json(r.scope.brief)
        )
          throw new Error();
        if (ticket === sequence.current) show(r);
        return;
      }
      if (action === "start" && review) key.current = review.scope.key;
      const raw = await call(action, { key: key.current, ...extra });
      if (ticket !== sequence.current) return;
      const next = snapshotOf(
        raw,
        s?.id ??
          checked<string>((raw as Snapshot).id, {
            type: "string",
            pattern: "^[a-f0-9]{32}$",
          }),
      );
      const opened = JSON.parse(next.journal)[0].data;
      if (
        !review ||
        opened.authorization !== review.digest ||
        opened.A !== review.scope.A ||
        opened.B !== review.scope.B ||
        opened.roster !== review.scope.roster ||
        sha256Json(opened.oscillator) !== sha256Json(review.scope.oscillator) ||
        next.model !== review.scope.model ||
        sha256Json(next.brief) !== sha256Json(review.scope.brief)
      )
        throw new Error();
      setUncertain(false);
      display(next);
      if (action === "redirect") setDirection("");
      if (!["running", "paused"].includes(next.phase)) {
        key.current = "";
        archive(next);
      }
    } catch {
      if (ticket === sequence.current && action === "start") setUncertain(true);
      if (ticket === sequence.current)
        fail(
          action === "review"
            ? "Live studio requires an enabled local lab and an authorized loopback model. Check your limits or return to the commons."
            : "No confirmed update. Check session status or close to request an end.",
        );
    } finally {
      if (ticket === sequence.current) {
        lock(false);
        wait(false);
      }
    }
  }
  // Never dispatch on a timer, a render, a resume or a visibility change.
  return (
    <>
      {error && (
        <p role="alert" className="os-error">
          {error}
        </p>
      )}
      {!s ? (
        <div className="os-setup">
          <section>
            <span>Local model session · Experimental</span>
            {!onLoopback() && (
              <p className="rc-red">
                Preview only. You can explore the brief here. Review and authorization
                require an enabled local lab.
              </p>
            )}
            <h3>Review the research brief</h3>
            <fieldset disabled={!!review || busy}>
              <label>
                Original objective
                <textarea
                  maxLength={400}
                  value={brief.objective}
                  onChange={(e) => edit({ ...brief, objective: e.target.value })}
                />
              </label>
              <label>
                Meeting
                <select
                  value={brief.mode}
                  onChange={(e) =>
                    edit({ ...brief, mode: e.target.value as Brief["mode"] })
                  }
                >
                  <option value="salon">Open salon · choose a question</option>
                  <option value="creative">Creative exploration</option>
                  <option value="conventional">Conventional</option>
                </select>
              </label>
              <div className="os-fields">
                <label>
                  Seat turns
                  <select
                    value={brief.turns}
                    onChange={(e) => edit({ ...brief, turns: +e.target.value })}
                  >
                    <option>4</option>
                    <option>8</option>
                  </select>
                </label>
                <label>
                  Experiment cap
                  <select
                    value={brief.experiments}
                    onChange={(e) => edit({ ...brief, experiments: +e.target.value })}
                  >
                    <option value={2}>2 · Short</option>
                    <option value={4}>4 · Short + long</option>
                  </select>
                </label>
                <label>
                  Seconds · 30 to 300
                  <input
                    type="number"
                    min={30}
                    max={300}
                    value={brief.seconds || ""}
                    onChange={(e) => edit({ ...brief, seconds: +e.target.value })}
                  />
                </label>
                <label>
                  Tokens · 8192 to 131072
                  <input
                    type="number"
                    min={8192}
                    max={131072}
                    value={brief.tokens || ""}
                    onChange={(e) => edit({ ...brief, tokens: +e.target.value })}
                  />
                </label>
              </div>
            </fieldset>
            {!review && (
              <button
                className="os-primary"
                disabled={
                  busy ||
                  !onLoopback() ||
                  !brief.objective.trim() ||
                  brief.tokens < 8192 ||
                  brief.tokens > 131072 ||
                  !Number.isInteger(brief.tokens) ||
                  !Number.isInteger(brief.seconds) ||
                  brief.seconds < 30 ||
                  brief.seconds > 300
                }
                onClick={() => void act("review")}
              >
                Review limits and model
              </button>
            )}
            {review && (
              <>
                <p>
                  Configured model · <strong>{review.scope.model}</strong>
                </p>
                <p>
                  Drive A {review.scope.A} and B {review.scope.B} rad/s
                </p>
                <RecordDetail
                  label="Authorization scope"
                  value={{ ...review.scope, key: "private" }}
                />
                {uncertain ? (
                  <>
                    <button disabled={busy} onClick={() => void act("status")}>
                      Check status
                    </button>
                    <button className="os-stop" onClick={() => void act("end")}>
                      End session
                    </button>
                  </>
                ) : (
                  <>
                    <label>
                      Enter the first 8 characters of <b>{review.digest.slice(0, 8)}</b>
                      <input
                        autoComplete="off"
                        maxLength={8}
                        value={prefix}
                        onChange={(e) => type(e.target.value)}
                      />
                    </label>
                    <button
                      disabled={busy || prefix !== review.digest.slice(0, 8)}
                      className="os-primary"
                      onClick={() => void act("start", { prefix, reviewed: true })}
                    >
                      Authorize this session
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => {
                        show(null);
                        type("");
                        fail("");
                      }}
                    >
                      Edit
                    </button>
                  </>
                )}
              </>
            )}
            <button disabled={busy} onClick={back}>
              Back to commons
            </button>
          </section>
          <section>
            <h4>One synthetic oscillator</h4>
            {brief.mode === "salon" && (
              <p>
                <b>Open salon.</b> James chooses a question inside your objective. Each
                seat may branch, invite a colleague, decline, disagree, propose a test
                with a falsifier, or contribute an artifact. No extra run follows a
                proposal. Eight turns allow a second exchange.
              </p>
            )}
            <p>
              <b>Manual advance.</b> Authorization starts the clock. Each press allows one
              attempt. Time continues while you read. The session uses its own synthetic
              inputs, separate from Demonstration B.
            </p>
            <p>
              James proposes, Luca designs, Jasmine challenges and Elena checks. Each may
              start a thread. Creative sessions and salons allow original text sketches,
              diagrams, poetry and analogies.
            </p>
            <p>
              The host compares two drives over 10 seconds, then optionally over at least
              20 periods and eight decay times before turn three. Numerical plans use the
              scripted demonstration operator.
            </p>
            <p>
              Only the configured local model receives the objective, role, simulated
              data, board and redirects. No external tools or publication. Use
              non-sensitive text.
            </p>
            <p>
              Each turn reserves prompt bytes plus 512 tokens of overhead and up to 512
              output tokens. Insufficient budget stops the session. Pausing consumes time
              and cancels an in-flight turn without a refund.
            </p>
            <p>
              Records are temporary. Closing requests an end and clears this view. A
              review expires after two minutes.
            </p>
          </section>
        </div>
      ) : (
        <>
          <div className="os-pinned">
            <header className="os-objective">
              <span>
                {sourceOf(s)} · {s.model} · {s.brief.mode}
              </span>
              <h3>{s.brief.objective}</h3>
              {s.redirects.slice(-1).map((r, i) => (
                <p key={i}>
                  Operator direction {s.redirects.length} · {r}
                </p>
              ))}
              <p role="status">
                {s.phase} · {s.reason || "Original limits remain in force"} · {s.attempts}
                /{s.brief.turns} attempts · {s.charged}/{s.brief.tokens} tokens reserved ·{" "}
                {s.reported} reported · {s.experiments}/{s.brief.experiments} experiments
                · {s.secondsLeft} s left at last update
              </p>
            </header>
            <div className="os-tools">
              {active ? (
                <>
                  {s.phase === "running" && (
                    <button
                      className="os-primary"
                      disabled={busy || advancing || !!error}
                      onClick={() => void act("advance", { expected: s.attempts })}
                    >
                      {advancing ? "Waiting for turn…" : "Advance one turn"}
                    </button>
                  )}
                  <button
                    disabled={busy || !!error}
                    onClick={() => void act(s.phase === "running" ? "pause" : "resume")}
                  >
                    {s.phase === "running" ? "Pause" : "Resume"}
                  </button>
                  {s.phase === "paused" && (
                    <>
                      <input
                        aria-label="New direction"
                        maxLength={280}
                        placeholder="Redirect within the objective"
                        value={direction}
                        onChange={(e) => setDirection(e.target.value)}
                      />
                      <button
                        disabled={busy || !direction.trim() || s.redirects.length >= 8}
                        onClick={() => void act("redirect", { text: direction })}
                      >
                        Redirect
                      </button>
                    </>
                  )}
                  {(!advancing || error) && (
                    <button disabled={busy} onClick={() => void act("status")}>
                      Check status
                    </button>
                  )}
                  <button className="os-stop" onClick={() => void act("end")}>
                    End session
                  </button>
                </>
              ) : (
                <button onClick={back}>Return to commons</button>
              )}
            </div>
          </div>
          <ResearchCommons {...memory} session={s} />
        </>
      )}
    </>
  );
}
export default function OpenStudio({
  close,
  demonstration = false,
}: {
  close: () => void;
  demonstration?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    [seed, prepare] = useState<Brief | null>(null);
  const [notes, note] = useState<Note[]>([]),
    [sessions, save] = useState<Snapshot[]>([]);
  const [sheets, file] = useState<Sheet[]>([]);
  const [observatory, record] = useState(() => institution(new Date().toISOString()));
  const memory: Memory = {
    shelf: { notes, sessions, sheets, observatory },
    record,
    file: (sheet) =>
      file((old) =>
        old.some((x) => x.scope.index === sheet.scope.index) ? old : [...old, sheet],
      ),
    add: (n) => note((old) => [...old, n]),
  };
  function setup(question?: string) {
    prepare(
      question
        ? {
            ...initial,
            mode: "salon",
            turns: 8,
            seconds: 300,
            tokens: 131072,
            objective:
              "Study the simulated oscillator. Explore the following question within the available readings. " +
              question,
          }
        : initial,
    );
    dialog.current?.scrollTo(0, 0);
  }
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      aria-labelledby="os-title"
      className="os"
      onCancel={close}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className="os-title">
        <svg
          viewBox="0 0 44 44"
          width="39"
          height="39"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          {[0, 30, 60, 90, 120, 150].map((n) => (
            <ellipse
              key={n}
              cx="22"
              cy="22"
              rx="8"
              ry="20"
              transform={"rotate(" + n + " 22 22)"}
            />
          ))}
        </svg>
        <h2 id="os-title">R.A.I.N. Open Studio</h2>
        <small>Research commons</small>
        {!demonstration && !seed && intact && (
          <button className="os-primary" onClick={() => setup()}>
            New session
          </button>
        )}
        <button aria-label="Close studio" onClick={close}>
          Close
        </button>
      </div>
      {!intact ? (
        <p role="alert">Recording integrity check failed. Studio unavailable.</p>
      ) : seed ? (
        <Live
          {...memory}
          seed={seed}
          archive={(s) => save((old) => [...old, s])}
          back={() => {
            prepare(null);
            dialog.current?.scrollTo(0, 0);
          }}
        />
      ) : (
        <ResearchCommons
          {...memory}
          setup={demonstration ? undefined : setup}
          initial={demonstration ? "Observatory" : "Board"}
        />
      )}
      <footer>
        Local only · Notes, worksheets, observatory and session copies clear when you
        close the studio. Research roles describe software behavior.
      </footer>
    </dialog>
  );
}
