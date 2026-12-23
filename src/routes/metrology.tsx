import { lazy, Suspense, useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { titlePage } from "@/lib/pageMeta";

const MetrologyView = lazy(() => import("../bethesda/metrology/view/MetrologyView"));

/**
 * `/metrology` — the ECHO Intelligence Metrology Bench's verified archives,
 * read-only. Unlisted: nothing on the site links here and the sitemap leaves it
 * out. The page lives in
 * `src/bethesda/metrology/view/`; the method in
 * docs/ECHO_INTELLIGENCE_METROLOGY.md.
 */
export const Route = createFileRoute("/metrology")({
  component: MetrologyPage,
});

function MetrologyPage() {
  // Named here and not in the bench, which imports nothing of the site's.
  useEffect(() => {
    titlePage("/metrology");
  }, []);
  return (
    <Suspense fallback={null}>
      <MetrologyView />
    </Suspense>
  );
}
