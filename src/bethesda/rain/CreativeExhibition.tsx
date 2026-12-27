import { useRef, useState } from "react";
import gesture from "../../../docs/media/rain-lab-creative/the-fourth-gesture.webp";
import register from "../../../docs/media/rain-lab-creative/the-memory-register.webp";
import {
  bits,
  cells,
  encode,
  fourth,
  peers,
  poem,
  position,
  reconstruct,
  seed,
  type Axis,
  type Register,
} from "./memoryRegister";
import "./creativeExhibition.css";

const source =
  "https://github.com/topherchris420/lop-nur-twin/blob/2782358c0db06cf04689a8c0839e4d9ffb1743ee/docs/media/rain-lab-creative/";
const original = encode();
const forms = ["open ring", "slashed ring", "triangle", "intersecting rings"];

function locationOf(i: number) {
  const { panel, row, col } = position(i);
  return `Panel ${panel + 1}, row ${row + 1}, column ${col + 1}`;
}

// The four fields meet in an 8 by 8 visual layout. Arrow keys cross the gutters.
function neighbour(i: number, key: string) {
  const { panel, row, col } = position(i);
  const x =
    (panel % 2) * 4 + col + Number(key === "ArrowRight") - Number(key === "ArrowLeft");
  const y =
    Math.floor(panel / 2) * 4 +
    row +
    Number(key === "ArrowDown") -
    Number(key === "ArrowUp");
  if (x < 0 || x > 7 || y < 0 || y > 7) return i;
  return (Math.floor(y / 4) * 2 + Math.floor(x / 4)) * 16 + (y % 4) * 4 + (x % 4);
}

function Poem({ active }: { active?: number }) {
  let index = 0;
  return (
    <blockquote>
      {poem.map((line) => (
        <div key={line}>
          {line.split(" ").map((word, j) => (
            <span key={j}>
              {j > 0 && " "}
              {index++ === active ? <mark>{word}</mark> : word}
            </span>
          ))}
        </div>
      ))}
    </blockquote>
  );
}

function MemoryRegister() {
  const [board, setBoard] = useState<Register>(original);
  const [selected, select] = useState(0);
  const [axis, setAxis] = useState<Axis>("Row");
  const [notice, announce] = useState("");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = board[selected];
  const hidden = current == null;
  const count = board.filter((value) => value === null).length;
  const word = hidden ? null : seed(selected);
  const others = peers(selected, axis);
  const fourthMissing = fourth.every((i) => board[i] === null);

  function pick(i: number) {
    select(i);
    announce("");
  }
  function toggle(panel: boolean) {
    const targets = panel ? fourth : [selected];
    const direction = panel ? "Layer" : axis;
    if (panel) {
      setAxis(direction);
      if (selected < 48) select(48 + (selected % 16));
    }
    if (panel ? fourthMissing : hidden) {
      const next = reconstruct(board, targets, direction);
      if (!next) {
        announce(
          panel
            ? "Panel 4 needs all three earlier panels. Restore their missing marks first."
            : "Another mark is missing on this line. Try another direction or restore a neighbour.",
        );
        return;
      }
      setBoard(next);
      announce(
        panel
          ? "Reconstructed all 16 marks of panel 4 from panels 1, 2 and 3."
          : `Reconstructed ${bits(next[selected]!)} from the other three marks.`,
      );
    } else {
      setBoard(board.map((value, i) => (targets.includes(i) ? null : value)));
      announce(
        panel
          ? "Panel 4 concealed. Each mark has its own line across the layers."
          : "Mark concealed. Combine the three outlined neighbours to recover its bits.",
      );
    }
  }

  return (
    <div className="ex-spread ex-register">
      <div className="ex-label">
        <h3>The Memory Register</h3>
        <Poem active={word?.index} />
      </div>
      <div className="ex-field">
        <div
          className="ex-print"
          role="group"
          aria-label="64 symbols. Select a mark or use the arrow keys to move."
        >
          <img
            src={register}
            alt="Four square fields of gold and iron-blue symbols. Two dots sit beneath each mark."
          />
          {cells.map((i) => {
            const { panel, row, col } = position(i);
            const value = board[i];
            // Original generator coordinates, in percentages of the 2000-unit canvas.
            return (
              <button
                key={i}
                ref={(node) => {
                  buttons.current[i] = node;
                }}
                type="button"
                style={{
                  left: (120 + (panel % 2) * 940 + col * 205) / 20 + "%",
                  top: (120 + Math.floor(panel / 2) * 940 + row * 205) / 20 + "%",
                }}
                tabIndex={i === selected ? 0 : -1}
                aria-pressed={i === selected}
                aria-label={
                  locationOf(i) +
                  (value == null
                    ? ", concealed"
                    : `, ${seed(i) ? "gold seed" : "iron-blue derived"}, ${forms[value]}, A ${value >> 1}, E ${value & 1}`)
                }
                data-peer={others.includes(i)}
                data-hidden={value === null}
                onClick={() => pick(i)}
                onKeyDown={(event) => {
                  if (
                    !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
                      event.key,
                    )
                  )
                    return;
                  event.preventDefault();
                  const next = neighbour(i, event.key);
                  pick(next);
                  buttons.current[next]?.focus();
                }}
              >
                {value === null && "?"}
              </button>
            );
          })}
        </div>
        <p className="ex-caption">
          Select a symbol or use arrow keys. The solid frame marks your selection. Three
          dashed frames trace its line.
        </p>
      </div>
      <div className="ex-label">
        <div className="ex-reading" role="status" aria-atomic="true">
          <strong>
            {locationOf(selected)} · {count} hidden
          </strong>
          <div>
            {hidden
              ? "Concealed symbol"
              : word
                ? `Gold seed · “${word.word}” · A × ${word.a}, E × ${word.e}`
                : "Iron-blue · Derived symbol"}
          </div>
          <div className="ex-sum">
            <span className="ex-sr">{axis} calculation, A then E. </span>
            {others.map((i) => (board[i] == null ? "??" : bits(board[i]))).join(" XOR ")}
            {" = "}
            {hidden ? "??" : bits(current)}
          </div>
          {notice && <p>{notice}</p>}
        </div>
        <div className="ex-actions" role="group" aria-label="Parity direction">
          {(["Row", "Column", "Layer"] as const).map((a) => (
            <button
              key={a}
              aria-pressed={axis === a}
              onClick={() => {
                setAxis(a);
                announce("");
              }}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="ex-actions">
          <button className="ex-primary" onClick={() => toggle(false)}>
            {hidden ? "Reconstruct symbol" : "Conceal symbol"}
          </button>
          <button onClick={() => toggle(true)}>
            {fourthMissing ? "Reconstruct panel 4" : "Conceal panel 4"}
          </button>
          <button
            onClick={() => {
              setBoard(original);
              select(0);
              setAxis("Row");
              announce("Original register restored.");
            }}
          >
            Reset
          </button>
        </div>
        <p>
          Read the dots from left to right, A then E. Hollow means even (0), filled means
          odd (1). For each bit, XOR gives 1 if one or three neighbours have a 1.
        </p>
        <details>
          <summary>How the poem becomes a painting</summary>
          <p>
            Read the panels like a page, starting at the upper left. In each of the first
            three panels, nine gold marks read nine words in order, row by row. The last
            column and bottom row carry parity. A layer line joins the same position in
            all four panels.
          </p>
          <p>
            The 27 gold seeds determine 37 iron-blue symbols. Each of the 48 lines has XOR
            00. Three visible marks recover one missing symbol. Two bits cannot identify a
            word or detect every error.
          </p>
          <p>
            The highlighted word comes from the original poem. Reconstruction uses only
            the visible neighbours.
          </p>
        </details>
      </div>
    </div>
  );
}

export default function CreativeExhibition() {
  const [second, show] = useState(false);
  const switcher = useRef<HTMLButtonElement>(null);
  return (
    <section className="ex-gallery" aria-label="Art that carries a rule">
      <div className="ex-mast">
        <span>R.A.I.N. &nbsp; / &nbsp; External exhibition</span>
        <div className="ex-actions" role="group" aria-label="Choose an artwork">
          <button aria-pressed={!second} onClick={() => show(false)}>
            01 &nbsp; The Fourth Gesture
          </button>
          <button ref={switcher} aria-pressed={second} onClick={() => show(true)}>
            02 &nbsp; The Memory Register
          </button>
        </div>
      </div>
      {second ? (
        <MemoryRegister />
      ) : (
        <div className="ex-spread">
          <img
            src={gesture}
            alt="A gold arc, red gestural profile and folded teal geometry meet on a textured dark canvas. A face emerges in the space between them."
          />
          <div className="ex-label ex-intro">
            <span>Elena &nbsp; / &nbsp; 2026</span>
            <h3>The Fourth Gesture</h3>
            <blockquote>
              Three gestures meet. A fourth presence begins to emerge from their
              relationship.
            </blockquote>
            <p>
              Follow the gold arc to the red profile, then the fold of teal. Where does
              the face begin?
            </p>
            <p>
              This AI-generated painting suggests a relationship. The next work gives it a
              precise rule.
            </p>
            <button
              className="ex-next"
              onClick={() => {
                show(true);
                switcher.current?.focus();
                switcher.current?.scrollIntoView({ block: "center" });
              }}
            >
              <img src={register} alt="" />
              <span>Decode The Memory Register &nbsp; →</span>
            </button>
          </div>
        </div>
      )}
      <div className="ex-credit">
        <p>
          By Elena (Christopher Woodyard’s ChatGPT assistant) with Christopher Woodyard,
          December 27, 2026. Created outside the simulator. Neither work is a live model
          output or scientific evidence.
        </p>
        <details>
          <summary>Origins &amp; source files</summary>
          <p>
            Christopher’s <i>Golden Resonance</i> and <i>Counterpoint in Colour</i>,
            alongside OpenAI’s account of EIM-1 and Singing Lear, inspired the two works.
            The Fourth Gesture uses a visual analogy. Only The Memory Register encodes
            parity.
          </p>
          <p>
            The displayed WebPs come from the project’s creative archive. Copy the address
            below to find the original credits, decoder, generator and verifier.
          </p>
          <code>{source + "README.md"}</code>
          <p>decoder.md · create-memory-register.py · verify-memory-register.py</p>
        </details>
      </div>
    </section>
  );
}
