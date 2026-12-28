import { lazy, Suspense, useMemo, useState } from "react";
import { mulberry32 } from "../../lib/noise";
import {
  benchmark,
  families,
  fixture,
  sizes,
  summarize,
  type Trial,
} from "./researchBenchmark";
import {
  breadthFirst,
  certified,
  dependency,
  prepare,
  propagate,
  route,
  sameAnswer,
  type Direction,
} from "./researchTraversal";
import { entry, links, records, sample } from "./observatoryNetwork";
import type { QuestionDesk } from "./QuestionDesk";
import "./researchGraph.css";

const fmt = (n: number) => n.toLocaleString("en-US");
const max = records.length - 1;
const initial = {
  start: "clock",
  target: "paperA",
  direction: "dependents" as Direction,
  depth: 4,
  omit: undefined as string | undefined,
};
function trace({ start, target, direction, depth, omit }: typeof initial) {
  const g = prepare(sample, start, direction, omit);
  const queue = breadthFirst(g, depth),
    loop = propagate(g, depth);
  const valid =
    sameAnswer(queue, loop) && certified(g, queue, depth) && certified(g, loop, depth);
  const path = route(g, queue, target);
  const distance = (id: string) => queue.distance[g.ids.indexOf(id)]!;
  const count = queue.distance.filter((d) => d >= 0).length;
  const previous = omit
    ? breadthFirst(prepare(sample, start, direction), depth)
    : undefined;
  const lost = previous
    ? g.ids.filter((id, i) => previous.distance[i]! >= 0 && distance(id) < 0)
    : [];
  return { queue, loop, valid, path, distance, count, lost };
}
type Trace = ReturnType<typeof trace>;
const stars = () => {
  const rng = mulberry32(417);
  return Array.from({ length: 240 }, () => ({
    cx: rng() * 720,
    cy: rng() * 420,
    r: 0.3 + rng() ** 5 * 1.2,
    opacity: 0.2 + rng() * 0.52,
  }));
};
const sky = stars();

function MapView({
  state,
  result,
  inspect,
}: {
  state: typeof initial;
  result: Trace;
  inspect: (id: string) => void;
}) {
  const { direction, start, target, omit } = state;
  const origin = entry(start);
  return (
    <div
      className="rg-map"
      role="group"
      aria-label="Synthetic network. Select a record to inspect."
    >
      <svg viewBox="0 0 720 420" preserveAspectRatio="none" aria-hidden="true">
        <g fill="#c1dada">
          {sky.map((s, i) => (
            <circle key={i} {...s} />
          ))}
        </g>
        <g
          transform={`translate(${origin.x * 7.2} ${origin.y * 4.2})`}
          stroke="#87b9c3"
          fill="none"
        >
          {[54, 112, 169, 225, 282, 338, 394, 450, 507, 563, 619, 676].map((r, i) => (
            <circle
              key={r}
              r={r}
              opacity={i % 3 === 2 ? 0.23 : 0.1}
              strokeDasharray={i % 3 === 2 ? "1 6" : undefined}
            />
          ))}
          <path opacity=".14" d="M-720 0H720M0 -430V430" />
        </g>
        {links.map((e) => {
          const [a, b] =
            direction === "inputs" || !dependency(e)
              ? [entry(e.from), entry(e.to)]
              : [entry(e.to), entry(e.from)];
          const off = e.id === omit,
            context = !dependency(e),
            lit = result.path?.includes(e.id);
          const active = result.distance(a.id) >= 0 && result.distance(b.id) >= 0;
          const color = off
            ? "#bd8672"
            : context
              ? "#ffa18d"
              : lit
                ? "#ffd187"
                : active
                  ? "#73c7c7"
                  : "#536676";
          const ax = a.x * 7.2,
            ay = a.y * 4.2,
            bx = b.x * 7.2,
            by = b.y * 4.2;
          return (
            <g key={e.id}>
              <path
                d={`M${ax} ${ay}L${bx} ${by}`}
                stroke={color}
                strokeWidth={lit ? 2.8 : 1.5}
                strokeDasharray={off ? "3 10" : context ? "6 6" : undefined}
              />
              <g
                transform={`translate(${(ax + bx) / 2} ${(ay + by) / 2}) rotate(${(Math.atan2(by - ay, bx - ax) * 180) / Math.PI})`}
              >
                {off ? (
                  <path d="M-5 -5L5 5M-5 5L5 -5" stroke={color} strokeWidth="3" />
                ) : (
                  <path d="M-6 -5L6 0L-6 5Z" fill={color} />
                )}
              </g>
            </g>
          );
        })}
      </svg>
      {records.map((n) => {
        const d = result.distance(n.id),
          isStart = start === n.id;
        const status = isStart
          ? "Origin"
          : d >= 0
            ? d + (d === 1 ? " hop" : " hops")
            : result.queue.complete
              ? "No path"
              : "Outside this search";
        const line = result.path?.some((id) =>
          links.some((e) => e.id === id && (e.to === n.id || e.from === n.id)),
        );
        return (
          <button
            key={n.id}
            type="button"
            className="rg-star"
            aria-pressed={target === n.id}
            data-id={n.id}
            data-state={
              isStart
                ? "origin"
                : n.kind === "contradiction"
                  ? "challenge"
                  : line
                    ? "path"
                    : d >= 0
                      ? "found"
                      : "dim"
            }
            style={{ left: n.x + "%", top: n.y + "%" }}
            onClick={() => inspect(n.id)}
          >
            <span className="rg-dot" aria-hidden="true">
              {isStart ? "◎" : d >= 0 ? d : n.kind === "contradiction" ? "!" : "·"}
            </span>
            <span className="rg-name">{n.label}</span>
            <span className="rg-sr"> · {status}</span>
          </button>
        );
      })}
      <span className="rg-plate-id">FIG. 01 &nbsp; / &nbsp; TIMING NETWORK</span>
    </div>
  );
}

function Links() {
  const [state, set] = useState(initial);
  const { start, target, direction, depth, omit } = state;
  const result = useMemo(() => trace(state), [state]);
  const { count, queue, loop, path, distance, lost } = result;
  const selected = entry(target);
  const inward = direction === "inputs";
  const inspect = (id: string) => set({ ...state, target: id });
  const removed = links.find((e) => e.id === omit);
  const label = (id: string) => entry(id).label;
  return (
    <>
      <div className="rg-controls">
        <label>
          Start at
          <select
            value={start}
            onChange={(e) => set({ ...state, start: e.target.value })}
          >
            {records.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Follow
          <select
            value={direction}
            onChange={(e) => set({ ...state, direction: e.target.value as Direction })}
          >
            <option value="dependents">What depends on it?</option>
            <option value="inputs">What does it need?</option>
          </select>
        </label>
        <label>
          Hop limit · {depth}
          <input
            type="range"
            value={depth}
            min="0"
            max={max}
            step={1}
            onChange={(e) => set({ ...state, depth: Number(e.target.value) })}
          />
        </label>
        <button onClick={() => set(initial)}>Reset</button>
      </div>
      <div className="rg-body">
        <div className="rg-chart">
          <MapView state={state} result={result} inspect={inspect} />
          <div className="rg-key">
            <span>◎ Start</span>
            <span>● Hops from start</span>
            <span>━ Selected path</span>
            <span>┄ Objection</span>
          </div>
          <div className="rg-summary" role="status">
            <b>
              {count} / {records.length} reached
            </b>
            <span>
              {queue.complete
                ? "Search complete"
                : "Hop limit reached. Other records may still be reachable."}
            </span>
          </div>
          {removed && (
            <div className="rg-removed">
              <span>
                Set aside {removed.id} · {label(removed.from)} {removed.relation}{" "}
                {label(removed.to)}.{" "}
                {lost.length
                  ? "Outside this limit · " + lost.map(label).join(", ") + "."
                  : "The same records remain reachable within this limit."}
              </span>
              <button onClick={() => set({ ...state, omit: undefined })}>
                Restore link
              </button>
            </div>
          )}
        </div>
        <section className="rg-card" aria-label="Record inspector">
          <div className="rg-kicker">
            {selected.kind} / {selected.source}
          </div>
          <h4 aria-live="polite">{selected.label}</h4>
          <p>{selected.note}</p>
          <button
            className="rg-anchor"
            onClick={() =>
              set({
                ...state,
                start: target,
                target: start,
                direction: inward ? "dependents" : "inputs",
              })
            }
          >
            Reverse the search ⇄
          </button>
          <div className="rg-kicker">
            {!path
              ? "Path status"
              : !path.length
                ? "Starting record"
                : "Shortest path · " +
                  path.length +
                  (path.length === 1 ? " hop" : " hops")}
          </div>
          {!path ? (
            <p>
              {queue.complete
                ? "No path under these link rules."
                : "No path within the current limit. Increase the limit to check farther."}
            </p>
          ) : !path.length ? (
            <p>Choose another record on the map to inspect a path.</p>
          ) : (
            <ol>
              {path.map((id) => {
                const e = links.find((edge) => edge.id === id)!;
                return (
                  <li key={id}>
                    <span>
                      <strong>{label(e.from)}</strong> {e.relation} {label(e.to)}
                    </span>
                    <button
                      title="Temporarily omit this link"
                      onClick={() => set({ ...state, omit: id })}
                    >
                      Set aside {id}
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="rg-hint">
            {inward
              ? "Solid arrows point to inputs."
              : "Solid arrows point to dependents. Read each statement in its original direction."}{" "}
            Set aside one link at a time to look for another route.
          </p>
        </section>
      </div>
      <div className="rg-check">
        <strong>
          {result.valid ? "Both engines agree" : "Check failed · inspect results"}
        </strong>
        <span>Queue · {queue.inspections} link checks</span>
        <span>Loop · {loop.inspections} link checks</span>
        <span>
          {loop.rounds} {loop.rounds === 1 ? "round" : "rounds"}
        </span>
      </div>
      <details>
        <summary>All links and distances</summary>
        <p>
          Only assumes, tests and requires count. The drift warning challenges clock sync.
          It stays visible without becoming a dependency. A link marks something to
          review. It cannot prove or disprove a claim.
        </p>
        <div className="rg-lists">
          <ol>
            {records.map((n) => (
              <li key={n.id}>
                <button onClick={() => inspect(n.id)}>{n.label}</button>{" "}
                {distance(n.id) < 0
                  ? queue.complete
                    ? "No path"
                    : "Unknown"
                  : distance(n.id) + " hops"}
              </li>
            ))}
          </ol>
          <ol>
            {links.map((e) => (
              <li key={e.id}>
                {e.id} · {label(e.from)} {e.relation} {label(e.to)}
                {e.id === omit ? " (set aside)" : !dependency(e) ? " (context)" : ""}
              </li>
            ))}
          </ol>
        </div>
      </details>
    </>
  );
}

function Totals({ title, cases }: { title: string; cases: Trial[] }) {
  const s = summarize(cases);
  return (
    <tr>
      <th scope="row">{title}</th>
      <td>
        {s.passed} / {s.pairs}
      </td>
      <td>{s.capped}</td>
      <td>{fmt(s.queue)}</td>
      <td>{fmt(s.loop)}</td>
    </tr>
  );
}
function Replay({ rows }: { rows: Trial[] }) {
  const [index, pick] = useState(0);
  const [step, seek] = useState(0);
  const c = rows[index]!;
  const g = useMemo(
    () => prepare(fixture(c.family, c.size, c.seed), c.start, c.direction),
    [c],
  );
  const view = breadthFirst(g, step),
    wave = propagate(g, step);
  const valid =
    sameAnswer(view, wave) && certified(g, view, step) && certified(g, wave, step);
  const layer = view.distance.filter((d) => d === step).length;
  return (
    <>
      <div className="rg-replay">
        <label>
          Graph · seed · direction · limit
          <select
            value={index}
            onChange={(e) => {
              pick(Number(e.target.value));
              seek(0);
            }}
          >
            {rows.map((r, i) => (
              <option key={i} value={i}>
                {r.family} {r.size} · {r.seed} · {r.direction} · {r.limit} hops
              </option>
            ))}
          </select>
        </label>
        <label>
          Round {step} of {c.queue.rounds}
          <input
            type="range"
            value={step}
            min={0}
            max={c.queue.rounds}
            onChange={(e) => seek(Number(e.target.value))}
          />
        </label>
      </div>
      <div className="rg-signal" aria-hidden="true">
        {g.ids.map((id, i) => (
          <span
            key={id}
            data-mark={
              view.distance[i] === step ? "new" : view.distance[i]! >= 0 ? "past" : "idle"
            }
          />
        ))}
      </div>
      <p role="status">
        {g.ids.length} records in ID order. {layer} newly reached in gold,{" "}
        {view.distance.filter((d) => d >= 0 && d < step).length} earlier in teal.{" "}
        {view.complete
          ? "Search complete."
          : step === c.limit
            ? "Hop limit reached."
            : "Move the slider for another round."}
      </p>
      <div className="rg-check">
        <strong>{valid ? "Both engines agree" : "Check failed"}</strong>
        <span>Queue · {fmt(view.inspections)} link checks</span>
        <span>Loop · {fmt(wave.inspections)} link checks</span>
      </div>
    </>
  );
}
function Benchmarks() {
  const [run, save] = useState<ReturnType<typeof benchmark>>();
  const [size, filter] = useState(0);
  const rows = run?.report.cases.filter((c) => !size || size === c.size) ?? [];
  const summary = summarize(rows);
  return (
    <div className="rg-bench">
      <div className="rg-intro">
        <div>
          <div className="rg-kicker">Controlled comparison</div>
          <h4>Two ways through the same graph</h4>
          <p>
            Compare a breadth-first queue with a fixed update that scans every eligible
            link each round. Both get the same starting record, direction and hop limit. A
            pass requires matching distances, paths and completion status, plus two valid
            path checks.
          </p>
        </div>
        <button
          className="rg-run"
          onClick={() => {
            save(benchmark());
            filter(0);
          }}
        >
          {run ? "Repeat benchmark" : "Run benchmark"} →
        </button>
      </div>
      <p>
        5 graph families × 3 sizes × 4 seeds × 2 directions × 2 limits. All 240 pairs use
        synthetic records. No model runs.
      </p>
      {run && (
        <>
          <div className="rg-filters">
            <span role="status">
              {summary.passed} of {summary.pairs} pairs passed
            </span>
            <label>
              Records per graph{" "}
              <select value={size} onChange={(e) => filter(Number(e.target.value))}>
                <option value="0">All sizes</option>
                {sizes.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="rg-table" role="region" aria-label="Benchmark table">
            <table>
              <caption>Work per family · total eligible link inspections</caption>
              <thead>
                <tr>
                  <th scope="col">Family</th>
                  <th scope="col">Passed</th>
                  <th scope="col">Capped</th>
                  <th scope="col">Queue</th>
                  <th scope="col">Loop</th>
                </tr>
              </thead>
              <tbody>
                {families.map((f) => (
                  <Totals key={f} title={f} cases={rows.filter((c) => c.family === f)} />
                ))}
              </tbody>
              <tfoot>
                <Totals title="Total" cases={rows} />
              </tfoot>
            </table>
          </div>
          <p>
            Capped pairs reached the limit before proving completion. A pass here means
            the partial answers agree. The work counts exclude preparation and node scans.
            They do not measure elapsed time.
          </p>
          <details>
            <summary>Replay a pair one hop at a time</summary>
            <Replay rows={rows} key={size} />
          </details>
          <details>
            <summary>Copy all 240 paired results · JSON</summary>
            <p>SHA-256 of the canonical report</p>
            <code>{run.digest}</code>
            <textarea
              aria-label="Synthetic benchmark JSON"
              readOnly
              onFocus={(e) => e.target.select()}
              value={JSON.stringify(run, null, 2)}
            />
          </details>
        </>
      )}
      <details open={!run}>
        <summary>How the engines work</summary>
        <p>
          The queue expands each reached record once. The LoopedWSP-inspired version
          propagates a binary signal one hop per pass using only the preceding round. It
          uses an explicit rule without neural weights. For equal-length paths both keep
          the smallest incoming link ID at each step.
        </p>
        <p>
          Each case uses four hops or the number of records minus one. Each reported
          distance must have a path of that length. No eligible edge from an expanded
          record may yield a shorter path. Unknown records stay unresolved when the hop
          budget runs out.
        </p>
      </details>
    </div>
  );
}

const EvidencePilot = lazy(() => import("./EvidencePilotView"));

const Questions = lazy(() => import("./QuestionDesk"));

export default function ResearchGraph({
  desk,
  startWithQuestions,
}: { desk?: QuestionDesk; startWithQuestions?: boolean } = {}) {
  const [view, show] = useState(startWithQuestions && desk ? "questions" : "sample");
  const pilot = view === "pilot";
  const questions = view === "questions";
  return (
    <section className="rg" aria-label="Research Observatory">
      <div className="rg-head">
        <div>
          <div className="rg-kicker">
            R.A.I.N. &nbsp; / &nbsp;{" "}
            {questions
              ? "Questions under review"
              : pilot
                ? "Evidence pilot"
                : "Synthetic research graphs"}
          </div>
          <h3>
            Research <em>Observatory</em>
          </h3>
        </div>
        <div className="rg-tabs" role="group" aria-label="Observatory view">
          <button aria-pressed={view === "sample"} onClick={() => show("sample")}>
            Trace links
          </button>
          <button aria-pressed={view === "benchmark"} onClick={() => show("benchmark")}>
            Benchmark
          </button>
          <button aria-pressed={pilot} onClick={() => show("pilot")}>
            Evidence pilot
          </button>
          {desk && (
            <button aria-pressed={questions} onClick={() => show("questions")}>
              Open questions
            </button>
          )}
        </div>
      </div>
      <div hidden={view !== "sample"}>
        <p className="rg-question">
          If the sensor clocks drift, which studies need another look? Select a record to
          trace its dependencies.
        </p>
        <Links />
      </div>
      <div hidden={view !== "benchmark"}>
        <Benchmarks />
      </div>
      {pilot && (
        <Suspense fallback={<p role="status">Opening passages…</p>}>
          <EvidencePilot />
        </Suspense>
      )}
      {questions && desk && (
        <Suspense fallback={<p role="status">Tracing contradictions…</p>}>
          <Questions {...desk} />
        </Suspense>
      )}
      <div className="rg-foot">
        {questions ? (
          "Curated evidence · Questions only · No live study"
        ) : (
          <>
            {pilot ? "Curated source passages" : "Fictional records"} · Read-only
            demonstration · No model or live study
          </>
        )}
      </div>
    </section>
  );
}
