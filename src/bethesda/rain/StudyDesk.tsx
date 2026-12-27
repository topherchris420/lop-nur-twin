import { createContext, useContext, useRef, useState } from "react";
import { numberOf } from "./institutionLab";
import {
  checkedReport,
  pairCount,
  teamProtocol,
  type ArmSummary,
  type TeamReport,
} from "./teamReport";
import type { Formation } from "./studioProtocol";

// Only the optional private HTML build supplies a value. No report appears
// in a visit's shelf, charter, journal or export.
export const ScriptedCopy = createContext<TeamReport | null>(null);

function Comparison({ report: r }: { report: TeamReport }) {
  const fields: [string, keyof ArmSummary][] = [
    ["Supported answers", "supported"],
    ["False final directions", "falseFinal"],
    ["Wrong directions in posts", "falsePosts"],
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
        Machine scores only. Human assessments of discoveries, assertions and artwork stay
        in the separate reader record. A checksum does not authenticate a file.
      </p>
    </div>
  );
}
function PairView({ pairs }: Pick<TeamReport, "pairs">) {
  const results = pairs.map((p) =>
    !p.matched
      ? "Unmatched"
      : p.fixed.supported === p.flexible.supported
        ? "Tie"
        : p.fixed.supported
          ? "Fixed"
          : "Flexible",
  );
  const [selected, select] = useState(() =>
    Math.max(
      0,
      results.findIndex((r) => r === "Fixed" || r === "Flexible"),
    ),
  );
  const symbols = { Fixed: "←", Flexible: "→", Tie: "=", Unmatched: "–" };
  const count = (value: keyof typeof symbols) =>
    results.filter((r) => r === value).length;
  const describe = (a: ArmSummary) =>
    a.incomplete
      ? "incomplete"
      : a.supported
        ? "supported"
        : a.abstained
          ? "abstained"
          : a.falseFinal
            ? "false direction"
            : "unsupported";
  const pair = pairs[selected]!;
  const difference = pair.flexible.bytes - pair.fixed.bytes;
  return (
    <div className="io-paired">
      <h4>Compare supported directions</h4>
      <p>
        ← {count("Fixed")} fixed only · → {count("Flexible")} flexible only ·{" "}
        {count("Tie")} tied · {count("Unmatched")} unmatched
      </p>
      <div className="io-pairs" role="group" aria-label="Inspect each assignment pair">
        {results.map((winner, i) => (
          <button
            key={i}
            data-winner={winner}
            aria-label={"Pair " + numberOf(i + 1) + " · " + winner}
            aria-pressed={i === selected}
            onClick={() => select(i)}
          >
            {numberOf(i + 1)}
            <span aria-hidden="true">{symbols[winner]}</span>
          </button>
        ))}
      </div>
      <div role="status" aria-atomic="true">
        <b>Pair {numberOf(selected + 1)}</b> · Fixed {describe(pair.fixed)} · Flexible{" "}
        {describe(pair.flexible)}
        <p className="io-small">
          {pair.fixed.regression && "Fixed lost a correct opening answer. "}
          {pair.flexible.regression && "Flexible lost a correct opening answer. "}
          {!pair.matched
            ? "Excluded from paired comparisons."
            : difference === 0
              ? "Both boards used the same number of bytes."
              : "The flexible team sent " +
                Math.abs(difference) +
                (difference > 0 ? " more " : " fewer ") +
                (Math.abs(difference) === 1 ? "byte." : "bytes.")}{" "}
          {pair.fixed.usefulDisagreement && pair.flexible.usefulDisagreement
            ? "Both teams met the useful disagreement criterion."
            : pair.fixed.usefulDisagreement
              ? "Only the fixed team met the useful disagreement criterion."
              : pair.flexible.usefulDisagreement
                ? "Only the flexible team met the useful disagreement criterion."
                : "No qualifying disagreement recorded."}
        </p>
      </div>
    </div>
  );
}
export default function StudyDesk() {
  const attached = useContext(ScriptedCopy);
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
        {report && <PairView key={report.sha256} pairs={report.pairs} />}
        {report?.generation === "scripted" && (
          <p className="io-small">
            The scripts set different thresholds for abstaining. James waits within 1.5%
            of equality, Jasmine within 3%. Luca uses the ordinary decision band. These
            choices can change the outcome when the lead changes.
          </p>
        )}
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
        {attached && !report && (
          <div className="io-attached">
            <h4>Included in this private copy</h4>
            <p>Scripted calibration · {pairCount} pairs · zero model calls</p>
            <button
              className="os-primary"
              onClick={() => {
                latest.current++;
                fail(false);
                show(attached);
              }}
            >
              Open included comparison
            </button>
          </div>
        )}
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
            {attached ? "Or choose" : "Choose"} a study’s <b>summary.json</b> to inspect
            all {pairCount} pairs, including losses. This view runs no study and sends
            nothing. Leaving the page closes the comparison. No result enters a group’s
            context.
          </p>
        )}
      </div>
    </section>
  );
}
