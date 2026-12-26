import { useEffect, useRef, useState } from "react";
import { MODEL_ID } from "../../rain/protocol";
import { sha256Json } from "../../rain/sha256";
import { MODEL_ROLES } from "../../rain/meeting/perspectives";
import {
  briefSchema,
  checked,
  closed,
  snapshotOf,
  studioPath,
  type Brief,
  type Snapshot,
} from "./studioProtocol";
import { RecordDetail, StudioReplay } from "./StudioReplay";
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
async function call(action: string, args: object) {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname))
    throw new Error("Local only");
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
function LiveBoard({ s }: { s: Snapshot }) {
  return (
    <div className="os-columns">
      <section>
        <h4>
          Shared board <small>Model · latest first</small>
        </h4>
        {s.board.length === 0 && <p>No accepted turns yet.</p>}
        <ol reversed>
          {[...s.board].reverse().map(({ name, post: p, turn }) => (
            <li key={turn} className="os-entry">
              <span>
                <b>{name}</b> · {p.move} {p.reply && " → #" + p.reply}{" "}
                <small>#{turn}</small>
              </span>
              <small>{MODEL_ROLES[name]} · model</small>
              <p>{p.text}</p>
              <strong>{p.decision}</strong> · {p.cite} window{" "}
              {p.credit && " · credits #" + p.credit}
              <RecordDetail
                label="Cited simulation"
                value={s.readings.find((r) => r.window === p.cite)}
              />
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h4>
          Artifacts <small>Explanatory only</small>
        </h4>
        {!s.board.some((t) => t.post.artifact) && <p>No artifacts contributed.</p>}
        {s.board.map(
          ({ turn, name, post }) =>
            post.artifact && (
              <figure key={turn}>
                <figcaption>
                  #{turn} · {name} · {post.artifact.kind}
                </figcaption>
                <pre>{post.artifact.text}</pre>
                {post.artifact.ratio !== null && (
                  <p>Proposed A/B · {post.artifact.ratio}</p>
                )}
                <RecordDetail
                  label={"Source · " + post.cite + " window"}
                  value={s.readings.find((r) => r.window === post.cite)}
                />
              </figure>
            ),
        )}
        <h4>Simulation records</h4>
        {s.readings.map((r) => (
          <RecordDetail
            key={r.window}
            label={r.window + " · A/B " + r.ratio.toFixed(6) + " · " + r.verdict}
            value={r}
          />
        ))}
        <p className="os-note">
          The host judges each finite window. Model decisions about steady response remain
          proposals. No claims enter the registry.
        </p>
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
      </section>
    </div>
  );
}
function Live({ back }: { back: () => void }) {
  const [brief, edit] = useState(initial),
    [review, show] = useState<Review | null>(null);
  const [prefix, type] = useState(""),
    [direction, setDirection] = useState("");
  const [s, display] = useState<Snapshot | null>(null),
    [error, fail] = useState("");
  const [busy, lock] = useState(false);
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
    if (action !== "advance") lock(true);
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
      if (
        !review ||
        next.model !== review.scope.model ||
        sha256Json(next.brief) !== sha256Json(review.scope.brief)
      )
        throw new Error();
      display(next);
      if (action === "redirect") setDirection("");
      if (!["running", "paused"].includes(next.phase)) key.current = "";
    } catch {
      if (ticket === sequence.current)
        fail(
          action === "review"
            ? "Live studio requires an enabled local lab and an authorized loopback model. Check your limits or return to replay."
            : "No confirmed update. Automatic turns stopped. Check session status or close to request an end.",
        );
    } finally {
      if (ticket === sequence.current) lock(false);
    }
  }
  // Always use the latest session capability. No autonomous server polling or background loop.
  const advance = useRef(act);
  useEffect(() => {
    advance.current = act;
  });
  useEffect(() => {
    if (!s || !active || error || busy) return;
    const timer = setTimeout(
      () =>
        void (s.phase === "running"
          ? advance.current("advance", { expected: s.attempts })
          : advance.current("status")),
      s.phase === "running" ? 900 : 3000,
    );
    return () => clearTimeout(timer);
  }, [s, active, error, busy]);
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
                disabled={busy}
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
            <button disabled={busy} onClick={back}>
              Back to replay
            </button>
          </section>
          <section>
            <h4>One synthetic oscillator</h4>
            <p>
              James proposes, Luca designs, Jasmine challenges and Elena checks. Each may
              start a thread. Creative sessions allow original text sketches, diagrams,
              poetry and analogies.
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
              Records are temporary. Closing requests an end. A review expires after two
              minutes.
            </p>
          </section>
        </div>
      ) : (
        <>
          <div className="os-pinned">
            <header className="os-objective">
              <span>
                {/fixture|test-local/i.test(s.model) ? "Transport fixture" : "Live model"}{" "}
                · {s.model} · {s.brief.mode}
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
                  {error && (
                    <button disabled={busy} onClick={() => void act("status")}>
                      Check status
                    </button>
                  )}
                  <button
                    className="os-stop"
                    disabled={busy}
                    onClick={() => void act("end")}
                  >
                    End session
                  </button>
                </>
              ) : (
                <button onClick={back}>Return to replay</button>
              )}
            </div>
          </div>
          <LiveBoard s={s} />
        </>
      )}
    </>
  );
}
export default function OpenStudio({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null),
    [live, setLive] = useState(false);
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
        <h2 id="os-title">R.A.I.N. Open Studio</h2>
        <small>Experimental observatory</small>
        <button onClick={close}>Close studio</button>
      </div>
      {live ? (
        <Live back={() => setLive(false)} />
      ) : (
        <StudioReplay setup={() => setLive(true)} />
      )}
      <footer>
        Research roles describe software behavior. No sentience is inferred.
      </footer>
    </dialog>
  );
}
