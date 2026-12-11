import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useTwinStore } from "@/lib/store";
import { LakebedPlate } from "./LakebedPlate";
import type { FallbackPlanProps } from "./FallbackPlan";
import { analysisSearchFor } from "@/lib/claims";
import { canCreateWebGLContext } from "@/lib/webgl";
import { isChunkLoadError, reloadPage, STALE_BUILD_NOTICE } from "@/lib/staleBuild";

// Only fetch the renderer once this browser can actually use it.
const TwinCanvas = lazy(() => import("./TwinCanvas"));
/**
 * The fallback's compound plan. A chunk that cannot load — the stale-build case
 * this fallback also serves — leaves the plate and the copy, not a second crash.
 */
const FallbackPlan = lazy((): Promise<{ default: ComponentType<FallbackPlanProps> }> =>
  import("./FallbackPlan").catch(() => ({ default: () => null })),
);

/**
 * The twin without WebGL. The lakebed plate gives the site; the compound plan
 * gives the airfield itself — every footprint the scene would have built, by
 * evidence status, under the mode and timeline date this visit carries — and
 * each footprint opens its claim on `/analysis`, so a visitor who cannot fly
 * the model can still walk into it.
 */
function WebGLFallback({ stale = false }: { stale?: boolean }) {
  const setReady = useTwinStore((state) => state.setReady);
  const setSceneUnavailable = useTwinStore((state) => state.setSceneUnavailable);
  const navigate = useNavigate();
  const router = useRouter();
  const openClaim = useCallback(
    (id: string) => void navigate({ to: "/analysis", search: analysisSearchFor(id) }),
    [navigate],
  );
  const claimHref = useCallback(
    (id: string) =>
      router.buildLocation({ to: "/analysis", search: analysisSearchFor(id) }).href,
    [router],
  );
  useEffect(() => {
    setReady();
    // The HUD drives a view that is not there, and would sit behind this panel
    // still taking focus; `TwinView` leaves it out while the flag is set.
    setSceneUnavailable(true);
    return () => setSceneUnavailable(false);
  }, [setReady, setSceneUnavailable]);

  return (
    <div className="airfield-print">
      <LakebedPlate />
      <div className="airfield-print-shade" />
      <div className="airfield-print-caption">Illustrative terrain</div>
      <Suspense fallback={null}>
        <FallbackPlan onSelect={openClaim} hrefFor={claimHref} />
      </Suspense>
      <div className="airfield-print-copy">
        <p className="airfield-print-location">Xinjiang · Desert airfield</p>
        <h2>Lop Nur</h2>
        <div role="alert">
          {stale ? (
            <p>
              The 3D view stopped. {STALE_BUILD_NOTICE}{" "}
              <button type="button" className="underline" onClick={reloadPage}>
                Reload
              </button>
            </p>
          ) : (
            <p>This browser could not start WebGL. The airfield is shown in plan view.</p>
          )}
        </div>
        <nav aria-label="Explore the model without WebGL">
          <Link to="/analysis">Explore the evidence</Link>
          <Link to="/compare">Compare revisions</Link>
          <Link to="/guide">Field guide</Link>
        </nav>
      </div>
    </div>
  );
}

class SceneErrorBoundary extends Component<
  { children: ReactNode },
  { failed: false | "stale" | "error" }
> {
  state: { failed: false | "stale" | "error" } = { failed: false };

  static getDerivedStateFromError(error: unknown) {
    // A lazy chunk (the cinematic camera, the post stack) that a deploy renamed
    // is not a WebGL failure, and the fallback must not say it is.
    return { failed: isChunkLoadError(error) ? "stale" : "error" };
  }

  render() {
    return this.state.failed ? (
      <WebGLFallback stale={this.state.failed === "stale"} />
    ) : (
      this.props.children
    );
  }
}

export function Scene() {
  const [webglSupported] = useState(canCreateWebGLContext);
  // The store outlives route changes. A previous canvas's first frame
  // cannot dismiss the loading screen on a later visit.
  useEffect(() => () => useTwinStore.setState({ ready: false }), []);
  const setReducedMotion = useTwinStore((s) => s.setReducedMotion);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setReducedMotion(preference.matches);
    syncPreference();
    preference.addEventListener("change", syncPreference);
    return () => preference.removeEventListener("change", syncPreference);
  }, [setReducedMotion]);

  if (!webglSupported) return <WebGLFallback />;

  return (
    <SceneErrorBoundary>
      <Suspense fallback={null}>
        <TwinCanvas />
      </Suspense>
    </SceneErrorBoundary>
  );
}
