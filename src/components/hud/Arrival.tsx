import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { resolveWorld } from "@/components/WorldSwitcher";
import { SleeveFilmLink } from "@/components/SleeveFilmLink";
import { STRUCTURE_TABLE_ID } from "@/lib/pageSections";
import { ARRIVAL_WORLD_IDS, getWorld, type World } from "@/lib/worlds";

/**
 * The guide's welcome, written over the view an undirected first visit opens
 * on (`src/lib/arrival.ts`). The instruments wait until the visitor chooses,
 * so the first thing on screen is the place and not the panel about it.
 *
 * It is a region, not a modal: the scene behind it can be dragged and every
 * shortcut works, and using any of them ends the arrival. What the instruments
 * would have said about the kind of thing this is, it says itself.
 */
export function Arrival({
  id,
  onStart,
  onExplore,
}: {
  id: string;
  onStart: () => void;
  onExplore: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const exploreRef = useRef(onExplore);
  exploreRef.current = onExplore;

  // Escape means "get on with it", with focus here or nowhere yet. Pressed in
  // anything else that is open, it belongs to that.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const from = event.target;
      if (
        from !== document.body &&
        !(from instanceof Node && ref.current?.contains(from))
      )
        return;
      event.stopPropagation();
      exploreRef.current();
    };
    window.addEventListener("keydown", onKeyDown, { capture: true });
    return () => window.removeEventListener("keydown", onKeyDown, { capture: true });
  }, []);

  return (
    <section
      ref={ref}
      className="arrival"
      aria-labelledby={`${id}-title`}
      data-guide={id}
    >
      <div className="arrival-copy">
        <p className="arrival-kicker">Digital twin · Xinjiang</p>
        <h2 id={`${id}-title`}>Lop Nur</h2>
        <p className="arrival-lede">
          A desert airfield, rebuilt in 3D from public sources. Choose any building to see
          what is known, what is inferred and where the record runs out.
        </p>
        <div className="arrival-actions">
          <Button onClick={onStart}>Start the guide</Button>
          <Button variant="outline" onClick={onExplore}>
            Explore on my own
          </Button>
        </div>
        <p className="arrival-basis">
          A reconstruction, not operational data.{" "}
          <Link to="/analysis" hash={STRUCTURE_TABLE_ID}>
            No 3D? Read the evidence as a table
          </Link>
        </p>
      </div>
      <nav className="arrival-worlds" aria-label="Other worlds">
        <p className="arrival-kicker">Or step into another world</p>
        <ul>
          {ARRIVAL_WORLD_IDS.map((worldId) => (
            <li key={worldId}>
              <Door world={getWorld(worldId)} />
            </li>
          ))}
        </ul>
        <SleeveFilmLink className="mt-1" />
      </nav>
    </section>
  );
}

function Door({ world }: { world: World }) {
  const label = (
    <>
      <span className="arrival-door-title">
        {world.title}
        <ArrowRight aria-hidden="true" />
      </span>
      <span className="arrival-door-invitation">{world.invitation}</span>
      <span className="arrival-door-basis">{world.basis}</span>
    </>
  );
  const { entry } = world;
  if (entry.kind === "layer")
    return (
      <button
        type="button"
        className="arrival-door"
        onClick={() => resolveWorld(entry.layer)}
      >
        {label}
      </button>
    );
  if (entry.kind === "route")
    return (
      <Link className="arrival-door" to={entry.to}>
        {label}
      </Link>
    );
  return null;
}
