import { useRef, useState } from "react";
import { numberOf } from "./institutionLab";
import {
  checkedReport,
  pairCount,
  teamProtocol,
  type ArmSummary,
  type TeamReport,
} from "./teamReport";
import type { Formation } from "./studioProtocol";

function Comparison({ report: r }: { report: TeamReport }) {
  const [selected, select] = useState(0);
  const fields: [string, keyof ArmSummary][] = [
    ["Supported answers", "supported"],
    ["False final directions", "falseFinal"],
    ["False posts", "falsePosts"],
    ["All posts", "posts"],
    ["Abstentions", "abstained"],
    ["Regressions", "regression"],
    ["Incomplete", "incomplete"],
    ["Role changes", "reassigned"],
    ["Disagreements", "disagreements"],
    ["Useful disagreements", "usefulDisagreement"],
    ["Post bytes", "bytes"],
    ["Reserved tokens", "reserved"],
    ["Reported tokens", "reported"],
  ];
  const sum = (mode: Formation, key: keyof ArmSummary) =>
    r.pairs.reduce((s, p) => s + Number(p[mode][key]), 0);
  const describe = (a: ArmSummary) =>
    a.incomplete
      ? "Incomplete"
      : a.supported
        ? "Supported"
        : a.abstained
          ? "Abstained"
          : a.falseFinal
            ? "False"
            : "Other";
  const pair = r.pairs[selected]!;
  return (
    <div>
      <h4>
        Local copy ·{" "}
        {r.generation === "scripted" ? "Scripted calibration" : "Model study"}
        <small>Unverified source</small>
      </h4>
      <p>
        {r.pairs.filter((p) => p.matched).length} matched pairs · {pairCount} assigned per
        arm · commit {r.commit.slice(0, 8)}
      </p>
      <table>
        <thead>
          <tr>
            <th>All assignments</th>
            <th>Fixed</th>
            <th>Flexible</th>
          </tr>
        </thead>
        <tbody>
          {fields.map(([label, key]) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{sum("fixed", key)}</td>
              <td>{sum("flexible", key)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="io-small">
        Dark teal marks an answer supported only in the fixed arm. Rust marks flexible
        only. A dot marks a tie and a dash marks an unmatched pair.
      </p>
      <div className="io-pairs">
        {r.pairs.map((p, i) => {
          const winner = !p.matched
            ? "Unmatched"
            : p.fixed.supported === p.flexible.supported
              ? "Tie"
              : p.fixed.supported
                ? "Fixed"
                : "Flexible";
          return (
            <button
              key={i}
              data-winner={winner}
              aria-label={"Pair " + (i + 1) + " · " + winner}
              aria-pressed={i === selected}
              onClick={() => select(i)}
            >
              {winner === "Unmatched" ? "–" : winner === "Tie" ? "·" : winner[0]}
            </button>
          );
        })}
      </div>
      <p role="status">
        Pair {numberOf(selected + 1)} · Fixed {describe(pair.fixed).toLowerCase()} ·
        Flexible {describe(pair.flexible).toLowerCase()} ·{" "}
        {pair.matched
          ? "Change of " + (pair.flexible.bytes - pair.fixed.bytes) + " bytes"
          : "Excluded from paired comparisons"}
      </p>
      <p className="io-small">
        Machine scores only. Human assessments of discoveries, assertions and artwork stay
        in the separate reader record. A checksum does not authenticate a file.
      </p>
    </div>
  );
}
export default function StudyDesk() {
  const [report, show] = useState<TeamReport | null>(null);
  const [error, fail] = useState(false);
  const latest = useRef(0);
  async function load(file: File) {
    const id = ++latest.current;
    show(null);
    fail(false);
    try {
      if (file.size > 65536) throw new Error();
      const data = await file.text();
      if (latest.current === id) show(checkedReport(JSON.parse(data)));
    } catch {
      if (latest.current === id) fail(true);
    }
  }
  return (
    <section className="io-spread io-study">
      <div>
        <span className="rc-kicker">Preregistered comparison · v3</span>
        <h3>Who leads the second round?</h3>
        <p>
          Both groups get the same synthetic system. James can invite Luca or Jasmine.
          Only in the flexible group can an accepting colleague take the lead. Elena
          checks both groups.
        </p>
        <p>
          Each arm gets eight turns, four numerical runs, 180 seconds and a ceiling of
          131,072 tokens. The scripted calibration uses none of those tokens.
        </p>
        <details>
          <summary>How scoring works</summary>
          <p>
            Count a final direction only when the longer reading and a separate
            steady-state calculation support it. Keep false claims and abstentions. A
            useful disagreement must challenge a wrong direction and precede a supported
            correction.
          </p>
          <p>
            Two independent readers check additional discoveries against the same cited
            items. They score fidelity, clarity of the mapping, a way to check it and
            stated limits. Missing judgments stay unknown.
          </p>
        </details>
        <details>
          <summary>Protocol and private run guide</summary>
          <p>docs/RAIN_OBSERVATORY.md</p>
          <p>server/rain/studio/institution-study-v3.json</p>
          <pre>{teamProtocol}</pre>
        </details>
      </div>
      <div>
        <label className="io-upload">
          Open a private comparison
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0];
              e.currentTarget.value = "";
              if (file) void load(file);
            }}
          />
        </label>
        {error && (
          <p role="alert">
            Choose an intact summary.json from the v3 study, at most 64 KiB.
          </p>
        )}
        {report ? (
          <>
            <Comparison report={report} />
            <button onClick={() => show(null)}>Clear comparison</button>
          </>
        ) : (
          <p>
            Choose the study’s <b>summary.json</b> to inspect all {pairCount} pairs,
            including losses. This view runs no study and sends nothing. Leaving the page
            clears the comparison. No result enters a group’s context.
          </p>
        )}
      </div>
    </section>
  );
}
