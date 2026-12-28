import { useState, type MouseEvent } from "react";
import { parseArtifact, type Artifact } from "../../rain/curiosity/artifact";
import { CuriosityArtifact } from "./CuriosityArtifact";

type Point = [number, number];
type Label = [number, number, string];
type Pair = [string, string];

function NumericPair({
  pair,
  set,
  tone = false,
}: {
  pair: Pair;
  set: (p: Pair) => void;
  tone?: boolean;
}) {
  return (
    <div className="curiosity-artifact-pair">
      {(tone ? ["Hz", "ms"] : ["X", "Y"]).map((name, i) => (
        <label key={name}>
          {name}
          <input
            type="number"
            inputMode="numeric"
            step={1}
            min={tone ? (i ? 50 : 80) : 0}
            max={tone ? (i ? 500 : 1200) : 100}
            value={pair[i]}
            required={tone}
            onChange={(e) =>
              set(i ? [pair[0], e.target.value] : [e.target.value, pair[1]])
            }
          />
        </label>
      ))}
    </div>
  );
}

function validate(raw: unknown) {
  try {
    return parseArtifact(raw);
  } catch {
    return null;
  }
}

/** Only mounted for a manual reply to an existing method proposal. */
export function CuriosityEditor({ method }: { method: string }) {
  const [kind, select] = useState<Artifact["kind"] | "">("");
  const [title, rename] = useState("");
  const [form, setForm] = useState(method.length <= 48 ? method : "");
  const [text, write] = useState("");
  const [tones, tune] = useState<Pair[]>([["", ""]]);
  const [strokes, draw] = useState<Point[][]>([[]]);
  const [labels, annotate] = useState<Label[]>([]);
  const [xy, position] = useState<Pair>(["", ""]);
  const [label, mark] = useState("");
  const drawing = kind === "sketch" || kind === "diagram";
  const tagging = kind === "diagram" && !!label.trim();
  const line = strokes[strokes.length - 1]!;
  const closed = tagging ? labels.length >= 8 : line.length >= 24;
  const located = xy.every(
    (v) => v !== "" && Number.isInteger(+v) && +v >= 0 && +v <= 100,
  );
  function place(point: Point) {
    if (closed) return;
    if (tagging) {
      annotate([...labels, [...point, label]]);
      mark("");
    } else draw([...strokes.slice(0, -1), [...line, point]]);
    position(["", ""]);
  }
  function plot(e: MouseEvent<HTMLButtonElement>) {
    if (!e.detail) {
      if (located) place([+xy[0], +xy[1]]);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    const axis = (n: number) => Math.max(0, Math.min(100, Math.round(n * 100)));
    place([
      axis((e.clientX - box.left) / box.width),
      axis((box.bottom - e.clientY) / box.height),
    ]);
  }
  const work =
    kind &&
    validate({
      kind,
      title,
      ...(kind === "text"
        ? { method: form, text }
        : kind === "sound"
          ? { tones: tones.map(([hz, ms]) => [Number(hz), Number(ms)]) }
          : { strokes, ...(kind === "diagram" ? { labels } : {}) }),
    });
  const pending = drawing && (tagging || xy.some((v) => v !== ""));
  const warning = !kind
    ? ""
    : pending
      ? "Place or clear the pending point or label."
      : !work
        ? "Finish your work or choose None."
        : "";
  return (
    <div className="curiosity-artifact-editor">
      <label>
        Attach work · optional
        <select
          value={kind}
          onChange={(e) => select(e.target.value as typeof kind)}
          ref={(el) => {
            el?.setCustomValidity(warning);
          }}
        >
          <option value="">None</option>
          <option value="text">Text or poetry</option>
          <option value="sketch">Sketch</option>
          <option value="diagram">Labeled diagram</option>
          <option value="sound">Sound</option>
        </select>
      </label>
      <input
        type="hidden"
        name="artifact"
        value={!kind ? "" : warning ? "invalid" : JSON.stringify(work)}
      />
      {kind && (
        <>
          <small>Proposed method · {method}</small>
          <label>
            Work title
            <input
              value={title}
              maxLength={80}
              required
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          {kind === "text" && (
            <>
              <label>
                Form or method
                <input
                  value={form}
                  maxLength={48}
                  required
                  onChange={(e) => setForm(e.target.value)}
                />
              </label>
              <label>
                Text
                <textarea
                  rows={4}
                  required
                  maxLength={1200}
                  value={text}
                  onChange={(e) => write(e.target.value)}
                />
              </label>
            </>
          )}
          {kind === "sound" && (
            <>
              <p>Enter 80–1200 Hz and 50–500 ms per tone.</p>
              {tones.map((pair, i) => (
                <fieldset key={i}>
                  <legend>Tone {i + 1}</legend>
                  <NumericPair
                    tone
                    pair={pair}
                    set={(v) => tune(tones.map((p, index) => (index === i ? v : p)))}
                  />
                </fieldset>
              ))}
              <div className="curiosity-artifact-tools">
                <button
                  type="button"
                  disabled={tones.length >= 12}
                  onClick={() => tune([...tones, ["", ""]])}
                >
                  Add tone
                </button>
                <button
                  type="button"
                  disabled={tones.length === 1}
                  onClick={() => tune(tones.slice(0, -1))}
                >
                  Remove last
                </button>
              </div>
            </>
          )}
          {drawing && (
            <>
              <p>
                Tap the grid or enter coordinates from 0 to 100, starting at bottom left.
                Use at least two points per line.
              </p>
              {kind === "diagram" && (
                <label>
                  Type a label before placing it
                  <input
                    value={label}
                    maxLength={16}
                    onChange={(e) => mark(e.target.value)}
                  />
                </label>
              )}
              <div className="curiosity-artifact-plot">
                <button
                  type="button"
                  className="curiosity-artifact-pad"
                  aria-label="Plot on grid using coordinates"
                  disabled={closed}
                  onClick={plot}
                />
                <svg aria-hidden="true" viewBox="0 0 100 100">
                  {strokes.map((row, i) => (
                    <g key={i}>
                      <polyline
                        points={row.map(([x, y]) => x + "," + (100 - y)).join(" ")}
                      />
                      {row.map(([x, y], j) => (
                        <circle key={j} cx={x} cy={100 - y} r={1.2} />
                      ))}
                    </g>
                  ))}
                  {kind === "diagram" &&
                    labels.map(([x, y, value], i) => (
                      <text
                        key={i}
                        x={x}
                        y={100 - y}
                        dominantBaseline="middle"
                        textAnchor={x < 40 ? "start" : x > 60 ? "end" : "middle"}
                      >
                        {value}
                      </text>
                    ))}
                </svg>
              </div>
              <small>
                Line {strokes.length}/8 · {line.length}/24 points
                {kind === "diagram" && " · " + labels.length + "/8 labels"}
              </small>
              <NumericPair pair={xy} set={position} />
              <div className="curiosity-artifact-tools">
                <button
                  type="button"
                  disabled={!located || closed}
                  onClick={() => place([+xy[0], +xy[1]])}
                >
                  {tagging ? "Place label" : "Add point"}
                </button>
                <button
                  type="button"
                  disabled={strokes.length >= 8 || line.length < 2}
                  onClick={() => draw([...strokes, []])}
                >
                  New line
                </button>
                <button
                  type="button"
                  disabled={strokes.length === 1 && !line.length}
                  onClick={() =>
                    draw(
                      line.length
                        ? [...strokes.slice(0, -1), line.slice(0, -1)]
                        : strokes.slice(0, -1),
                    )
                  }
                >
                  Undo point
                </button>
                {kind === "diagram" && (
                  <button
                    type="button"
                    disabled={!labels.length}
                    onClick={() => annotate(labels.slice(0, -1))}
                  >
                    Undo label
                  </button>
                )}
              </div>
              {kind === "diagram" && !labels.length && (
                <p>A diagram needs at least one label.</p>
              )}
            </>
          )}
          {warning ? (
            <p role="status">{warning}</p>
          ) : (
            work && <CuriosityArtifact artifact={work} />
          )}
        </>
      )}
    </div>
  );
}
