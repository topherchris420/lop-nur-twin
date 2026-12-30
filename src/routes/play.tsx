import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { MoveLeft } from "lucide-react";
import { GameScene } from "@/game/GameScene";
import { GameHud } from "@/game/hud/GameHud";
import { useGameStore } from "@/game/core/gameStore";
import { useTwinStore, type QualityTier } from "@/lib/store";
import { cn } from "@/lib/utils";
import { canCreateWebGLContext } from "@/lib/webgl";
import { titlePage } from "@/lib/pageMeta";

/**
 * `/play` — Blacksite, the first-person engagement simulator, running on the
 * same measured airfield reconstruction as the twin at `/`.
 *
 * The menu includes its own attribution. Keep the same notice visible on
 * every other screen, even if the WebGL context could not be created.
 */
export const Route = createFileRoute("/play")({
  component: Play,
});

function Play() {
  const screen = useGameStore((s) => s.screen);
  // The crosshair replaces the cursor for a human; a spectator watching a brain
  // keeps it, to reach TAKE CONTROL.
  const brain = useGameStore((s) => s.brain);
  const [webgl] = useState(canCreateWebGLContext);
  const quality = useTwinStore((s) => s.qualityTier);
  const [bakedTier, setBakedTier] = useState<QualityTier | null>(null);
  const onReady = useCallback(() => setBakedTier(quality), [quality]);
  const lobby = webgl && screen === "menu";

  useEffect(() => {
    titlePage("/play");
  }, []);

  return (
    <main
      className={cn(
        "relative h-full w-full overflow-hidden bg-[#05070a] select-none",
        webgl && screen === "playing" && brain === "human"
          ? "cursor-none"
          : "cursor-auto",
      )}
    >
      <h1 className="sr-only">Blacksite</h1>
      {webgl ? (
        <>
          <div className="bs-world h-full">
            <GameScene onReady={onReady} />
          </div>
          <GameHud ready={bakedTier === quality} />
        </>
      ) : (
        <div
          role="alert"
          className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-200"
        >
          <div className="max-w-md space-y-3 leading-relaxed">
            <p>
              This browser could not start WebGL, which Blacksite needs to run a match.
            </p>
            <p>
              Recorded runs do not:{" "}
              <Link to="/evaluation" className="underline">
                the evaluations
              </Link>{" "}
              hold every archived episode and its decisions, and the{" "}
              <Link to="/analysis" className="underline">
                analysis table
              </Link>{" "}
              holds the model the game is built on.
            </p>
            <a
              className="inline-block py-3 text-[#ffac60] underline"
              href="/film/tower-yard/"
            >
              Watch Tower Yard · 15 seconds of Blacksite gameplay
            </a>
          </div>
        </div>
      )}
      {!lobby && (
        <>
          <p role="note" className="bs-notice">
            Illustrative simulation · Not operational data
          </p>
          {(!webgl || screen !== "playing" || brain !== "human") && (
            <Link to="/" className="bs-back">
              <MoveLeft size={15} aria-hidden="true" /> Digital twin
            </Link>
          )}
        </>
      )}
    </main>
  );
}
