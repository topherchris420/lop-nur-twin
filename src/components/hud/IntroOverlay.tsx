import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useTwinStore } from "@/lib/store";

/**
 * The first rendered frame dismisses the boot screen, but its evidence links
 * work before then. Keep a focused link available until the visitor leaves it.
 */
export function IntroOverlay() {
  const ready = useTwinStore((s) => s.ready);
  const sceneUnavailable = useTwinStore((s) => s.sceneUnavailable);
  const [mounted, setMounted] = useState(true);
  const [hasFocus, setHasFocus] = useState(false);

  useEffect(() => {
    if (!ready || hasFocus) return;
    const timer = window.setTimeout(() => setMounted(false), 900);
    return () => window.clearTimeout(timer);
  }, [ready, hasFocus]);

  if (!mounted || sceneUnavailable) return null;
  const fading = ready && !hasFocus;

  return (
    <div
      className={[
        // Let the main scene's panels remain accessible during load only
        // where they can fit alongside this card. Phones see the boot links.
        "pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto px-4 py-5",
        "[@media(min-width:1024px)_and_(min-height:600px)]:z-auto",
        "bg-background transition-opacity duration-700 ease-out motion-reduce:transition-none",
        fading ? "opacity-0" : "opacity-100",
      ].join(" ")}
    >
      <div
        aria-hidden="true"
        className="relative flex h-24 w-24 shrink-0 items-center justify-center sm:h-40 sm:w-40"
      >
        <span className="absolute inset-0 animate-ping rounded-full border border-primary/25 motion-reduce:animate-none" />
        <span className="absolute inset-3 rounded-full border border-primary/20" />
        <span className="absolute inset-8 rounded-full border border-primary/30" />
        <span className="scan-sweep absolute inset-0 rounded-full motion-reduce:animate-none" />
        <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-[0_0_12px_var(--color-primary)]" />
      </div>

      <div className="mt-6 text-center sm:mt-8">
        <div className="text-foreground/90 font-mono text-sm tracking-[0.4em] uppercase">
          Lop Nur
        </div>
        <div className="text-muted-foreground mt-1 font-mono text-[10px] tracking-[0.3em] uppercase">
          Test Airfield · Xinjiang · Digital Twin
        </div>
      </div>

      <div
        role="status"
        className="text-muted-foreground mt-5 font-mono text-[10px] tracking-[0.2em] uppercase"
      >
        {ready ? "3D twin ready" : "Reconstructing site…"}
      </div>
      <nav
        aria-label="Read without 3D"
        className="pointer-events-auto mt-3 flex flex-wrap justify-center gap-2"
        inert={fading}
        onFocus={() => setHasFocus(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setHasFocus(false);
        }}
      >
        <Link
          to="/guide"
          className="bg-primary text-primary-foreground inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Field guide
        </Link>
        <Link
          to="/analysis"
          className="text-primary border-primary/45 bg-card hover:border-primary focus-visible:ring-ring inline-flex min-h-11 items-center rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          Read the evidence
        </Link>
        <Link
          to="/compare"
          className="text-foreground border-border bg-card hover:border-primary focus-visible:ring-ring inline-flex min-h-11 items-center rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          Compare revisions
        </Link>
      </nav>
    </div>
  );
}
