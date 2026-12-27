import { AnomalyGate } from "@/components/AnomalyGate";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Scene } from "@/components/scene/Scene";
import { Hud } from "@/components/hud/Hud";
import { ModeHint, TopBar } from "@/components/hud/TopBar";
import { Minimap } from "@/components/hud/Minimap";
import { Dossier } from "@/components/hud/Dossier";
import { SiteIndex } from "@/components/hud/SiteIndex";
import { ResearchPanel } from "@/components/hud/ResearchPanel";
import { EvidenceLegend } from "@/components/hud/EvidenceLegend";
import { HelpOverlay } from "@/components/hud/HelpOverlay";
import { CinematicCaption } from "@/components/hud/CinematicCaption";
import { IntroOverlay } from "@/components/hud/IntroOverlay";
import { FirstVisitGuide } from "@/components/hud/FirstVisitGuide";
import { TouchControls } from "@/components/hud/TouchControls";
import { OrbitJoystick } from "@/components/hud/OrbitJoystick";
import { TimelineControl } from "@/components/hud/TimelineControl";
import { usePhoneScreen } from "@/lib/hudPanels";
import { useKeyboardShortcuts } from "@/lib/useKeyboardShortcuts";
import { STRUCTURES, getStructure } from "@/lib/layout";
import { flyToPoint, flyToStructure } from "@/lib/flyTo";
import { parseIdValue, readSiteEyeParam, readSitePointParam } from "@/lib/params";
import { useTwinStore } from "@/lib/store";
import { titlePage } from "@/lib/pageMeta";

interface TwinSearch {
  /** `?structure=<id>` opens that dossier — the deep link `/analysis` hands back. */
  structure?: string;
}

export const Route = createFileRoute("/")({
  component: App,
  // The parameter arrives from a link or from whatever a visitor types. Only a
  // well-formed id that names a structure this model actually contains is
  // allowed through; anything else is dropped, not coerced.
  // The key is always returned, `undefined` when rejected, because the router
  // keeps any raw key a validator leaves out.
  validateSearch: (search: Record<string, unknown>): TwinSearch => {
    const id = parseIdValue(search["structure"]);
    return {
      structure:
        id !== null && STRUCTURES.some((structure) => structure.id === id)
          ? id
          : undefined,
    };
  },
});

function App() {
  return (
    <AnomalyGate>
      <TwinView />
    </AnomalyGate>
  );
}

function TwinView() {
  useKeyboardShortcuts();
  const { structure } = Route.useSearch();
  const select = useTwinStore((state) => state.select);

  useEffect(() => {
    titlePage("/");
  }, []);

  // Handles both a cold load of `/?structure=…` and a client-side hand-off
  // from the analysis table, so one code path covers every way in.
  useEffect(() => {
    if (structure === undefined) return;
    const def = getStructure(structure);
    if (def === undefined) return;
    select(def.id);
    flyToStructure(def);
  }, [structure, select]);

  // `?at=<x>,<z>` is the camera target a shared bookmark link carries, in
  // local metres and clamped to the site. Read once, after `?structure=`, so a
  // link naming both opens the dossier and then frames the saved view — the
  // order an in-app bookmark applies them in. A link made by Share also says
  // where the camera stood (`?eye=<x>,<y>,<z>`), so it opens on the same picture.
  useEffect(() => {
    const at = readSitePointParam("at");
    if (at === null) return;
    const eye = readSiteEyeParam("eye");
    if (eye === null) flyToPoint(at[0], at[1]);
    else useTwinStore.getState().requestFlyTo(eye, [at[0], 0, at[1]]);
  }, []);

  // Without a 3D view its fallback covers the page, pointing to the routes
  // that work without one; the HUD would only be controls hidden behind it.
  const compact = useTwinStore((state) => state.compactHud);
  const sceneUnavailable = useTwinStore((state) => state.sceneUnavailable);
  const guideOpen = useTwinStore((state) => state.guideOpen);
  const arrival = useTwinStore((state) => state.arrival);
  // The guide has a step on the timeline, so a phone's folded panels lend it back.
  const phone = usePhoneScreen();
  const showTimeline = !compact || (phone && guideOpen && !arrival);
  const mainRef = useRef<HTMLElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  // Both the guide and the timeline can grow after a visitor opens a record.
  // Reserve their real height so the phone's dossier never covers the guide.
  useLayoutEffect(() => {
    const main = mainRef.current;
    const dock = dockRef.current;
    if (!guideOpen || sceneUnavailable || main === null || dock === null) return;
    const measure = () =>
      main.style.setProperty("--guide-dock-height", `${dock.offsetHeight}px`);
    measure();
    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(dock);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      main.style.removeProperty("--guide-dock-height");
    };
  }, [guideOpen, sceneUnavailable]);

  return (
    <main
      ref={mainRef}
      className="relative h-full w-full select-none"
      data-arrival={arrival ? "" : undefined}
    >
      {/* The twin's only level-one heading. The scene has no text of its own, and
          a screen reader's list of headings would otherwise open at the timeline. */}
      <h1 className="sr-only">Lop Nur Twin: the evidence-linked 3D reconstruction</h1>
      <Scene />
      {/* Ahead of the HUD and above the canvas: the panels work during the load, and
          the evidence labels are on screen before the scene is. */}
      <IntroOverlay />
      {!sceneUnavailable && (
        <>
          <TouchControls />
          <Hud />
          <TopBar />
          {/* One grid for everything along the bottom edge (see `.hud-dock`). */}
          <div ref={dockRef} className="hud-dock">
            <div className="hud-dock-map">{!compact && <Minimap />}</div>
            <div className="hud-dock-center">
              <FirstVisitGuide />
              <CinematicCaption />
              <ModeHint />
              {showTimeline && <TimelineControl />}
            </div>
            <div className="hud-dock-side">
              <OrbitJoystick />
              <EvidenceLegend />
            </div>
          </div>
          <Dossier />
          <SiteIndex />
          <ResearchPanel />
          <HelpOverlay />
        </>
      )}
    </main>
  );
}
