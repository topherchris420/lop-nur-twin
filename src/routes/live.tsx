import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";

const LiveFly = lazy(() => import("../bethesda/live/LiveFly"));

/**
 * `/live` — the one Bethesda fly that lives continuously on a server, as its
 * read-only observer serves it. The twin's Worlds menu labels this ECHO;
 * reaching the page grants no write access to the original fly.
 * The page and its feed live in `src/bethesda/live/`.
 */
export const Route = createFileRoute("/live")({
  component: () => (
    <Suspense fallback={null}>
      <LiveFly />
    </Suspense>
  ),
});
