import { useEffect, useState } from "react";
import episode from "../../../docs/benchmarks/rain-collaboration/episode-assumption-v1.json" with { type: "json" };
import evidence from "../../../docs/benchmarks/rain-collaboration/evidence-E-assumption-v1.json" with { type: "json" };
import { sha256Json } from "../../rain/sha256.js";
import { verifyChain } from "./studioProtocol";

const { sha256, ...body } = evidence;
const events = episode.journal;
export const intact =
  sha256 === episode.evidence_sha256 &&
  sha256Json(body) === sha256 &&
  verifyChain(events, evidence.provenance.journal_head_sha256);
const stages = [
  "Open question",
  "Hypothesis",
  "Test design",
  "First measurements",
  "Two objections",
  "Discriminating test",
  "Longer window",
  "Replication",
  "Record check",
  "Initial standing",
  "Revised method",
  "Held-out test",
  "Final standing",
  "Close",
];
const fmt = (v: number) => Number(v.toPrecision(6));
function describe(e: (typeof events)[number]) {
  const d = e.data;
  if (d.statement) return d.statement;
  if (d.challenges) return evidence.challenges.map((c) => c.text).join(" ");
  if (d.compare)
    return (
      d.compare.map(fmt).join(" vs ") + " rad/s · " + (d.window ?? d.window_s + " s")
    );
  if (d.rms) return "RMS displacement · " + d.rms.map(fmt).join(" and ") + " m";
  if (d.measurements)
    return (
      d.measurements.corrected_within_step +
      " of " +
      episode.held_out.length +
      " corrected predictions within one grid step. The short window misplaced " +
      d.measurements.template_misplaces_peak +
      " peaks."
    );
  if (d.records_verified)
    return (
      "Records verified · maximum reference error " + fmt(d.max_reference_error_m) + " m"
    );
  if (d.revised) return d.revised.map((pair) => pair.join(" → ")).join(" · ");
  if (e.kind === "claim.standing")
    return Object.entries(d)
      .map(([k, v]) => k + " " + v)
      .join(" · ");
  if (d.c3) return d.c3 + " " + d.a2;
  return (
    "Simulated oscillator · " +
    d.oscillator?.mass +
    " kg · damping " +
    d.oscillator?.damping +
    " kg/s"
  );
}
export function RecordDetail({
  value,
  label = "Inspect record",
}: {
  value: unknown;
  label?: string;
}) {
  return (
    <details>
      <summary>{label}</summary>
      <pre>{JSON.stringify(value, null, 2)}</pre>
    </details>
  );
}
export function StudioReplay({ setup }: { setup: () => void }) {
  const [cursor, seek] = useState(5);
  const [playing, play] = useState(false);
  useEffect(() => {
    if (!playing || cursor >= events.length) return;
    const ticker = setTimeout(() => seek(cursor + 1), 2800);
    return () => clearTimeout(ticker);
  }, [playing, cursor]);
  if (!intact)
    return <p role="alert">Recording integrity check failed. Studio unavailable.</p>;
  const e = events[cursor - 1]!;
  const shown = events.slice(0, cursor);
  const hashes = shown.flatMap((x) =>
    Array.isArray(x.data.runs)
      ? x.data.runs
      : x.data.held_out_test_sha256
        ? [x.data.held_out_test_sha256]
        : [],
  );
  const runs = evidence.runs.filter((r) => hashes.includes(r.record_sha256));
  const claims = evidence.claims.filter(
    (c) => cursor >= 11 || (cursor >= 10 && ["C-1", "C-2", "M-1"].includes(c.claim_id)),
  );
  const active = playing && cursor < events.length;
  return (
    <>
      <header className="os-objective">
        <span>Scripted replay · Demonstration B</span>
        <h3>{evidence.title}</h3>
        <p>Recorded simulation · Rule-based seats · No model calls or new experiments</p>
      </header>
      <div className="os-tools">
        <button
          className="os-primary"
          onClick={() => {
            if (cursor === events.length) seek(1);
            play(!active);
          }}
        >
          {active ? "Pause replay" : cursor === events.length ? "Replay" : "Play"}
        </button>
        <button
          onClick={() => {
            play(false);
            seek(cursor - 1);
          }}
          disabled={cursor === 1}
        >
          Back
        </button>
        <button
          onClick={() => {
            play(false);
            seek(cursor + 1);
          }}
          disabled={cursor === events.length}
        >
          Next
        </button>
        <input
          aria-label="Replay event"
          type="range"
          min={1}
          max={events.length}
          value={cursor}
          onChange={(ev) => {
            play(false);
            seek(+ev.target.value);
          }}
        />
        <output>
          {cursor} / {events.length}
        </output>
        <button onClick={setup}>Set up live session</button>
      </div>
      <div className="os-columns">
        <section>
          <h4>
            Shared board <small>Latest first</small>
          </h4>
          <ol reversed>
            {shown.reverse().map((row) => (
              <li key={row.seq}>
                <button
                  className="os-entry"
                  aria-current={row.seq === cursor ? "step" : undefined}
                  onClick={() => {
                    play(false);
                    seek(row.seq);
                  }}
                >
                  <span>
                    <b>
                      {episode.roster.find((r) => r.agent_id === row.actor)?.holder ??
                        "host"}
                    </b>{" "}
                    {row.generation === "host" ? "" : "· " + row.generation} ·{" "}
                    {stages[row.seq - 1]} <small>#{row.seq}</small>
                  </span>
                  {describe(row)}
                </button>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h4>
            Evidence <small>Chain checked</small>
          </h4>
          <figure>
            <figcaption>RMS displacement · metres</figcaption>
            {runs
              .filter((r) => r.measurements.rms_treatment_m !== undefined)
              .map((r) => {
                const m = r.measurements;
                return (
                  <div key={r.run_id} className="os-measure">
                    {fmt(m.omega_rad_s!)} rad/s · {fmt(m.duration_s!)} s{" "}
                    <strong>{fmt(m.rms_treatment_m!)} m</strong>
                    <meter
                      min="0"
                      max="1"
                      value={m.rms_treatment_m}
                      aria-label={r.purpose}
                    />
                  </div>
                );
              })}
            {!runs.length && <p>Measurements appear at event 4.</p>}
            <p>
              Host plot of archived runs. Short and long windows include start-up motion.
            </p>
          </figure>
          <RecordDetail
            label={"Event " + cursor + " · " + stages[cursor - 1]}
            value={e}
          />
          {cursor >= 5 &&
            evidence.challenges.map((c) => (
              <RecordDetail
                key={c.challenge_id}
                label={
                  c.challenge_id +
                  " → " +
                  c.target_claim_id +
                  (cursor >= 10 ? " · " + c.resolution : " · open")
                }
                value={cursor >= 10 ? c : { text: c.text }}
              />
            ))}
          {claims.map((c) => (
            <RecordDetail
              key={c.claim_id}
              label={c.claim_id + (c.supersedes ? " replaces " + c.supersedes : "")}
              value={cursor >= 13 ? c : { statement: c.statement, author: c.author }}
            />
          ))}
          {runs.map((r) => (
            <RecordDetail key={r.run_id} label={r.run_id + " · " + r.purpose} value={r} />
          ))}
          {cursor >= 12 && (
            <RecordDetail
              label="Held-out systems and run hashes"
              value={episode.held_out}
            />
          )}
          <p className="os-note">
            This demonstration tests a textbook correction in a linear oscillator. A
            digest checks the recording, not the truth of a claim.
          </p>
        </section>
      </div>
    </>
  );
}
