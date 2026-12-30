import { useEffect, useRef, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { BackToPresent } from "@/components/hud/BackToPresent";
import { useTwinStore } from "@/lib/store";
import { localToProjected } from "@/lib/geospatial";
import { telemetry } from "@/lib/telemetry";
import { SITE_PROFILE } from "@/lib/siteData";

const CARDINALS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;

const MODE_LABELS = {
  orbit: "1 · FREE-FLY ORBIT",
  fps: "2 · FIRST PERSON",
  cinematic: "3 · CINEMATIC PASS",
} as const;

const TIER_LABELS = ["MIN", "LOW", "MED", "FULL"] as const;

/**
 * The switch stays mounted for keyboard focus. Folding the readout removes
 * its frame callback as well as the map and timeline. The evidence legend
 * and the active date remain available even on a narrow phone.
 */
export function Hud() {
  const compact = useTwinStore((s) => s.compactHud);
  const toggle = useTwinStore((s) => s.toggleCompactHud);
  const date = useTwinStore((s) => s.snapshotDate);
  const Arrow = compact ? ChevronDown : ChevronUp;
  return (
    <div
      className={`telemetry-panel hud-panel pointer-events-none absolute top-4 left-4 font-mono text-xs max-sm:top-16 max-sm:left-3 ${compact ? "p-1" : "w-52 p-3 max-sm:w-44 max-sm:p-2"}`}
    >
      <button
        id="hud-panels-toggle"
        type="button"
        className="pointer-events-auto flex min-h-7 w-full items-center justify-between gap-2 rounded px-1 text-[10px] tracking-[.1em] uppercase hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary"
        onClick={toggle}
        aria-expanded={!compact}
        aria-keyshortcuts="V"
        title="Toggle telemetry, map, timeline and world navigation (V)"
      >
        {compact ? "Show panels" : "Hide panels"} <Arrow size={14} aria-hidden="true" />
      </button>
      {compact ? (
        <>
          <p className="mt-1 px-1 text-[10px]">
            {date ? "As of " + date : "Current model"}
          </p>
          <BackToPresent
            returnFocusTo="hud-panels-toggle"
            className="mt-1 min-h-7 w-full pointer-coarse:min-h-11"
          />
        </>
      ) : (
        <Readout />
      )}
    </div>
  );
}

function Readout() {
  const mode = useTwinStore((s) => s.cameraMode);
  const tier = useTwinStore((s) => s.qualityTier);

  const eastRef = useRef<HTMLSpanElement>(null);
  const northRef = useRef<HTMLSpanElement>(null);
  const altRef = useRef<HTMLSpanElement>(null);
  const hdgRef = useRef<HTMLSpanElement>(null);
  const fpsRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const write = (node: HTMLSpanElement | null, value: string) => {
      if (node && node.textContent !== value) node.textContent = value;
    };
    // The numbers are a readout, not a render target. Sample at most ten
    // times per second and leave stationary text nodes alone.
    let raf = 0;
    let previous = -Infinity;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - previous < 100) return;
      previous = now;
      // The panel is on screen during the load, when no frame has placed a camera to
      // report or been drawn to count. Printing the defaults would state a position.
      if (!useTwinStore.getState().ready) {
        for (const ref of [eastRef, northRef, altRef, hdgRef, fpsRef]) {
          write(ref.current, "—");
        }
        return;
      }
      const projected = localToProjected({ x: telemetry.x, z: telemetry.z });
      write(eastRef.current, projected.easting.toFixed(0).padStart(6, "0"));
      write(northRef.current, projected.northing.toFixed(0).padStart(6, "0"));
      write(
        altRef.current,
        `${(SITE_PROFILE.terrainDatum.elevationM + telemetry.y).toFixed(0)} m`,
      );
      const h = telemetry.heading;
      const cardinal = CARDINALS[Math.round(h / 45) % 8] ?? "N";
      write(hdgRef.current, `${h.toFixed(0).padStart(3, "0")}° ${cardinal}`);
      write(fpsRef.current, telemetry.fps.toFixed(0));
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <>
      <Row label="EASTING" value={<span ref={eastRef}>—</span>} />
      <Row label="NORTHING" value={<span ref={northRef}>—</span>} />
      <Row label="ALT AMSL" value={<span ref={altRef}>—</span>} />
      <Row label="HEADING" value={<span ref={hdgRef}>—</span>} />
      <Row label="FPS" value={<span ref={fpsRef}>—</span>} />
      <div className="telemetry-footer border-border text-muted-foreground mt-2 flex justify-between border-t pt-2 text-[10px]">
        <span>{MODE_LABELS[mode]}</span>
        <span>Q:{TIER_LABELS[tier]}</span>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="telemetry-row flex justify-between leading-5">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground tabular-nums">{value}</span>
    </div>
  );
}
