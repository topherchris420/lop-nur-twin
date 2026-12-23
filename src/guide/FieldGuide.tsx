import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  Download,
  Link2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from "lucide-react";
import archive from "virtual:echo-archive";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "@/lib/safeUrl";
import { ExitMap } from "./ExitMap";
import { lookup, samplesCsv } from "./track";
import "./guide.css";
import { titlePage } from "@/lib/pageMeta";

const { samples, exit, gap } = archive;
const last = samples.length - 1;
const clock = (i: number) => samples[i]!.utc?.slice(11, 19);
const chapters = [
  {
    label: "Inside the building",
    index: 0,
    note: "The repair changed which way a body could cross a wall. ECHO resumed at the same position, still inside the building.",
  },
  {
    label: "The crossing",
    index: exit,
    note: "Checkpoint 2,563 records the exit. The tick and position are known. The exact UTC time is absent from this event.",
  },
  {
    label: "A break in the record",
    index: gap,
    note: `The journal falls silent from ${clock(gap - 1)} to ${clock(gap)} UTC. The two squares mark the last and next readings. The route between them is unknown.`,
  },
  {
    label: "The first meal",
    index: last,
    note: `The meal counter advances from ${samples[last - 1]!.meals} to ${samples[last]!.meals}. This is the first meal recorded after the exit. Programmed upkeep helped ECHO reach it.`,
  },
];
const destinations = [
  [
    "Explore",
    "Lop Nur in 3D",
    "Select a building with the evidence lens on. Move the date back and watch what changes.",
    "/?lens=1",
  ],
  [
    "Inspect",
    "Evidence ledger",
    "Follow the runway length from the measurement to its source and stated uncertainty.",
    "/analysis?claim=measurement-runway-length",
  ],
  [
    "Inspect",
    "Revision history",
    "Compare two recorded releases and see which claims changed.",
    "/compare?before=r1&after=r2",
  ],
  [
    "Experiment",
    "Read & Respond",
    "Predict a toy fly’s next move. Compare two replays from one saved state.",
    "/read-respond",
  ],
  [
    "Explore",
    "Noeterra",
    "Take a seat in Loulan. Advance a season and read the other rulers’ decisions.",
    "/noeterra?scenario=tarim-77bc&play=loulan&seed=1",
  ],
  [
    "Inspect",
    "R.A.I.N. observatory",
    "Trace a research question through its experiment, result and critique.",
    "/research-intelligence/index.html",
  ],
  [
    "Explore",
    "Blacksite",
    "Enter the fictional game world built on the airfield model.",
    "/play",
  ],
  [
    "Inspect",
    "Episode archive",
    "Open a recorded simulation and compare the decisions of its participants.",
    "/evaluation",
  ],
  [
    "Inspect",
    "Research memory",
    "See how the lab revises its conclusions when evidence changes.",
    "/research-memory/index.html",
  ],
] as const;

function Directory() {
  const [category, setCategory] = useState("All");
  const visible = destinations.filter((d) => category === "All" || category === d[0]);
  return (
    <section className="fg-directory" aria-labelledby="explore">
      <div className="fg-heading">
        <h2 id="explore" tabIndex={-1}>
          Explore the twin
        </h2>
        <div role="group" aria-label="Filter destinations">
          {["All", "Explore", "Inspect", "Experiment"].map((k) => (
            <button
              type="button"
              key={k}
              aria-pressed={k === category}
              onClick={() => setCategory(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      <p role="status" className="sr-only">
        {visible.length} destinations
      </p>
      <ul>
        {visible.map(([kind, title, action, href]) => (
          <li key={href}>
            <a href={href}>
              <span className="fg-label">{kind}</span>
              <strong>
                {title}
                <ArrowUpRight aria-hidden="true" size={21} />
              </strong>
              <span>{action}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function download() {
  const url = URL.createObjectURL(
    new Blob([samplesCsv(archive)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "echo-2026-11-04.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Replay({ tick }: { tick?: number }) {
  const [initial] = useState(() => lookup(archive, tick));
  const [index, setIndex] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const [result, setShare] = useState<{
    index: number;
    state: "copied" | "manual";
  } | null>(null);
  const share = result?.index === index ? result.state : null;
  const point = samples[index]!;
  const url = new URL("/guide?tick=" + point.tick, window.location.origin).href;
  const chapter = chapters.reduce((active, c, i) => (index >= c.index ? i : active), 0);
  const reading = clock(index);
  async function copyMoment() {
    setPlaying(false);
    try {
      await navigator.clipboard.writeText(url);
      setShare({ index, state: "copied" });
    } catch {
      setShare({ index, state: "manual" });
    }
  }
  function seek(i: number) {
    setPlaying(false);
    setShare(null);
    setIndex(i);
  }
  useEffect(() => {
    if (!playing) return;
    function stop() {
      if (document.hidden) setPlaying(false);
    }
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  }, [playing]);
  useEffect(() => {
    if (!playing || index === last) return;
    const timer = window.setTimeout(() => {
      const next = index + 1;
      setIndex(next);
      if (next === gap || next === exit || next === last) setPlaying(false);
    }, 65);
    return () => window.clearTimeout(timer);
  }, [index, playing]);
  return (
    <section className="fg-story" aria-labelledby="fg-title">
      <div className="fg-intro">
        <p className="fg-label">Simulation archive &nbsp; / &nbsp; 04 Nov 2026</p>
        <h1 id="fg-title">
          The day <em>ECHO</em> got out.
        </h1>
        <p>
          A digital fly spent nearly three days trapped inside a building. We fixed the
          collision rules and left the fly where it was.
        </p>
      </div>
      <div className="fg-chapters">
        <div role="group" aria-label="Jump to a recorded moment">
          {chapters.map((c, i) => (
            <button
              key={c.index}
              type="button"
              aria-pressed={i === chapter}
              onClick={() => seek(c.index)}
            >
              <span>0{i + 1}</span>
              {c.label}
              <ArrowUpRight size={18} aria-hidden="true" />
            </button>
          ))}
        </div>
        <p role="status">{chapters[chapter]!.note}</p>
        <a className="fg-test" href="/collision-lab">
          Test the collision repair <ArrowUpRight size={18} aria-hidden="true" />
        </a>
      </div>
      <figure className="fg-figure">
        <div className="fg-map-wrap">
          <ExitMap index={index} />
          <div className="fg-stamp">
            {reading ? reading + " UTC" : "Exit event"}
            <small>
              {point.source === "checkpoint"
                ? "Checkpoint 2,563"
                : point.source + " · " + point.mode}
            </small>
          </div>
        </div>
        <div className="fg-console">
          <div className="fg-player">
            <button
              type="button"
              title={
                playing
                  ? "Pause"
                  : index === last
                    ? "Replay from start"
                    : "Continue replay"
              }
              className="fg-play"
              aria-label={
                playing
                  ? "Pause replay"
                  : index === last
                    ? "Replay from start"
                    : "Play records"
              }
              onClick={() => {
                if (index === last) setIndex(0);
                setShare(null);
                setPlaying(!playing);
              }}
            >
              {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
            </button>
            <button
              type="button"
              disabled={!index}
              aria-label="Previous record"
              onClick={() => seek(index - 1)}
            >
              <SkipBack />
            </button>
            <input
              type="range"
              aria-label="Recorded samples"
              min={0}
              max={last}
              value={index}
              aria-valuetext={`Record ${index + 1} of ${samples.length}, tick ${point.tick}, ${reading ? reading + " UTC" : "exit checkpoint"}`}
              onChange={(e) => seek(e.currentTarget.valueAsNumber)}
            />
            <button
              type="button"
              disabled={index === last}
              aria-label="Next record"
              onClick={() => seek(index + 1)}
            >
              <SkipForward />
            </button>
          </div>
          <div className="fg-readout">
            <span>Tick {point.tick.toLocaleString("en-US")}</span>
            <span>
              {index + 1} / {samples.length} samples
            </span>
          </div>
        </div>
        <figcaption>
          <div className="fg-actions">
            <button type="button" onClick={() => void copyMoment()}>
              {share === "copied" ? <Check /> : <Link2 />}
              {share === "copied" ? "Link copied" : "Copy moment"}
            </button>
            <button type="button" onClick={download}>
              <Download />
              Save CSV
            </button>
          </div>
          <span role="status" className="sr-only">
            {share === "copied" && "Link copied"}
            {share === "manual" && "Select the link below to copy it manually."}
          </span>
          {share === "manual" && (
            <input
              aria-label="Copy this moment’s link"
              readOnly
              value={url}
              onFocus={(e) => e.target.select()}
            />
          )}
          {tick !== undefined && samples[initial]!.tick !== tick && (
            <p>No record at this tick. Opened at the first meal.</p>
          )}
          <details>
            <summary>Map key, sources &amp; sample data</summary>
            <p>
              Orange marks the selected sample. Lines connect readings before (gold) and
              after (mint) the exit. They do not reconstruct the flight between readings.
              The hatched footprint is the building.
            </p>
            <p>
              Playback advances one sample at a time, with pauses at the exit and the
              break. Repeated ticks appear once. The scale changes as ECHO leaves the
              close-up.
            </p>
            <p>
              Local coordinates in metres, east {point.x.toFixed(3)}, south{" "}
              {point.z.toFixed(3)}.{" "}
              {point.meals === null
                ? "Meal count unknown at this checkpoint."
                : point.meals + " meals recorded."}
            </p>
            <p>
              <a
                {...EXTERNAL_LINK_PROPS}
                href={safeExternalHref(
                  "https://github.com/topherchris420/lop-nur-twin/blob/main/docs/ECHO_COLLISION.md#how-it-got-out",
                )}
              >
                Read the incident report
              </a>{" "}
              ·{" "}
              <a
                {...EXTERNAL_LINK_PROPS}
                href={safeExternalHref(
                  "https://github.com/topherchris420/lop-nur-twin/tree/main/docs/benchmarks/echo-collision/2026-11-04/live",
                )}
              >
                Journal and witness files
              </a>
            </p>
          </details>
          <a
            className="fg-credit"
            {...EXTERNAL_LINK_PROPS}
            href={safeExternalHref("https://www.openstreetmap.org/copyright")}
          >
            {archive.attribution}
          </a>
        </figcaption>
      </figure>
    </section>
  );
}

export function FieldGuide({ tick }: { tick?: number }) {
  useEffect(() => {
    titlePage("/guide");
  }, []);
  return (
    <main data-document="light" className="fg-page">
      <div className="fg-wrap">
        <nav aria-label="Guide navigation" className="fg-nav">
          <a href="/">
            <svg
              viewBox="0 0 40 36"
              width="38"
              height="34"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              aria-hidden="true"
            >
              {[0, 6, 12].map((y) => (
                <path
                  key={y}
                  transform={`translate(0 ${y})`}
                  d="M2 11L20 2 38 11 20 20Z"
                />
              ))}
            </svg>
            Lop Nur Twin
          </a>
          <span className="fg-label">Field guide</span>
          <a href="#explore">
            Worlds &amp; labs <ArrowDown size={17} aria-hidden="true" />
          </a>
        </nav>
        <Replay tick={tick} />
        <Directory />
        <footer className="fg-label">
          Vers3Dynamics{" "}
          <a
            {...EXTERNAL_LINK_PROPS}
            href={safeExternalHref("https://github.com/topherchris420/lop-nur-twin")}
          >
            Source on GitHub ↗
          </a>
        </footer>
      </div>
    </main>
  );
}
