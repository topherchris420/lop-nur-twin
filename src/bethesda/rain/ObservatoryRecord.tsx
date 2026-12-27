import { isPerspective, type Perspective } from "../../rain/meeting/perspectives";
import { Curves } from "./WindowWorksheet";
import { RecordDetail } from "./StudioReplay";
import { Mark } from "./InstitutionMap";
import { numberOf, windows, type Reading } from "./institutionLab";
import { last, type Entry, type Institution, type Topic } from "./institution";
import "./observatory.css";

export const captions: Record<Topic, string> = {
  open: "Charter",
  question: "Hypothesis",
  join: "Joined",
  decline: "Declined",
  experiment: "Worksheet",
  coin: "New term",
  salon: "Salon",
  critique: "Dissent",
  proposal: "Proposed revision",
  check: "Second worksheet",
  assessment: "Independent check",
  adopt: "Adopted",
  rollback: "Restored",
  pause: "Paused",
  resume: "Resumed",
  redirect: "New direction",
  reject: "Rejected",
  end: "Ended",
};
const source = (e: Entry) =>
  e.generation === "person"
    ? "Human operator"
    : e.generation === "host"
      ? "Host calculation"
      : e.data.author + " · Scripted";
const colors = ["#a43623", "#16635e", "#735322"];
const offsets = [-35, 0, 35];

/** The same 39 samples as the worksheet. One ellipse per sample, no fit. */
export function ContactPrint({ reading: r }: { reading: Reading }) {
  const maximum = Math.max(...windows.map((w) => r.sheet[w].rms));
  return (
    <svg
      viewBox="0 0 480 310"
      role="img"
      aria-label="Three overlapping fans of thirteen ellipses. Their width encodes root mean square displacement and angle follows drive ratio."
      className="io-print"
    >
      <rect width="480" height="310" fill="#efe8d9" />
      <g stroke="#75694e" opacity=".5" fill="none">
        <path
          d="M13 20H27M20 13V27M453 20H467M460 13V27M13 290H27M20 283V297M453 290H467M460 283V297M20 155H460M240 20V290"
          strokeWidth=".7"
        />
        <circle cx="240" cy="155" r="131" strokeDasharray="1 5" />
      </g>
      {windows.map((w, index) => (
        <g
          key={w}
          stroke={colors[index]}
          transform={"translate(" + (240 + offsets[index]!) + ",155)"}
          fill="none"
        >
          {r.sheet.rows.map((row, i) => (
            <ellipse
              key={row.u}
              rx={8 + (row[w] / maximum) * 49}
              ry="127"
              transform={"rotate(" + (i - 6) * 13 + ")"}
              strokeWidth={row.u === r.sheet[w].u ? 2.5 : 1.1}
              opacity=".82"
            />
          ))}
          <circle r="4" fill={colors[index]} />
        </g>
      ))}
    </svg>
  );
}

function SalonWork({ event: e, events }: { event: Entry; events: Entry[] }) {
  const d = e.data;
  const test = last(
    events.filter((t) => t.data.round === d.round && t.seq < e.seq),
    "experiment",
  );
  const r = test?.data.reading;
  if (d.type !== "salon" || !r) return null;
  return (
    <div className="io-piece">
      <h5>{d.piece.title}</h5>
      {d.medium === "Mathematical print" && <ContactPrint reading={r} />}
      {d.medium === "Data drawing" && <Curves answer={r.sheet} />}
      <p className={d.medium === "Poem" ? "io-verse" : undefined}>{d.text}</p>
      <p className="io-small">{d.piece.limit}</p>
      <div className="io-question">
        <b>Question for another group</b>
        <p>{d.followup.question}</p>
        <span>Prediction · {d.followup.prediction}</span>
      </div>
      <p className="io-credit">
        {d.medium} · Idea by {d.author} · Term by {d.credit} · Curated by {d.curator} ·
        Scripted
        {d.medium === "Mathematical print" || d.medium === "Data drawing"
          ? " · Host rendering"
          : ""}{" "}
        · No scientific standing
      </p>
    </div>
  );
}
type Trace = (n: number) => void;
export function Dispatch({
  entry: e,
  events,
  inspect,
  compact = false,
}: {
  entry: Entry;
  events: Entry[];
  inspect: Trace;
  compact?: boolean;
}) {
  const d = e.data;
  const reading = d.type === "experiment" || d.type === "check" ? d.reading : null;
  return (
    <article className="io-post" data-event={d.type}>
      <header>
        {isPerspective(d.author) && <Mark name={d.author} />}
        <div>
          <b>{captions[d.type]}</b>
          <small>{source(e)}</small>
        </div>
        <button
          className="io-index"
          aria-label={"#" + numberOf(e.seq) + " · Trace event"}
          onClick={() => inspect(e.seq)}
        >
          #{numberOf(e.seq)}
        </button>
      </header>
      {d.type === "salon" && !compact ? (
        <SalonWork event={e} events={events} />
      ) : (
        <p>{d.text}</p>
      )}
      {d.type === "open" && d.charter.context && (
        <p className="io-small">
          Reviewed historical question · “{d.charter.context.word}” from group{" "}
          {numberOf(d.charter.context.round)} · No inherited finding
        </p>
      )}
      {d.type === "experiment" && d.followup && (
        <div className="io-question">
          <b>Salon question · {d.followup.matches ? "Same pattern" : "Counterexample"}</b>
          <p>
            Predicted “{d.followup.expected}”. Here we get “{d.followup.observed}”.
          </p>
          <span>Exploratory · Excluded from method evaluation</span>
        </div>
      )}
      {reading && (
        <>
          <p className="io-small">
            System {numberOf(reading.sheet.index + 1)} · Exploratory grid · 13 ratios, 3
            windows
          </p>
          <details>
            <summary>Inspect readings and method</summary>
            <Curves answer={reading.sheet} />
          </details>
        </>
      )}
      {d.refs.length > 0 && (
        <div className="io-refs">
          <span>From</span>
          {d.refs.map((n) => (
            <button key={n} onClick={() => inspect(n)}>
              #{numberOf(n)} {captions[events[n - 1]!.data.type]}
            </button>
          ))}
        </div>
      )}
      <RecordDetail label={"Journal entry · " + e.sha256.slice(0, 10)} value={e} />
    </article>
  );
}

export default function StudioWorks({
  state,
  seat,
  inspect,
}: {
  state: Institution;
  seat?: Perspective;
  inspect: Trace;
}) {
  // File the host readings with the investigator and examiner while retaining
  // their real author. This view never makes extra measurements.
  const entries = state.events.filter(({ data }) => {
    if (!seat) return data.type === "salon";
    if (data.type !== "experiment" && data.type !== "check") return data.author === seat;
    const group = state.events.filter((t) => t.data.round === data.round);
    const team = last(group, "open")!.data.charter.team;
    return seat === (data.type === "experiment" ? team.lead : team.reviewer);
  });
  if (!entries.length) return null;
  return (
    <section className={"io-record " + (seat ? "io-notebook" : "io-gallery")}>
      <h4>
        {seat ? "Observatory notebook" : "From the Observatory"}
        <small>Offline demonstration</small>
      </h4>
      <p className="io-small">
        {seat ? "Scripted entries and host calculations." : "Scripted salon proposals."}{" "}
        Select an event number to return to its origin.
      </p>
      <div>
        {entries.map((e) => (
          <div key={e.seq}>
            <small>Group {numberOf(e.data.round)}</small>
            <Dispatch
              entry={e}
              events={state.events}
              inspect={inspect}
              compact={!!seat}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
