import { useEffect, useRef, useState } from "react";
import { evolve, hold, scatter, tones, type Tone } from "./palimpsest";
import { platePainter, type Layer } from "./palimpsestPlate";
import { poem, salon } from "./salon001";
import { PalimpsestExperiment } from "./PalimpsestExperiment";
import "./palimpsest.css";

const pages = ["Instrument", "Experiment", "Salon 001"] as const;
export type Room = (typeof pages)[number];
const layers: Layer[] = ["Sand", "Reconstructed", "Imagined"];
const explanations = {
  Sand: "Simulated grains. No physical measurements.",
  Reconstructed: "Blue marks restore the previous simulated positions.",
  Imagined: "Six rotated copies of the last movement form a drawing.",
};
const grains = 24576;
const start = () => scatter(1701, grains);
function opening() {
  const previous = start();
  return {
    previous,
    xy: evolve(previous, 440, hold),
    notes: [440] as Tone[],
    visitor: 1,
  };
}
function Plate({ active }: { active: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<ReturnType<typeof platePainter> | null>(null);
  const [plate, setPlate] = useState(opening);
  const [layer, setLayer] = useState<Layer>("Sand");
  const [sound, setSound] = useState(false);
  const [warning, warn] = useState("");
  const [playing, play] = useState<Tone | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const raf = useRef(0);
  const [handed, pass] = useState(false);
  const [intro, showIntro] = useState(true);
  useEffect(() => {
    if (!canvas.current) return;
    paint.current = platePainter(canvas.current);
    return () => {
      paint.current = null;
    };
  }, []);
  useEffect(() => {
    if (active && !playing) paint.current?.(plate.xy, plate.previous, layer);
  }, [plate, layer, active, playing]);
  useEffect(() => {
    function stop() {
      cancelAnimationFrame(raf.current);
      play(null);
      if (audio.current) void audio.current.close().catch(() => {});
      audio.current = null;
    }
    const visibility = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
    };
  }, [active]);
  function strike(hz: Tone) {
    if (playing || !active) return;
    if (sound) {
      try {
        const ctx = (audio.current ??= new AudioContext());
        void ctx.resume().catch(() => warn("Sound unavailable. The plate still works."));
        const sine = ctx.createOscillator(),
          level = ctx.createGain(),
          now = ctx.currentTime;
        sine.frequency.value = hz;
        level.gain.setValueAtTime(0, now);
        level.gain.linearRampToValueAtTime(0.055, now + 0.035);
        level.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        sine.connect(level).connect(ctx.destination);
        sine.start(now);
        sine.stop(now + 1.12);
      } catch {
        warn("Sound unavailable. The plate still works.");
      }
    }
    pass(false);
    showIntro(false);
    const previous = plate.xy;
    const steps = [previous];
    for (let i = 0; i < hold * 2; i++) steps.push(evolve(steps[i]!, hz, 0.5));
    setPlate({
      ...plate,
      previous,
      xy: steps.at(-1)!,
      notes: [...plate.notes.slice(-7), hz],
    });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still && !sound) return;
    play(hz);
    if (still) paint.current?.(steps.at(-1)!, previous, layer);
    const begin = performance.now(),
      frame = previous.slice();
    const draw = (now: number) => {
      const position = Math.max(0, (now - begin) / 1120) * (steps.length - 1);
      const k = Math.floor(position);
      if (k >= steps.length - 1) {
        play(null);
        return;
      }
      if (!still) {
        const from = steps[k]!,
          to = steps[k + 1]!;
        for (let i = 0; i < frame.length; i++)
          frame[i] = from[i]! + (to[i]! - from[i]!) * (position - k);
        paint.current?.(frame, previous, layer);
      }
      raf.current = requestAnimationFrame(draw);
    };
    raf.current = requestAnimationFrame(draw);
  }
  const last = plate.notes.at(-1);
  return (
    <div className="pa-instrument">
      <div className="pa-stage">
        <span className="pa-corner">Fig. 01</span>
        <canvas
          ref={canvas}
          role="img"
          aria-label={`Circular simulation with 24,576 grains. ${last ? last + " Hz last applied" : "Fresh scatter"}. ${explanations[layer]}`}
        />
        <span className="pa-corner pa-count">24,576 grains</span>
      </div>
      <div className="pa-desk">
        <div className="pa-line">
          <span className="pa-label">
            Visitor {String(plate.visitor).padStart(2, "0")}
          </span>
          <button
            className="pa-audio"
            aria-pressed={sound}
            onClick={() => {
              if (sound && audio.current) {
                void audio.current.close().catch(() => {});
                audio.current = null;
              }
              warn("");
              setSound(!sound);
            }}
          >
            <svg viewBox="0 0 24 20" aria-hidden="true">
              <path d="M2 7h4l5-4v14l-5-4H2z" />
              <path d={sound ? "M15 5q5 5 0 10M18 2q8 8 0 16" : "M15 7l6 6m0-6l-6 6"} />
            </svg>
            Sound {sound ? "on" : "off"}
          </button>
        </div>
        <h4>
          {handed ? "The plate is yours." : "Play a note."}
          <br />
          <em>Discover what remains.</em>
        </h4>
        <p>
          Each tone moves the grains left by the last. Pass the plate to someone beside
          you, or start again.
        </p>
        <div className="pa-keys" role="group" aria-label="Play a frequency">
          {tones.map((hz, j) => (
            <button
              key={hz}
              disabled={!!playing}
              onClick={() => strike(hz)}
              data-ringing={playing === hz}
            >
              <svg viewBox="0 0 86 28" aria-hidden="true">
                <path
                  d={Array.from(
                    { length: 85 },
                    (_, i) =>
                      (i ? "L" : "M") +
                      (i + 1) +
                      " " +
                      (14 +
                        Math.sin((i / 84) * Math.PI * (4 + j * 2)) *
                          Math.sin((i / 84) * Math.PI) *
                          11),
                  ).join(" ")}
                />
              </svg>
              {hz} <span>Hz</span>
            </button>
          ))}
        </div>
        <div className="pa-last" role="status">
          <span className="pa-label">
            {playing
              ? "Playing"
              : intro
                ? "Opening tone"
                : handed
                  ? "Inherited"
                  : "Recent tones"}
          </span>
          <span>
            {playing
              ? playing + " Hz"
              : plate.notes.length
                ? plate.notes.join(" · ")
                : "Fresh scatter"}
          </span>
        </div>
        {warning && <p role="alert">{warning}</p>}
        <div className="pa-actions">
          <button
            className="pa-main"
            disabled={!!playing || handed || !last}
            onClick={() => {
              setPlate({ ...plate, visitor: plate.visitor + 1 });
              pass(true);
              setSound(false);
              showIntro(false);
            }}
          >
            Pass the plate <span aria-hidden="true">→</span>
          </button>
          <button
            disabled={!!playing}
            onClick={() => {
              const xy = start();
              setPlate({ xy, previous: xy, notes: [], visitor: 1 });
              pass(false);
              showIntro(false);
              setLayer("Sand");
            }}
          >
            Reset sand
          </button>
        </div>
        <div className="pa-layers" role="group" aria-label="Viewing layer">
          {layers.map((l) => (
            <button
              key={l}
              disabled={!!playing}
              aria-pressed={l === layer}
              onClick={() => setLayer(l)}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="pa-caption">{explanations[layer]}</p>
      </div>
    </div>
  );
}
function Salon() {
  const [i, select] = useState(0);
  const entry = salon[i]!;
  return (
    <div className="pa-salon">
      <div>
        <span className="pa-label">Archive / 27 December 2026</span>
        <h4>The Memory of Sound</h4>
        <p>
          Christopher Woodyard supervised a ChatGPT discussion in one shared context.
          These four perspectives are roles. The archive pairs original passages with
          editorial summaries.
        </p>
        <div className="pa-index" role="group" aria-label="Salon turns">
          {salon.map(({ name }, n) => (
            <button key={n} aria-pressed={n === i} onClick={() => select(n)}>
              <span>0{n + 1}</span> {name}
            </button>
          ))}
        </div>
        <p className="pa-caption">
          Eight turns · No physical trials or verified discoveries. Independent reviews
          pending. Separate from the frozen v2 study and the scripted oscillator
          companion.
        </p>
      </div>
      <article aria-live="polite">
        <span className="pa-label">
          Turn 0{i + 1} / {entry.name}
        </span>
        <h4>{entry.title}</h4>
        <blockquote>{entry.quote}</blockquote>
        <p>{entry.record}</p>
        {i === 3 && <div className="pa-poem">{poem}</div>}
        <p className="pa-note">{entry.exchange}</p>
        <div className="pa-actions">
          <button disabled={!i} onClick={() => select(i - 1)}>
            Previous
          </button>
          <button className="pa-main" onClick={() => select((i + 1) % salon.length)}>
            {i === 7 ? "Return to opening" : "Next turn"} →
          </button>
        </div>
      </article>
    </div>
  );
}
export default function Palimpsest({
  active = true,
  room,
  change,
}: {
  active?: boolean;
  room: Room;
  change: (room: Room) => void;
}) {
  return (
    <section className="pa" aria-label="The Palimpsest">
      <div className="pa-mast">
        <div>
          <span className="pa-label">R.A.I.N. &nbsp; / &nbsp; Sound &amp; matter</span>
          <h3>
            The <em>Palimpsest</em>
          </h3>
        </div>
        <div className="pa-menu" role="group" aria-label="Exhibit views">
          {pages.map((p) => (
            <button key={p} aria-pressed={room === p} onClick={() => change(p)}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <div hidden={room !== "Instrument"}>
        <Plate active={active && room === "Instrument"} />
      </div>
      <div hidden={room !== "Experiment"}>
        <PalimpsestExperiment />
      </div>
      <div hidden={room !== "Salon 001"}>
        <Salon />
      </div>
      <div className="pa-credit">
        <span>Vers3Dynamics &nbsp; / &nbsp; Research Commons</span>
        <span>Simulation only · Clears on studio close</span>
      </div>
    </section>
  );
}
