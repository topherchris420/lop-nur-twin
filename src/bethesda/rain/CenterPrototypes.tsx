import { ScrollRegion } from "../../components/ui/ScrollRegion";
import { useState } from "react";
import {
  isPerspective,
  PERSPECTIVES,
  type Perspective,
} from "../../rain/meeting/perspectives";
import type { History } from "../../rain/curiosity/lineage";
import { parseIndependentJson } from "../../rain/curiosity/independent";
import { OpenHistory, Timeline } from "./PersonalHistory";
import { Load, Packet, Confirm } from "./StudyPackets";
import {
  design,
  linkDesign,
  proposeTest,
  readDesign,
  testDetector,
  transforms,
  type Design,
  type TestPlan,
} from "./prototypeBench";

function DetectorTest({ recipe }: { recipe: Design }) {
  const [samples, paste] = useState(""),
    [source, declare] = useState<"synthetic" | "recorded">("synthetic"),
    [units, unit] = useState(""),
    [reference, cite] = useState(""),
    [plan, preview] = useState<TestPlan>(),
    [result, save] = useState<ReturnType<typeof testDetector>>(),
    [error, fail] = useState(false);
  if (result) {
    const peak = Math.max(
      recipe.threshold,
      ...result.trace.map((pt) => Math.abs(pt.value ?? 0)),
    );
    const y = (v: number) => 100 - (88 * v) / peak;
    return (
      <div className="is-stack">
        <h3>
          {result.onsets.length
            ? "Trigger samples · " + result.onsets.join(", ")
            : "No threshold crossing lasted long enough"}
        </h3>
        <p>
          {source} · {reference} · {units}. Counts begin at sample 1. Each continuous
          excursion triggers once. These are exploratory signals, with no independent
          truth labels.
        </p>
        <svg
          viewBox="0 0 680 200"
          role="img"
          aria-label="Transformed signal with threshold lines and first trigger points. Exact values follow in the sample trace."
          width="100%"
        >
          <rect width="680" height="200" fill="var(--sheet)" />
          {[recipe.threshold, -recipe.threshold, 0].map((t) => (
            <line
              key={t}
              x1="0"
              y1={y(t)}
              x2="680"
              y2={y(t)}
              stroke={t === 0 ? "var(--line)" : "var(--red)"}
              strokeDasharray="5 4"
            />
          ))}
          <polyline
            fill="none"
            stroke="var(--blue)"
            strokeWidth="2"
            points={result.trace
              .filter((p) => p.value !== null)
              .map(
                (p) =>
                  6 +
                  (668 * (p.sample - 1)) / samplesCount(result) +
                  "," +
                  y(p.value ?? 0),
              )
              .join(" ")}
          />
          {result.onsets.map((k) => (
            <circle
              key={k}
              cx={6 + (668 * (k - 1)) / samplesCount(result)}
              cy={y(result.trace[k - 1]?.value ?? 0)}
              r="4"
              fill="var(--red)"
            />
          ))}
        </svg>
        <details>
          <summary>Sample trace in {units}</summary>
          <ScrollRegion className="er-scroll" label="Sample trace">
            <pre>
              {result.trace
                .map(
                  (t) =>
                    t.sample +
                    " · " +
                    (t.value ?? "warming up") +
                    (t.active ? " · active" : ""),
                )
                .join("\n")}
            </pre>
          </ScrollRegion>
        </details>
        <Packet name="prototype-trace" label="Save test record" value={result} />
        <button
          onClick={() => {
            save(undefined);
            preview(undefined);
          }}
        >
          Prepare a new test
        </button>
      </div>
    );
  }
  return plan ? (
    <div className="is-stack">
      <p>
        Review this detector, the exact sample values and declared source before running.
        Reported units and provenance are unverified.
      </p>
      <ScrollRegion className="er-scroll" label="Proposed detector test">
        <pre>{JSON.stringify(plan, null, 2)}</pre>
      </ScrollRegion>
      <Confirm
        key={plan.digest}
        digest={plan.digest}
        label="Run approved prototype"
        onConfirm={(typed, checked) => save(testDetector(plan, typed, checked))}
      >
        I authorize this single offline detector test on the displayed sample sequence.
      </Confirm>
      <button onClick={() => preview(undefined)}>Change samples</button>
    </div>
  ) : (
    <div className="is-stack">
      <label>
        Source
        <select
          value={source}
          onChange={(e) =>
            declare(e.target.value === "synthetic" ? "synthetic" : "recorded")
          }
        >
          <option value="synthetic">Synthetic</option>
          <option value="recorded">Recorded · existing data only</option>
        </select>
      </label>
      <label>
        Source reference
        <input maxLength={120} value={reference} onChange={(e) => cite(e.target.value)} />
      </label>
      <label>
        Signal units
        <input maxLength={40} value={units} onChange={(e) => unit(e.target.value)} />
      </label>
      <label>
        Samples · JSON list of 6 to 512 numbers
        <textarea
          rows={4}
          maxLength={16000}
          value={samples}
          placeholder="[0, 0, 1, 3, 4, 2]"
          onChange={(e) => paste(e.target.value)}
        />
      </label>
      <button
        disabled={!samples.trim() || !reference.trim() || !units.trim()}
        onClick={() => {
          try {
            const data = parseIndependentJson(samples);
            if (!Array.isArray(data)) throw new Error();
            preview(proposeTest(recipe, source, units.trim(), reference.trim(), data));
            fail(false);
          } catch {
            fail(true);
          }
        }}
      >
        Review prototype test
      </button>
      {error && (
        <p role="alert">
          Use finite numbers within ±1 billion and enough samples for warmup and
          persistence.
        </p>
      )}
    </div>
  );
}
function samplesCount(result: ReturnType<typeof testDetector>) {
  return result.trace.length - 1;
}

function Workbench({ book }: { book: History }) {
  const [reply, select] = useState(book.entries.at(-1)!.reply),
    [hypothesis, write] = useState(""),
    [method, change] = useState<(typeof transforms)[number]>(transforms[0]),
    [threshold, setLevel] = useState(""),
    [span, windowSize] = useState("3"),
    [persistence, hold] = useState("2"),
    [recipe, lock] = useState<Design>(),
    [error, fail] = useState(false);
  const current = book.entries.find((e) => e.reply === reply)!;
  if (recipe)
    return (
      <div className="is-stack">
        <p className="is-quote">{recipe.hypothesis}</p>
        <small>
          {recipe.transform} · absolute threshold {recipe.threshold} · persistence{" "}
          {recipe.persistence} samples
        </small>
        <Packet name="detector" label="Save working design" value={recipe} />
        <DetectorTest recipe={recipe} />
        <button onClick={() => lock(undefined)}>Return to design and discard test</button>
      </div>
    );
  return (
    <div className="is-stack">
      <h3>Build a signal detector</h3>
      <p>
        Choose the latest active entry for a topic. A detector triggers when the magnitude
        of a transformed sample meets or exceeds your threshold for the specified run of
        samples.
      </p>
      <details>
        <summary>Reuse a previous design</summary>
        <Load
          title="Detector design"
          action="Check design against history"
          apply={(text) => {
            const d = readDesign(text);
            linkDesign(book, d);
            lock(d);
          }}
        />
      </details>
      <label>
        Source position
        <select
          value={reply}
          onChange={(e) => {
            select(e.target.value);
            write("");
          }}
        >
          {book.entries.map((item, i) => (
            <option key={item.reply} value={item.reply}>
              {i + 1} · {item.topic} · {item.position}
            </option>
          ))}
        </select>
      </label>
      <p className="is-quote">{current.conclusion}</p>
      <label>
        What do you expect the detector to reveal?
        <textarea
          value={hypothesis}
          maxLength={300}
          rows={2}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <label>
        Signal transformation
        <select
          value={method}
          onChange={(e) => {
            const m = transforms.find((x) => x === e.target.value);
            if (m) change(m);
          }}
        >
          {transforms.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      {method === transforms[2] && (
        <label>
          Preceding samples in the mean
          <input
            type="number"
            min={1}
            max={32}
            value={span}
            onChange={(e) => windowSize(e.target.value)}
          />
        </label>
      )}
      <div className="is-grid">
        <label>
          Positive threshold
          <input
            type="number"
            min={0}
            step="any"
            value={threshold}
            onChange={(e) => setLevel(e.target.value)}
          />
        </label>
        <label>
          Consecutive samples
          <input
            type="number"
            min={1}
            max={16}
            value={persistence}
            onChange={(e) => hold(e.target.value)}
          />
        </label>
      </div>
      <button
        disabled={!hypothesis.trim() || !threshold}
        onClick={() => {
          try {
            const d = design({
              seat: book.seat,
              reply,
              hypothesis: hypothesis.trim(),
              transform: method,
              span: method === transforms[2] ? Number(span) : 1,
              threshold: Number(threshold),
              persistence: Number(persistence),
            });
            linkDesign(book, d);
            lock(d);
            fail(false);
          } catch {
            fail(true);
          }
        }}
      >
        Freeze detector
      </button>
      {error && (
        <p role="alert">
          Use the latest non-withdrawn hypothesis for this topic, a positive threshold,
          and whole sample counts within bounds.
        </p>
      )}
    </div>
  );
}

export function CenterPrototypes() {
  const [seat, choose] = useState<Perspective>("James"),
    [book, open] = useState<History>();
  return (
    <div className="is-stack">
      <h3>Research histories &amp; prototype bench</h3>
      {book ? (
        <>
          <Timeline book={book} />
          <Workbench book={book} />
        </>
      ) : (
        <>
          <p>
            In Independent studies, respond to a brief and save a private research entry.
            Bring that file here to inspect revisions and build a working detector. No
            device or model connects to this bench.
          </p>
          <label>
            Researcher
            <select
              value={seat}
              onChange={(e) => {
                const v = e.target.value;
                if (isPerspective(v)) choose(v);
              }}
            >
              {PERSPECTIVES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <OpenHistory key={seat} seat={seat} open={open} />
        </>
      )}
    </div>
  );
}
