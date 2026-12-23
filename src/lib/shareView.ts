import { shareableSearchParams, type BookmarkView } from "./bookmarks";
import { DEFAULT_EVIDENCE_MODE } from "./evidenceMode";
import { useTwinStore } from "./store";
import { telemetry } from "./telemetry";

/**
 * Sharing what is on screen: the view as it stands, the link that reopens it,
 * and the handover to the visitor's own share sheet or clipboard.
 *
 * A link is built from the same parameters a saved bookmark uses
 * (`shareableSearchParams`), so there is one definition of what a view is and
 * the exclusions documented there (notes, tags, measurements) hold here too.
 * Nothing is sent anywhere by this project: the link goes where the visitor
 * puts it.
 */

/** The month and mode a plain visit opens with; a link need not repeat them. */
const DEFAULT_MONTH_PARAM = "6";

/** The current analytical position. Read on a click, never subscribed to. */
export function captureTwinView(): BookmarkView {
  const state = useTwinStore.getState();
  // The camera is read from the telemetry the rigs write each frame, and
  // only once a frame has been drawn: before that it holds placeholders.
  const camera: Pick<BookmarkView, "cameraPosition" | "cameraTarget"> = state.ready
    ? {
        cameraPosition: [telemetry.x, telemetry.y, telemetry.z],
        cameraTarget: [telemetry.targetX, 0, telemetry.targetZ],
      }
    : {};
  return {
    ...camera,
    cameraMode: state.cameraMode,
    snapshotDate: state.snapshotDate,
    comparisonDate: state.comparisonDate,
    evidenceMode: state.evidenceMode,
    selectedId: state.selectedId,
    measurePoints: state.measurePoints,
    showUncertainty: state.showUncertainty,
    showLens: state.showLens,
    environmentMonth: state.environmentMonth,
    night: state.night,
    qualityTier: state.qualityTier,
  };
}

/**
 * A link's parameters, shorter than a bookmark's and kinder to whoever opens it:
 *
 * - the quality tier is left out, because it describes the sender's machine and
 *   would switch off the recipient's adaptive ladder;
 * - what a plain visit opens with anyway is left out;
 * - the camera's own position goes in, so the link opens on the picture that was
 *   shared and not on a stock view of the same spot. Only the orbit camera has
 *   one worth keeping: the walking and cinematic cameras stand on their target.
 */
export function shareSearchParams(view: BookmarkView): Record<string, string> {
  const params = shareableSearchParams({ view: { ...view, qualityTier: null } });
  if (params["evidence"] === DEFAULT_EVIDENCE_MODE) delete params["evidence"];
  if (params["month"] === DEFAULT_MONTH_PARAM) delete params["month"];
  if (
    view.cameraMode === "orbit" &&
    view.cameraPosition !== undefined &&
    view.cameraTarget !== undefined
  )
    params["eye"] = view.cameraPosition.map((value) => value.toFixed(0)).join(",");
  return params;
}

export function shareUrl(view: BookmarkView, origin: string): string {
  // Commas are legal in a query and every reader here splits on them; leaving
  // them unescaped keeps the link one a person can read.
  const query = new URLSearchParams(shareSearchParams(view))
    .toString()
    .replaceAll("%2C", ",");
  return `${origin.replace(/\/+$/, "")}/${query === "" ? "" : `?${query}`}`;
}

export type ShareOutcome = "shared" | "copied" | "dismissed" | "failed";

/** The parts of `navigator` sharing needs, so a test can stand in for them. */
export interface ShareTarget {
  share?: (data: { title: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
}

/**
 * Hands a link over. A touch device gets its own share sheet; anything else, or
 * a sheet that is refused, gets the link on the clipboard. Closing the sheet is
 * a decision and not a failure, so nothing is copied behind it.
 */
export async function shareLink(
  { title, url }: { title: string; url: string },
  { preferSheet, target }: { preferSheet: boolean; target: ShareTarget },
): Promise<ShareOutcome> {
  if (preferSheet && target.share !== undefined) {
    try {
      await target.share({ title, url });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "dismissed";
    }
  }
  try {
    if (target.clipboard === undefined) return "failed";
    await target.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
