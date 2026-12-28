import { useRef, useState } from "react";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import { readingFor } from "../../rain/curiosity/protocol";
import { nodes } from "./evidencePilot";
import {
  locationFor,
  maxBytes,
  maxNotes,
  maxThreads,
  moves,
  packet,
  projectNames,
  projects,
  prompts,
  questions,
  readPacket,
  related,
  sourceIds,
  sources,
  type Comment,
  type Discussion,
  type Question,
  type SourceId,
} from "./exchange";
import "./exchange.css";

type Thread = Discussion & { origin: "Editorial" | "Local draft" | "Imported copy" };
type OpenNotebook = (seed: {
  objective: string;
  reading: string | null;
  digest: string;
}) => void;
const initial: Thread[] = questions.map((topic) => ({
  topic,
  notes: [],
  origin: "Editorial",
}));
const tabs = ["Passages", "Discussion", "Share"] as const;
type Tab = (typeof tabs)[number];

function Source({ id }: { id: SourceId }) {
  const s = sources[id];
  return (
    <article className="rx-source">
      <div className="rx-line">
        <strong>{s.project}</strong>
        <small>{s.kind === "result" ? "Reported result" : s.kind}</small>
      </div>
      <p>{s.claim}</p>
      <p>
        <b>Limit ·</b> {s.limit}
      </p>
      <details>
        <summary>Read source · {id}</summary>
        <blockquote>{s.quote}</blockquote>
        <code>{locationFor(id)}</code>
        <code>File SHA-256 · {s.sha256}</code>
      </details>
    </article>
  );
}

function Reading({ id }: { id: string | null }) {
  const r = readingFor(id);
  if (!r) return null;
  return (
    <details className="rx-reading">
      <summary>
        Observatory · {r.label} · {r.standing}
      </summary>
      <p>{r.editorial}</p>
      {r.context.map((edge) => (
        <p key={edge.id}>
          {edge.from} {edge.relation} {edge.to} · {edge.reason}
        </p>
      ))}
      {r.excerpts.map((e) => (
        <div key={e.key}>
          <blockquote>{e.quote}</blockquote>
          <code>
            {e.repository} / {e.path} · lines {e.first}–{e.last} · {e.commit}
          </code>
          <code>SHA-256 · {e.sha256}</code>
        </div>
      ))}
    </details>
  );
}

function Draft({
  create,
  cancel,
}: {
  create: (d: Discussion) => void;
  cancel: () => void;
}) {
  const [topic, edit] = useState<Question>({
    title: "",
    question: "",
    gap: "",
    citations: [],
    reading: null,
  });
  const [error, warn] = useState("");
  function save() {
    const d = { topic, notes: [] };
    try {
      packet(d);
    } catch {
      warn(
        "Give the question a title, explain what’s missing and choose two or more projects. Use visible text.",
      );
      return;
    }
    create(d);
  }
  return (
    <section className="rx-form" aria-label="Draft a question">
      <h4>New question</h4>
      <label>
        Short title
        <input
          value={topic.title}
          maxLength={72}
          onChange={(e) => edit({ ...topic, title: e.target.value })}
        />
      </label>
      <label>
        Research question
        <textarea
          rows={2}
          maxLength={480}
          value={topic.question}
          onChange={(e) => edit({ ...topic, question: e.target.value })}
        />
      </label>
      <label>
        What connects these projects, and what evidence is missing?
        <textarea
          rows={3}
          maxLength={600}
          value={topic.gap}
          onChange={(e) => edit({ ...topic, gap: e.target.value })}
        />
      </label>
      <fieldset>
        <legend>Choose up to eight passages from at least two projects</legend>
        <p role="status">
          {topic.citations.length} selected · {projectNames(topic).length} projects
        </p>
        {sourceIds.map((id) => {
          const chosen = topic.citations.includes(id);
          return (
            <label key={id} className="rx-pick">
              <input
                type="checkbox"
                checked={chosen}
                disabled={!chosen && topic.citations.length >= 8}
                onChange={() =>
                  edit({
                    ...topic,
                    citations: chosen
                      ? topic.citations.filter((c) => c !== id)
                      : [...topic.citations, id],
                  })
                }
              />
              <span>
                <b>{sources[id].project}</b> · {sources[id].claim}
                <small>{sources[id].limit}</small>
              </span>
            </label>
          );
        })}
      </fieldset>
      <label>
        Observatory reading (optional)
        <select
          value={topic.reading ?? ""}
          onChange={(e) => edit({ ...topic, reading: e.target.value || null })}
        >
          <option value="">None</option>
          {nodes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label} · {n.status}
            </option>
          ))}
        </select>
      </label>
      <Reading id={topic.reading} />
      {error && <p role="alert">{error}</p>}
      <div className="rx-line">
        <button className="os-primary" onClick={save}>
          Save question in studio
        </button>
        <button onClick={cancel}>Cancel</button>
      </div>
    </section>
  );
}

function DiscussionView({
  thread,
  record,
}: {
  thread: Thread;
  record: (note: Comment) => void;
}) {
  const [draft, edit] = useState<Comment>({
    lens: "James",
    move: "Connection",
    citation: thread.topic.citations[0]!,
    text: "",
  });
  const [error, warn] = useState("");
  const { topic, notes } = thread;
  function add() {
    try {
      packet({ topic, notes: [...notes, draft] });
    } catch {
      warn("Enter a visible note of up to 800 characters.");
      return;
    }
    record(draft);
    edit({ ...draft, text: "" });
    warn("");
  }
  return (
    <section className="rx-form">
      <p>
        Use the four perspectives as prompts. All notes are reader contributions. No agent
        has spoken or reviewed them.
      </p>
      {notes.map((n, i) => (
        <article key={i} className="rx-source">
          <small>
            {n.move} · {n.lens} lens · {n.citation}
          </small>
          <p>{n.text}</p>
        </article>
      ))}
      {notes.length >= maxNotes ? (
        <p>Discussion full. Save this copy before starting another question.</p>
      ) : (
        <>
          <div className="rx-switch" role="group" aria-label="Perspective prompts">
            {PERSPECTIVES.map((lens) => (
              <button
                key={lens}
                aria-pressed={lens === draft.lens}
                onClick={() => edit({ ...draft, lens })}
              >
                {lens}
              </button>
            ))}
          </div>
          <p className="rx-prompt">{prompts[draft.lens]}</p>
          <label>
            Respond to a passage
            <select
              value={draft.citation}
              onChange={(e) => edit({ ...draft, citation: e.target.value as SourceId })}
            >
              {topic.citations.map((id) => (
                <option key={id} value={id}>
                  {sources[id].project} · {id}
                </option>
              ))}
            </select>
          </label>
          <Source key={draft.citation} id={draft.citation} />
          <label>
            Contribution
            <select
              value={draft.move}
              onChange={(e) =>
                edit({ ...draft, move: e.target.value as Comment["move"] })
              }
            >
              {moves.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Your note
            <textarea
              maxLength={800}
              rows={3}
              value={draft.text}
              onChange={(e) => edit({ ...draft, text: e.target.value })}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="os-primary" onClick={add}>
            Add note
          </button>
        </>
      )}
    </section>
  );
}

function Share({ thread, open }: { thread: Thread; open: OpenNotebook }) {
  const { topic, notes } = thread;
  const data = packet({ topic, notes });
  const json = JSON.stringify(data, null, 2);
  function save() {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.download = "rain-question-" + data.digest.slice(0, 12) + ".json";
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="rx-form">
      <h4>Pass the question on</h4>
      <p>
        The file includes the question, the gap, linked sources, any Observatory reading
        and all {notes.length} notes. Review private text before sharing. A matching
        digest checks consistency only. Anyone can edit and recompute it.
      </p>
      <code>SHA-256 · {data.digest}</code>
      <details>
        <summary>Inspect file contents</summary>
        <textarea
          readOnly
          rows={10}
          aria-label="Exchange JSON"
          value={json}
          onFocus={(e) => e.currentTarget.select()}
        />
      </details>
      <div className="rx-line">
        <button className="os-primary" onClick={save}>
          Download question
        </button>
      </div>
      <h4>Continue in Curiosity</h4>
      <p>
        Copy the question and optional Observatory reading to a manual notebook draft.
        Passages and notes stay in the Exchange. Opening the draft starts no session.
      </p>
      <div>
        <button
          onClick={() =>
            open({
              objective: topic.question,
              reading: topic.reading,
              digest: data.digest,
            })
          }
        >
          Prepare notebook draft
        </button>
      </div>
    </section>
  );
}

export default function ResearchExchange({
  openNotebook,
}: {
  openNotebook: OpenNotebook;
}) {
  const [threads, setThreads] = useState(initial);
  const [selected, select] = useState(0);
  const [project, filter] = useState("");
  const [tab, show] = useState<Tab>("Passages");
  const [drafting, setDrafting] = useState(false);
  const [message, tell] = useState("");
  const [busy, loading] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const thread = threads[selected]!;
  const { topic, notes, origin } = thread;
  const choices = threads
    .map((t, index) => ({ index, ...t }))
    .filter((t) => !project || projectNames(t.topic).includes(project));
  const links = related(
    topic,
    threads.map((t) => t.topic),
  );
  const full = threads.length >= maxThreads;
  function choose(index: number) {
    select(index);
    show("Passages");
    tell("");
  }
  function append(d: Discussion, origin: Thread["origin"]) {
    setThreads((current) => [...current, { ...d, origin }]);
    filter("");
    setDrafting(false);
    choose(threads.length);
    heading.current?.focus();
  }
  async function load(f: File) {
    loading(true);
    try {
      if (f.size > maxBytes) throw new Error();
      const data = readPacket(
        new TextDecoder("utf-8", { fatal: true }).decode(await f.arrayBuffer()),
      );
      append(data, "Imported copy");
      tell("Sources and digest match. This copy has an unverified author.");
    } catch {
      tell(
        "Could not open this question. Check the file format, passage versions and digest. Limit 128 KiB.",
      );
    } finally {
      loading(false);
    }
  }
  return (
    <section className="rx" aria-label="Research Exchange">
      <header>
        <div>
          <h3 ref={heading} tabIndex={-1}>
            Research Exchange
          </h3>
          <p>Compare sources across projects. Leave a question for another reader.</p>
        </div>
        <div className="rx-line">
          <button
            className="os-primary"
            disabled={full || drafting || busy}
            onClick={() => {
              tell("");
              setDrafting(true);
            }}
          >
            New question
          </button>
          <input
            ref={file}
            type="file"
            aria-label="Question file"
            hidden
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (f && !full && !busy && !drafting) void load(f);
            }}
          />
          <button
            disabled={full || drafting || busy}
            onClick={() => file.current?.click()}
          >
            Open file
          </button>
        </div>
      </header>
      {message && (
        <p role="status" className="rx-notice">
          {message}
        </p>
      )}
      {full && (
        <p className="rx-notice">
          Studio full. Download your work and reopen the studio to start fresh.
        </p>
      )}
      {drafting ? (
        <Draft
          create={(d) => append(d, "Local draft")}
          cancel={() => setDrafting(false)}
        />
      ) : (
        <div className="rx-columns">
          <aside aria-label="Question index">
            <label>
              Explore by project
              <select
                value={project}
                onChange={(e) => {
                  const p = e.target.value;
                  filter(p);
                  choose(
                    threads.findIndex((t) => !p || projectNames(t.topic).includes(p)),
                  );
                }}
              >
                <option value="">All projects ({projects.length})</option>
                {projects.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <div className="rx-list">
              {choices.map(({ topic: t, index, notes: n, origin: source }) => (
                <button
                  key={index}
                  aria-current={selected === index ? "true" : undefined}
                  onClick={() => choose(index)}
                >
                  <strong>{t.title}</strong>
                  <small>
                    {source !== "Editorial" && source + " · "}
                    {projectNames(t).join(" · ")}
                    {n.length > 0
                      ? " · " + n.length + (n.length === 1 ? " note" : " notes")
                      : ""}
                  </small>
                </button>
              ))}
            </div>
            <label className="rx-mobile">
              Open question
              <select value={selected} onChange={(e) => choose(+e.target.value)}>
                {choices.map(({ index, topic: t, origin: source }) => (
                  <option key={index} value={index}>
                    {t.title}
                    {source !== "Editorial" && " · " + source}
                  </option>
                ))}
              </select>
            </label>
          </aside>
          <div className="rx-main" key={selected}>
            <div className="rx-intro">
              <small>{origin} · Open question</small>
              <h4>{topic.question}</h4>
              <p>{topic.gap}</p>
            </div>
            <div className="rx-switch" role="group" aria-label="Question views">
              {tabs.map((v) => (
                <button key={v} aria-pressed={tab === v} onClick={() => show(v)}>
                  {v}
                  {v === "Discussion" && notes.length > 0
                    ? " (" + notes.length + ")"
                    : ""}
                </button>
              ))}
            </div>
            {tab === "Passages" && (
              <>
                <small>Editorial summaries · Expand to inspect exact wording</small>
                {topic.citations.map((id) => (
                  <Source key={id} id={id} />
                ))}
                <Reading id={topic.reading} />
                {links.length > 0 && (
                  <section className="rx-related">
                    <h4>Related questions</h4>
                    {links.map((l) => (
                      <button
                        key={l.index}
                        onClick={() => {
                          filter("");
                          choose(l.index);
                          heading.current?.focus();
                        }}
                      >
                        <strong>{threads[l.index]!.topic.title} ↗</strong>
                        <small>
                          {l.shared.length
                            ? "Shared passage · " + l.shared.join(", ")
                            : "Shared project · " + l.projects.join(", ")}
                        </small>
                      </button>
                    ))}
                  </section>
                )}
              </>
            )}
            <div hidden={tab !== "Discussion"}>
              <DiscussionView
                thread={thread}
                record={(n) =>
                  setThreads((current) =>
                    current.map((t, i) =>
                      i === selected ? { ...t, notes: [...notes, n] } : t,
                    ),
                  )
                }
              />
            </div>
            {tab === "Share" && <Share thread={thread} open={openNotebook} />}
          </div>
        </div>
      )}
      <p className="rx-boundary">
        For discussion only. No experiment can be approved or run here. Download your
        questions before closing the studio or opening New session.
      </p>
    </section>
  );
}
