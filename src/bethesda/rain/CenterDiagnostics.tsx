import { ScrollRegion } from "../../components/ui/ScrollRegion";
import { useState } from "react";
import { Load, Confirm, Packet } from "./StudyPackets";
import {
  inspectCapture,
  comparisonRequest,
  diagnose,
  maxCapture,
} from "./replayDifferences";

type Capture = ReturnType<typeof inspectCapture>;
function Import({
  title,
  file,
  assign,
  lines,
}: {
  title: string;
  file?: Capture;
  assign: (v?: Capture) => void;
  lines: boolean;
}) {
  return (
    <div className="is-sheet is-stack">
      <h4>{title}</h4>
      {file ? (
        <>
          <small>{file.digest}</small>
          <details>
            <summary>Review first 800 characters</summary>
            <ScrollRegion className="er-scroll" label="Capture excerpt">
              <pre>{file.text.slice(0, 800)}</pre>
            </ScrollRegion>
          </details>
          <button onClick={() => assign()}>Replace {title.toLowerCase()}</button>
        </>
      ) : (
        <Load
          title={title + " text"}
          action={"Stage " + title.toLowerCase()}
          limit={maxCapture}
          formats={lines ? ".jsonl,.ndjson" : ".json,application/json"}
          apply={(text) => assign(inspectCapture(text, lines ? "jsonl" : "json"))}
        />
      )}
    </div>
  );
}
export function CenterDiagnostics() {
  const [a, setA] = useState<Capture>(),
    [b, setB] = useState<Capture>(),
    [lines, mode] = useState(true),
    [result, show] = useState<ReturnType<typeof diagnose>>(),
    [error, fail] = useState(false);
  const plan = a && b ? comparisonRequest(a, b) : null;
  return (
    <section className="is-stack">
      <h3>Replay diagnostics</h3>
      <p>
        Locate the first differing field in two retained records. Use JSON Lines for one
        record per line with a unique string id. Use JSON for a single document, including
        a report or registration. Both inputs must use the same format.
      </p>
      {result ? (
        <>
          <h4>{result.conclusion}</h4>
          <p role="status">
            Records · {result.referenceRows} original, {result.candidateRows} repeated.{" "}
            {result.changed} changed, {result.missing} missing, {result.added} added,{" "}
            {result.reordered} shifted in position.
          </p>
          <p>
            {result.fields} differences. A missing branch counts once. The first 16 follow
            in reference order. Numeric change is repeat minus original.
          </p>
          {result.examples.map((v, i) => (
            <div key={i} className="is-sheet">
              <strong>{v.record}</strong>
              <p>{v.field}</p>
              <code>
                {v.left} → {v.right}
              </code>
              {v.change !== null && <p>Change · {v.change}</p>}
            </div>
          ))}
          {result.largest && (
            <p>
              Largest absolute numeric change · {result.largest.change} at{" "}
              {result.largest.record} {result.largest.field}. Compare units before
              interpreting.
            </p>
          )}
          <p>
            {result.scope} The file includes excerpts of differences. Keep it private.
          </p>
          <Packet
            name="replay-differences"
            label="Save diagnostic report"
            value={result}
          />
          <button
            onClick={() => {
              setA(undefined);
              setB(undefined);
              show(undefined);
            }}
          >
            Compare another pair
          </button>
        </>
      ) : (
        <>
          <label>
            Format
            <select
              disabled={!!a || !!b}
              value={lines ? "lines" : "object"}
              onChange={(e) => mode(e.target.value === "lines")}
            >
              <option value="lines">JSON Lines · match by id</option>
              <option value="object">JSON · compare by field and array position</option>
            </select>
          </label>
          <p>
            Use UTF-8 files up to 8 MiB each. Compare the original files if exact bytes
            matter. Browser number precision and pasted line endings can obscure
            differences.
          </p>
          <div className="is-grid">
            <Import
              title="Reference"
              file={a}
              assign={(v) => {
                setA(v);
                fail(false);
              }}
              lines={lines}
            />
            <Import
              title="Repeat"
              file={b}
              assign={(v) => {
                setB(v);
                fail(false);
              }}
              lines={lines}
            />
          </div>
          {plan && a && b && (
            <Confirm
              key={plan.digest}
              digest={plan.digest}
              label="Compare retained records"
              onConfirm={(prefix, reviewed) => {
                try {
                  show(diagnose(a, b, prefix, reviewed));
                  fail(false);
                } catch {
                  fail(true);
                }
              }}
            >
              I reviewed the two inputs and approve this offline comparison. No study will
              be rerun.
            </Confirm>
          )}
          {error && (
            <p role="alert">
              Check format, unique IDs, duplicate keys, record sizes, nesting and numeric
              bounds. No comparison was saved.
            </p>
          )}
        </>
      )}
    </section>
  );
}
