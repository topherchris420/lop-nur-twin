import { create } from "zustand";
import { TIMELINE_BOUNDS } from "./layout";
import {
  DEFAULT_EVIDENCE_MODE,
  EVIDENCE_MODES,
  isSubjectVisible,
  type EvidenceMode,
} from "./evidenceMode";
import { TEMPORAL_SNAPSHOT_DATES, isIsoDate, snapshotDateForYear } from "./temporal";
import { isPhoneScreen, startsFolded } from "./hudPanels";
import type { MeasurePoint } from "./measure";
import { readEnumParam, readFlag, readIntParam, readIsoDateParam } from "./params";

export type CameraMode = "orbit" | "fps" | "cinematic";

/** 3 = maximum detail; 0 = minimum (see lib/quality.ts). */
export type QualityTier = 0 | 1 | 2 | 3;

export interface FlyToRequest {
  /** camera destination */
  position: [number, number, number];
  /** orbit target / look-at point */
  target: [number, number, number];
  /** how long the glide takes; the rig's own pace when absent */
  seconds?: number;
  /** monotonically increasing so identical destinations still re-trigger */
  seq: number;
}

interface TwinState {
  cameraMode: CameraMode;
  setCameraMode: (mode: CameraMode) => void;

  night: boolean;
  toggleNight: () => void;

  /**
   * Which evidence classifications the scene, the minimap, the index and the
   * dossier are allowed to draw. Every consumer asks
   * `isSubjectVisible(id, evidenceMode)` rather than deciding for itself.
   */
  evidenceMode: EvidenceMode;
  setEvidenceMode: (mode: EvidenceMode) => void;

  /**
   * The evidence-timeline date, or null for "now" — the model's current state.
   * It is the scene's only notion of time: at a past date the scene, minimap,
   * index and ruler draw what was publicly established by then and outline the
   * rest (`sceneVisibility.ts`). Only dates the temporal ledger holds are
   * accepted.
   */
  snapshotDate: string | null;
  setSnapshotDate: (date: string | null) => void;
  /** The second date in a change comparison, or null when not comparing. */
  comparisonDate: string | null;
  setComparisonDate: (date: string | null) => void;

  /** Whether spatial uncertainty envelopes are drawn in the scene and minimap. */
  showUncertainty: boolean;
  toggleUncertainty: () => void;

  /**
   * The evidence lens: whether the scene and the minimap paint every subject
   * by its evidence classification (`evidenceLens.ts`), so the picture itself
   * says what was observed, reported, interpreted or invented.
   */
  showLens: boolean;
  toggleLens: () => void;

  selectedId: string | null;
  select: (id: string | null) => void;

  flyTo: FlyToRequest | null;
  requestFlyTo: (
    position: [number, number, number],
    target: [number, number, number],
    seconds?: number,
  ) => void;

  /** Fold the instruments without changing the evidence or camera. */
  compactHud: boolean;
  toggleCompactHud: () => void;
  showIndex: boolean;
  toggleIndex: () => void;
  showHelp: boolean;
  toggleHelp: () => void;
  showResearch: boolean;
  toggleResearch: () => void;
  /**
   * Whether the first-visit guide (`onboarding.ts`) is on screen. The guide
   * opens itself once per browser; Help's "Replay the introduction" reopens it.
   */
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  /**
   * Whether an undirected first visit is still arriving (`arrival.ts`): the
   * instruments wait, the camera drifts, and the guide's welcome is written
   * over the view. It ends when the visitor chooses, or uses anything.
   */
  arrival: boolean;
  setArrival: (arrival: boolean) => void;

  /** When true, minimap clicks drop measurement vertices instead of flying. */
  measureMode: boolean;
  toggleMeasureMode: () => void;
  /** Ordered vertices of the active measurement path, in local metres. */
  measurePoints: readonly MeasurePoint[];
  addMeasurePoint: (point: MeasurePoint) => void;
  undoMeasurePoint: () => void;
  clearMeasure: () => void;

  /** Zero-based month index into the public NASA POWER climatology. */
  environmentMonth: number;
  setEnvironmentMonth: (month: number) => void;

  qualityTier: QualityTier;
  autoQuality: boolean;
  setQualityTier: (tier: QualityTier) => void;

  reducedMotion: boolean;
  setReducedMotion: (reduced: boolean) => void;

  /** true while the first-person camera has captured the mouse */
  pointerLocked: boolean;
  setPointerLocked: (locked: boolean) => void;

  /** flips true once the scene has rendered its first frame */
  ready: boolean;
  setReady: () => void;

  /** true while the 3D view could not start, or crashed, and its fallback shows */
  sceneUnavailable: boolean;
  setSceneUnavailable: (unavailable: boolean) => void;
}

/**
 * `?quality=0..3` pins the quality tier and disables the adaptive ladder;
 * handy for screenshots and for testing each tier by hand.
 */
function initialReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

function pinnedQualityTier(): QualityTier | null {
  const tier = readIntParam("quality", 0, 3);
  return tier === null ? null : (tier as QualityTier);
}

function initialQuality(): Pick<TwinState, "qualityTier" | "autoQuality"> {
  if (typeof window !== "undefined") {
    const pinnedTier = pinnedQualityTier();
    if (pinnedTier !== null) return { qualityTier: pinnedTier, autoQuality: false };

    const navigatorWithMemory = window.navigator as Navigator & {
      deviceMemory?: number;
    };
    const reducedMotion = initialReducedMotion();
    const constrainedDevice =
      (navigatorWithMemory.deviceMemory !== undefined &&
        navigatorWithMemory.deviceMemory <= 4) ||
      (window.navigator.hardwareConcurrency !== undefined &&
        window.navigator.hardwareConcurrency <= 4);

    return {
      qualityTier: reducedMotion || constrainedDevice ? 1 : 2,
      autoQuality: !reducedMotion,
    };
  }
  return { qualityTier: 2, autoQuality: true };
}

/** `?month=1..12` selects the initial climatology month. June is the default. */
function initialEnvironmentMonth(): number {
  const month = readIntParam("month", 1, 12);
  return month === null ? 5 : month - 1;
}

function normalizeMonth(month: number): number {
  if (!Number.isFinite(month)) return 5;
  return ((Math.round(month) % 12) + 12) % 12;
}

/** `?evidence=observed|reported|interpretation|full-simulation`. */
function initialEvidenceMode(): EvidenceMode {
  return readEnumParam("evidence", EVIDENCE_MODES) ?? DEFAULT_EVIDENCE_MODE;
}

/**
 * `?snapshot=YYYY-MM-DD`. Only a date the ledger can actually be snapshotted at
 * is accepted; anything else falls back to null, meaning "now". A legacy
 * `?year=` is honoured when no snapshot is given.
 */
function initialSnapshotDate(): string | null {
  const snapshot = normalizeSnapshotDate(readIsoDateParam("snapshot"));
  if (snapshot !== null) return snapshot;
  const year = readIntParam("year", TIMELINE_BOUNDS.minYear, TIMELINE_BOUNDS.maxYear);
  return year === null ? null : snapshotDateForYear(year);
}

function normalizeSnapshotDate(date: string | null): string | null {
  if (date === null || !isIsoDate(date)) return null;
  return TEMPORAL_SNAPSHOT_DATES.includes(date) ? date : null;
}

export const useTwinStore = create<TwinState>()((set) => ({
  cameraMode: "orbit",
  setCameraMode: (cameraMode) => set({ cameraMode }),

  night: readFlag("night"),
  toggleNight: () => set((s) => ({ night: !s.night })),

  evidenceMode: initialEvidenceMode(),
  setEvidenceMode: (evidenceMode) =>
    set((state) => ({
      evidenceMode,
      // A selection the new mode withholds must not stay open behind it: a
      // dossier for a building the scene is no longer drawing is the exact
      // confusion the modes exist to prevent.
      selectedId:
        state.selectedId !== null && !isSubjectVisible(state.selectedId, evidenceMode)
          ? null
          : state.selectedId,
    })),

  snapshotDate: initialSnapshotDate(),
  setSnapshotDate: (snapshotDate) =>
    set({ snapshotDate: normalizeSnapshotDate(snapshotDate) }),
  comparisonDate: normalizeSnapshotDate(readIsoDateParam("compare")),
  setComparisonDate: (comparisonDate) =>
    set({ comparisonDate: normalizeSnapshotDate(comparisonDate) }),

  showUncertainty: readFlag("uncertainty"),
  toggleUncertainty: () => set((s) => ({ showUncertainty: !s.showUncertainty })),

  showLens: readFlag("lens"),
  toggleLens: () => set((s) => ({ showLens: !s.showLens })),

  selectedId: null,
  select: (selectedId) => set({ selectedId }),

  flyTo: null,
  requestFlyTo: (position, target, seconds) =>
    set((s) => ({
      // fly-to is an orbit-camera gesture; switch modes if needed
      cameraMode: "orbit",
      flyTo: {
        position,
        target,
        ...(seconds === undefined ? {} : { seconds }),
        seq: (s.flyTo?.seq ?? 0) + 1,
      },
    })),

  compactHud: startsFolded(isPhoneScreen(), {
    snapshotDate: initialSnapshotDate(),
    comparisonDate: normalizeSnapshotDate(readIsoDateParam("compare")),
  }),
  toggleCompactHud: () => set((s) => ({ compactHud: !s.compactHud })),
  showIndex: false,
  toggleIndex: () => set((s) => ({ showIndex: !s.showIndex, showResearch: false })),
  showHelp: false,
  toggleHelp: () => set((s) => ({ showHelp: !s.showHelp })),
  showResearch: false,
  toggleResearch: () => set((s) => ({ showResearch: !s.showResearch, showIndex: false })),
  guideOpen: false,
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  arrival: false,
  setArrival: (arrival) => set({ arrival }),

  measureMode: false,
  toggleMeasureMode: () =>
    set((s) => ({ compactHud: false, measureMode: !s.measureMode })),
  measurePoints: [],
  addMeasurePoint: (point) =>
    set((s) => ({ measurePoints: [...s.measurePoints, point].slice(-64) })),
  undoMeasurePoint: () => set((s) => ({ measurePoints: s.measurePoints.slice(0, -1) })),
  clearMeasure: () =>
    set((s) => (s.measurePoints.length === 0 ? s : { measurePoints: [] })),

  environmentMonth: initialEnvironmentMonth(),
  setEnvironmentMonth: (environmentMonth) =>
    set({ environmentMonth: normalizeMonth(environmentMonth) }),

  ...initialQuality(),
  setQualityTier: (qualityTier) => set({ qualityTier }),

  reducedMotion: initialReducedMotion(),
  setReducedMotion: (reducedMotion) =>
    set(() => ({
      reducedMotion,
      autoQuality: pinnedQualityTier() === null && !reducedMotion,
    })),

  pointerLocked: false,
  setPointerLocked: (pointerLocked) => set({ pointerLocked }),

  ready: false,
  setReady: () => set((s) => (s.ready ? s : { ready: true })),

  sceneUnavailable: false,
  setSceneUnavailable: (sceneUnavailable) => set({ sceneUnavailable }),
}));

/**
 * Dev-only handle for `tools/probe.mjs`, which needs to drive the camera to an
 * exact position to capture a scale-accurate plan view for comparison against
 * reference satellite imagery. Stripped from production builds.
 */
if (import.meta.env.DEV && typeof globalThis !== "undefined") {
  (globalThis as { __twinStore?: typeof useTwinStore }).__twinStore = useTwinStore;
}
