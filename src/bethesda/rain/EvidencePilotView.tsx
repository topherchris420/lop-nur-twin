import { useRef, useState } from "react";
import {
  digest,
  type edges,
  entry,
  passage,
  topics,
  trace,
  type Citation,
} from "./evidencePilot";
import type { Direction } from "./researchTraversal";
import "./evidencePilot.css";

export function Excerpt({ id }: { id: Citation }) {
  const p = passage(id);
  return (
    <section className="ep-excerpt">
      <div className="rg-kicker">
        {p.kind} ·{" "}
        {p.first === p.last ? "Line " + p.first : "Lines " + p.first + "–" + p.last}
      </div>
      <strong>{p.path}</strong>
      <blockquote>{p.quote}</blockquote>
      <details>
        <summary>Inspect source and offsets</summary>
        <p>
          {p.kind === "Corpus"
            ? "Locate the named file in the pinned bundle and read its decoded text. "
            : ""}
          UTF-16 offsets [{p.start}, {p.end}) · File SHA-256
        </p>
        <code>{p.sha256}</code>
        <p>Pinned source</p>
        <code>{p.url}</code>
      </details>
    </section>
  );
}

const questions = [
  ["DRR", "What missed tolerance?", "miss"],
  ["DRR", "Which holdouts failed?", "external"],
  ["DRR", "What did v3 revise?", "v3"],
  ["DRR", "When does the guarantee apply?", "theorem"],
  ["Coherence Depth", "Can the error figures stand?", "percent"],
  ["Coherence Depth", "Why withdraw the rates?", "rates"],
  ["Coherence Depth", "What survives filtering?", "profile"],
  ["Coherence Depth", "What is missing from π(x)?", "conversion"],
] as const;
type Topic = keyof typeof topics;

export default function EvidencePilotView() {
  const [topic, setTopic] = useState<Topic>("DRR");
  const [start, setStart] = useState<string>("miss");
  const [target, setTarget] = useState<string>("miss");
  const [direction, setDirection] = useState<Direction>("inputs");
  const [limit, setLimit] = useState(3);
  const heading = useRef<HTMLHeadingElement>(null);
  function begin(id: string) {
    setStart(id);
    setTarget(id);
  }
  function choose(next: Topic) {
    setTopic(next);
    begin(questions.find(([t]) => t === next)![2]);
    setDirection("inputs");
    setLimit(3);
  }
  function inspect(id: string) {
    setTarget(id);
    heading.current?.focus();
  }
  const selected = entry(target);
  const { path, reached, complete, dependencies, context } = trace(
    start,
    direction,
    limit,
    target,
  );
  function connections(items: typeof edges) {
    return items.map((e) => {
      const other = entry(e.from === target ? e.to : e.from);
      return (
        <div className="ep-edge" key={e.id}>
          <div>
            {entry(e.from).label} <b>{e.relation}</b> {entry(e.to).label}
          </div>
          <p>{e.reason}</p>
          <button onClick={() => inspect(other.id)}>Inspect {other.label}</button>
        </div>
      );
    });
  }
  return (
    <div className="ep">
      <p className="rg-question">
        Follow a claim back to the passage behind it. Source checks verify the words. The
        links are editorial judgments, and no experiment runs here.
      </p>
      <div className="rg-intro">
        <div className="rg-tabs" role="group" aria-label="Research line">
          {(["DRR", "Coherence Depth"] as const).map((t) => (
            <button key={t} aria-pressed={topic === t} onClick={() => choose(t)}>
              {t}
            </button>
          ))}
        </div>
        <span className="rg-kicker">
          3 of 17 corpus files cited · 1 review · 2 DRR sources
        </span>
      </div>
      <div className="ep-prompts">
        {questions
          .filter(([t]) => t === topic)
          .map(([, label, id]) => (
            <button
              key={id}
              aria-pressed={start === id}
              onClick={() => {
                begin(id);
                setDirection("inputs");
                setLimit(3);
              }}
            >
              {label}
            </button>
          ))}
      </div>
      <div className="rg-controls">
        <label>
          Start at
          <select value={start} onChange={(e) => begin(e.target.value)}>
            {topics[topic].map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Trace
          <select
            value={direction}
            onChange={(e) =>
              setDirection(e.target.value === "inputs" ? "inputs" : "dependents")
            }
          >
            <option value="inputs">Inputs</option>
            <option value="dependents">Dependents</option>
          </select>
        </label>
        <label>
          Hop limit · {limit}
          <input
            type="range"
            min={0}
            max={topics[topic].length - 1}
            value={limit}
            onChange={(e) => setLimit(e.target.valueAsNumber)}
          />
        </label>
      </div>
      <div className="ep-split">
        <div className="ep-tree">
          <div className="rg-kicker">Dependency paths</div>
          <p role="status">
            {reached.length} reached · {complete ? "Complete" : "Hop limit reached"} ·
            Queue and loop agree
          </p>
          {reached.map(({ id, hops }) => (
            <button
              key={id}
              aria-pressed={target === id}
              onClick={() => inspect(id)}
              style={{ paddingLeft: 12 + Math.min(hops, 4) * 14 }}
            >
              <b>{hops}</b> {entry(id).label}
            </button>
          ))}
          <p>
            Numbers count hops. Only assumes, tests and requires carry a path. Reaching a
            record says nothing about its truth.
          </p>
          <label className="rg-kicker">
            Inspect any record
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {topics[topic].map((n) => (
                <option value={n.id} key={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <article className="ep-reader">
          <h4 tabIndex={-1} ref={heading}>
            {selected.label}
          </h4>
          <span className="rg-kicker">{selected.status}</span>
          <p>{selected.note}</p>
          {target !== start && (
            <div className="ep-route">
              {path ? (
                <>
                  {entry(start).label}
                  {path.map((e) => (
                    <span key={e.id}>
                      {" "}
                      → {direction === "inputs"
                        ? e.relation
                        : "reverse " + e.relation} →{" "}
                      {entry(direction === "inputs" ? e.to : e.from).label}
                    </span>
                  ))}
                </>
              ) : complete ? (
                "No dependency path from this start."
              ) : (
                "Unresolved within this hop limit."
              )}
              <button onClick={() => begin(target)}>Start here</button>
            </div>
          )}
          {context.length > 0 && (
            <div className="ep-context">
              <div className="rg-kicker">Context · outside traversal</div>
              {connections(context)}
            </div>
          )}
          <div key={target} className="ep-quotes">
            {selected.citations.map((id) => (
              <Excerpt key={id} id={id} />
            ))}
          </div>
          {dependencies.length > 0 && (
            <>
              <div className="rg-kicker">Dependency links · original direction</div>
              {connections(dependencies)}
            </>
          )}
        </article>
      </div>
      <details>
        <summary>How to read and verify this graph</summary>
        <p>
          The historical corpus stays fixed. The review recommends changes. The two DRR
          sources report the manuscript and its reconstruction at specific commits. Follow
          both endpoints to inspect the evidence for a link. The Friction Mechanism paper
          is listed separately under DRR.
        </p>
        <p>
          Line numbers are one-based and inclusive. Excerpts preserve source notation and
          line breaks. Compare the graph and passage SHA-256 below with the verification
          guide in docs/RAIN_RESEARCH_GRAPH.md.
        </p>
        <code>{digest}</code>
      </details>
    </div>
  );
}
