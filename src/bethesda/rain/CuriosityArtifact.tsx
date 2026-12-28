import { useEffect, useRef, useState } from "react";
import type { Artifact } from "../../rain/curiosity/artifact";
import "./curiosityArtifact.css";

type Sound = Extract<Artifact, { kind: "sound" }>;

// A second preview stops the first, including in a different notebook entry.
let stopPreview: (() => void) | undefined;

function TonePreview({ tones }: Pick<Sound, "tones">) {
  const stop = useRef<(() => void) | null>(null);
  const [state, setState] = useState<"idle" | "playing" | "unavailable">("idle");
  useEffect(() => {
    const end = () => stop.current?.();
    const check = () => {
      if (document.hidden) end();
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("pagehide", end);
    return () => {
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("pagehide", end);
      end();
    };
  }, []);

  function toggle() {
    if (stop.current) return stop.current();
    stopPreview?.();
    let audio: AudioContext | undefined;
    const finish = (failed = false) => {
      if (stop.current !== cancel) return;
      stop.current = null;
      stopPreview = undefined;
      window.clearTimeout(timeout);
      if (audio) void audio.close().catch(() => {});
      setState(failed ? "unavailable" : "idle");
    };
    const cancel = () => finish();
    stopPreview = stop.current = cancel;
    // Also bound wall time if the device cannot start or becomes suspended.
    const timeout = window.setTimeout(() => finish(true), 7000);
    try {
      audio = new AudioContext();
      void audio.resume().catch(() => finish(true));
      let start = audio.currentTime + 0.02;
      for (const [index, [hz, ms]] of tones.entries()) {
        const end = start + ms / 1000;
        const source = audio.createOscillator();
        const envelope = audio.createGain();
        source.frequency.value = hz;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(0.035, start + 0.01);
        envelope.gain.setValueAtTime(0.035, end - 0.01);
        envelope.gain.linearRampToValueAtTime(0, end);
        source.connect(envelope).connect(audio.destination);
        if (index === tones.length - 1) source.onended = cancel;
        source.start(start);
        source.stop(end);
        start = end;
      }
      setState("playing");
    } catch {
      finish(true);
    }
  }

  return (
    <>
      <ol aria-label="Sequential sine tones">
        {tones.map(([hz, ms], index) => (
          <li key={index}>
            {hz} Hz · {ms} ms
          </li>
        ))}
      </ol>
      <button type="button" onClick={toggle}>
        {state === "playing" ? "Stop tones" : "Play tones"}
      </button>
      {state === "unavailable" && <p role="status">Audio unavailable.</p>}
    </>
  );
}

export function CuriosityArtifact({ artifact }: { artifact: Artifact }) {
  return (
    <figure className="curiosity-artifact">
      <figcaption>
        {artifact.kind === "text" ? artifact.method : artifact.kind} · Exploratory work
      </figcaption>
      <strong>{artifact.title}</strong>
      {artifact.kind === "text" && <pre>{artifact.text}</pre>}
      {artifact.kind === "sound" && (
        <TonePreview key={JSON.stringify(artifact)} tones={artifact.tones} />
      )}
      {(artifact.kind === "sketch" || artifact.kind === "diagram") && (
        <>
          <svg viewBox="-6 -6 112 112" role="img" aria-label={artifact.title}>
            {artifact.strokes.map((line, i) => (
              <polyline
                key={i}
                points={line.map(([x, y]) => [x, 100 - y].join(",")).join(" ")}
              />
            ))}
            {artifact.kind === "diagram" &&
              artifact.labels.map(([x, y, text], i) => (
                <text
                  key={i}
                  x={x}
                  y={100 - y}
                  textAnchor={x < 33 ? "start" : x > 67 ? "end" : "middle"}
                  dominantBaseline="middle"
                >
                  {text}
                </text>
              ))}
          </svg>
          <details>
            <summary>Inspect coordinates</summary>
            <p>Both axes run from 0 to 100. The origin is at bottom left.</p>
            <pre>{JSON.stringify(artifact)}</pre>
          </details>
        </>
      )}
    </figure>
  );
}
