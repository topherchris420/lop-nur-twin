import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Crosshair, Download, ExternalLink, GitCompare, Globe2 } from "lucide-react";
import {
  STRUCTURES,
  STRUCTURE_TYPE_LABELS,
  SITE_SIZE,
  isAircraft,
  type StructureDef,
} from "@/lib/layout";
import { gridEastingNorthing } from "@/lib/measure";
import { numberAnalystNotes } from "@/lib/analystNotes";
import { PUBLIC_SOURCES, SITE_PROFILE } from "@/lib/siteData";
import {
  CONFIDENCE_SCALE_NOTE,
  EVIDENCE_CLASSIFICATIONS,
  EVIDENCE_CLASSIFICATION_META,
  GEOGRAPHIC_CRS,
  KNOWN_LIMITATIONS,
  PRIMARY_CRS,
  evidenceClassificationCounts,
  getEvidenceForSubject,
  getUncertaintyForSubject,
  strongestClassification,
  type EvidenceClassification,
} from "@/lib/evidence";
import { describeLens, lensTally } from "@/lib/evidenceLens";
import { MODEL_MANIFEST_PATH, shortHash, useModelManifest } from "@/lib/modelManifest";
import { EXTERNAL_LINK_PROPS, safeExternalHref } from "@/lib/safeUrl";
import {
  ConfidenceValue,
  EvidenceBadge,
  EvidenceLegendList,
} from "@/components/evidence/EvidenceUi";
import { EvidenceModeControl } from "@/components/evidence/EvidenceModeControl";
import { UncertaintyPanel } from "@/components/evidence/UncertaintyPanel";
import { BookmarkPanel } from "@/components/evidence/BookmarkPanel";
import { isSubjectVisible } from "@/lib/evidenceMode";
import {
  TEMPORAL_LEDGER,
  TEMPORAL_SCOPE_META,
  TEMPORAL_SNAPSHOT_DATES,
  compareSnapshots,
  deriveSnapshot,
  temporalEventsForSubject,
  snapshotEstablishedCount,
  snapshotPubliclyEstablishedCount,
  temporalCoverageGaps,
} from "@/lib/temporal";
import { formatUncertainty } from "@/lib/uncertainty";
import { useTwinStore } from "@/lib/store";
import { useArriveAt } from "@/lib/useArriveAt";
import { eventModelEntry, modelEntryCells } from "@/lib/modelHistory";
import { SpatialQueryPanel } from "@/components/evidence/SpatialQueryPanel";
import { ClaimInspector } from "@/components/evidence/ClaimInspector";
import { STRUCTURE_TABLE_ID } from "@/lib/pageSections";
import { inspectClaim, isClaimSubject } from "@/lib/claims";
import { ClaimList } from "@/components/evidence/ClaimList";
import { MeasureBetween } from "@/components/evidence/MeasureBetween";
import { SitePlanPanel } from "@/components/evidence/SitePlanPanel";
import { cn } from "@/lib/utils";
import { PageSections, type PageSection } from "@/components/ui/PageSections";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import {
  parseBooleanValue,
  parseBoundedFloatValue,
  parseCommaEnumValue,
  parseIdValue,
  parseIsoDateValue,
} from "@/lib/params";
import {
  SOURCE_SUPPORT_VALUES,
  SPATIAL_SUBJECT_KINDS,
  SUBJECT_PRESENCE_VALUES,
  type SourceSupport,
} from "@/lib/spatialQuery";
import { getSpatialSubject } from "@/lib/spatialCatalog";
import { getPlanSubject } from "@/lib/sitePlan";
import { titlePage } from "@/lib/pageMeta";

/**
 * `/analysis` — the model without the 3D scene.
 *
 * The digital twin is a WebGL canvas driven by a mouse, which excludes anyone
 * using a screen reader, anyone on a machine without a usable GPU, and anyone
 * who simply wants to read the data rather than fly around it. This route is
 * the same evidence ledger as a document: semantic headings, one real table,
 * text-first evidence status, and a link back into the 3D dossier for every
 * row.
 *
 * It deliberately renders no canvas, no animation and no timers, so it works
 * under `prefers-reduced-motion`, in a text browser, and in print.
 *
 * Every analytical capability the 3D route has must appear here in a semantic
 * form, or it is a capability that is unavailable to part of the audience. That
 * is why the evidence-mode picker, the uncertainty envelopes, the temporal
 * snapshot and comparison, and the bookmark manager are all on this page rather
 * than only in the HUD — this is the route that works when WebGL does not.
 */

interface AnalysisSearch {
  /** Row to highlight, handed over from a dossier in the 3D twin. */
  structure?: string;
  /** A claim about something other than a structure, whose inspector is open. */
  claim?: string;
  kinds?: string;
  classes?: string;
  support?: SourceSupport;
  uncertainty?: number;
  includeUnknown?: true;
  spatialDate?: string;
  presence?: string;
  anchor?: string;
  distance?: number;
}

const ANALYSIS_SEARCH_KEYS = [
  "structure",
  "claim",
  "kinds",
  "classes",
  "support",
  "uncertainty",
  "includeUnknown",
  "spatialDate",
  "presence",
  "anchor",
  "distance",
] as const satisfies readonly (keyof AnalysisSearch)[];

export const Route = createFileRoute("/analysis")({
  component: AnalysisView,
  // Search parameters arrive from links and from whatever a visitor types.
  // Anything that is not a plausible model id is dropped rather than trusted.
  validateSearch: (search: Record<string, unknown>): AnalysisSearch => {
    const validated: AnalysisSearch = {};
    const structure = parseIdValue(search["structure"]);
    if (
      structure !== null &&
      STRUCTURES.some((candidate) => candidate.id === structure)
    ) {
      validated.structure = structure;
    }
    const claim = parseIdValue(search["claim"]);
    if (
      claim !== null &&
      isClaimSubject(claim) &&
      !STRUCTURES.some((candidate) => candidate.id === claim)
    ) {
      validated.claim = claim;
    }

    const kinds = parseCommaEnumValue(search["kinds"], SPATIAL_SUBJECT_KINDS);
    if (kinds !== null && kinds.length !== SPATIAL_SUBJECT_KINDS.length) {
      validated.kinds = kinds.join(",");
    }
    const classes = parseCommaEnumValue(search["classes"], EVIDENCE_CLASSIFICATIONS);
    if (classes !== null && classes.length !== EVIDENCE_CLASSIFICATIONS.length) {
      validated.classes = classes.join(",");
    }
    const support = parseCommaEnumValue(search["support"], SOURCE_SUPPORT_VALUES);
    if (support?.length === 1 && support[0] !== "any") {
      validated.support = support[0];
    }
    const uncertainty = parseBoundedFloatValue(search["uncertainty"], 0, SITE_SIZE);
    if (uncertainty !== null) validated.uncertainty = uncertainty;
    if (parseBooleanValue(search["includeUnknown"]) === true) {
      validated.includeUnknown = true;
    }

    const spatialDate = parseIsoDateValue(search["spatialDate"]);
    if (spatialDate !== null && TEMPORAL_SNAPSHOT_DATES.includes(spatialDate)) {
      validated.spatialDate = spatialDate;
      const presence = parseCommaEnumValue(search["presence"], SUBJECT_PRESENCE_VALUES);
      if (presence !== null && presence.length !== SUBJECT_PRESENCE_VALUES.length) {
        validated.presence = presence.join(",");
      }
    }

    const anchor = parseIdValue(search["anchor"]);
    const distance = parseBoundedFloatValue(search["distance"], 0, SITE_SIZE);
    if (anchor !== null && getSpatialSubject(anchor) !== undefined && distance !== null) {
      validated.anchor = anchor;
      validated.distance = distance;
    }
    // Every key is returned, `undefined` when rejected: the router keeps any
    // raw key a validator leaves out, so an omitted key would reach the page
    // unvalidated (a `?claim=1e309` arrives as the number Infinity).
    return Object.fromEntries(ANALYSIS_SEARCH_KEYS.map((key) => [key, validated[key]]));
  },
});

const ALL_CLASSIFICATIONS: readonly EvidenceClassification[] = EVIDENCE_CLASSIFICATIONS;

/** The page's sections in the order they appear, for the strip that goes to them. */
const SECTIONS: readonly PageSection[] = [
  { id: "mode-heading", label: "Evidence mode" },
  { id: "plan-heading", label: "Site plan" },
  { id: "legend-heading", label: "Legend" },
  { id: "spatial-query-heading", label: "Spatial query" },
  { id: STRUCTURE_TABLE_ID, label: "Structures", count: STRUCTURES.length },
  { id: "claims-heading", label: "Other claims" },
  { id: "measure-heading", label: "Measure" },
  { id: "temporal-heading", label: "Timeline", count: TEMPORAL_LEDGER.length },
  { id: "limitations-heading", label: "Limitations", count: KNOWN_LIMITATIONS.length },
  { id: "sources-heading", label: "Sources", count: PUBLIC_SOURCES.length },
  { id: "bookmarks-heading", label: "Bookmarks" },
];

/** Numbered in the table's own order, so the first row that needs a note gets note 1. */
const ANALYST_NOTES = numberAnalystNotes(
  [...STRUCTURES]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((structure) => structure.id),
);

function structureClassification(structure: StructureDef): EvidenceClassification {
  return (
    strongestClassification(getEvidenceForSubject(structure.id)) ??
    structure.evidence.status
  );
}

/** Highest confidence the ledger records for a structure. */
function structureConfidence(structure: StructureDef): number {
  const records = getEvidenceForSubject(structure.id);
  return records.reduce((best, record) => Math.max(best, record.confidence), 0);
}

function AnalysisView() {
  const routeSearch = Route.useSearch();
  const { structure: highlighted, claim: openClaim } = routeSearch;
  const navigate = useNavigate({ from: "/analysis" });
  const [query, setQuery] = useState("");
  const [enabled, setEnabled] =
    useState<readonly EvidenceClassification[]>(ALL_CLASSIFICATIONS);
  const manifest = useModelManifest(true);

  const linkedSubject = highlighted ?? openClaim;
  const linkedFootprint =
    linkedSubject !== undefined && getPlanSubject(linkedSubject) !== undefined
      ? linkedSubject
      : undefined;
  // Keep the pinned card local to this route: changing it should not navigate
  // or scroll to the table. Null records an explicit Clear, so saving cannot
  // bring back the URL or an earlier 3D selection.
  const [planSelection, setPlanSelection] = useState<string | null | undefined>(
    linkedFootprint,
  );
  useEffect(() => {
    // Opening a non-footprint claim leaves the pinned card alone.
    if (linkedFootprint !== undefined) setPlanSelection(linkedFootprint);
  }, [linkedFootprint]);

  // The same store the 3D route uses, so a mode chosen here and a mode chosen
  // there are one setting rather than two that drift.
  const evidenceMode = useTwinStore((state) => state.evidenceMode);
  const setEvidenceMode = useTwinStore((state) => state.setEvidenceMode);
  const snapshotDate = useTwinStore((state) => state.snapshotDate);
  const setSnapshotDate = useTwinStore((state) => state.setSnapshotDate);
  const comparisonDate = useTwinStore((state) => state.comparisonDate);
  const setComparisonDate = useTwinStore((state) => state.setComparisonDate);

  useEffect(() => {
    titlePage("/analysis");
  }, []);

  useArriveAt(highlighted === undefined ? undefined : `row-${highlighted}`);

  const rows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    const active = new Set(enabled);
    return STRUCTURES.filter((structure) => {
      // Evidence mode first: the table lists what the mode admits, exactly as
      // the scene draws what the mode admits.
      if (!isSubjectVisible(structure.id, evidenceMode)) return false;
      if (!active.has(structureClassification(structure))) return false;
      if (needle.length === 0) return true;
      const haystack = [
        structure.name,
        structure.id,
        structure.description,
        STRUCTURE_TYPE_LABELS[structure.type],
        ...getEvidenceForSubject(structure.id).map(
          (record) =>
            `${record.claim} ${record.analystNotes ?? ""} ${record.sourceTitle}`,
        ),
      ]
        .join(" ")
        .toLocaleLowerCase();
      return haystack.includes(needle);
    }).sort((left, right) => left.name.localeCompare(right.name));
  }, [query, enabled, evidenceMode]);

  const counts = useMemo(evidenceClassificationCounts, []);
  const legendTally = useMemo(
    () => lensTally(snapshotDate, evidenceMode),
    [snapshotDate, evidenceMode],
  );

  const snapshot = useMemo(
    () => (snapshotDate === null ? null : deriveSnapshot(snapshotDate)),
    [snapshotDate],
  );
  const comparison = useMemo(
    () =>
      snapshotDate === null || comparisonDate === null
        ? null
        : compareSnapshots(snapshotDate, comparisonDate),
    [snapshotDate, comparisonDate],
  );
  const coverageGaps = useMemo(temporalCoverageGaps, []);

  const captureView = useCallback(() => {
    const state = useTwinStore.getState();
    return {
      cameraMode: state.cameraMode,
      snapshotDate: state.snapshotDate,
      comparisonDate: state.comparisonDate,
      evidenceMode: state.evidenceMode,
      selectedId: planSelection === undefined ? state.selectedId : planSelection,
      measurePoints: state.measurePoints,
      showUncertainty: state.showUncertainty,
      showLens: state.showLens,
      environmentMonth: state.environmentMonth,
      night: state.night,
      qualityTier: state.qualityTier,
    };
  }, [planSelection]);

  const currentModel = manifest.status === "ready" ? manifest.manifest : null;
  const spatialIdentity =
    manifest.status === "ready"
      ? {
          modelVersion: manifest.manifest.modelVersion,
          geometryHash: manifest.manifest.geometryHash,
          evidenceLedgerHash: manifest.manifest.evidenceLedgerHash,
        }
      : undefined;

  const updateSpatialSearch = useCallback(
    (next: Omit<AnalysisSearch, "structure" | "claim">) => {
      void navigate({
        replace: true,
        resetScroll: false,
        search: {
          ...(highlighted === undefined ? {} : { structure: highlighted }),
          ...(openClaim === undefined ? {} : { claim: openClaim }),
          ...next,
        },
      });
    },
    [highlighted, openClaim, navigate],
  );

  const toggleClassification = (classification: EvidenceClassification) => {
    setEnabled((current) =>
      current.includes(classification)
        ? current.filter((item) => item !== classification)
        : [...current, classification],
    );
  };

  return (
    <main data-document className="bg-background text-foreground">
      <a
        href="#spatial-query-results"
        className="bg-primary text-primary-foreground focus:ring-ring sr-only rounded px-4 py-2 text-sm font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:ring-2"
      >
        Skip to spatial query results
      </a>

      <div className="mx-auto max-w-[110rem] px-4 py-8 sm:px-8">
        <header>
          <p className="text-muted-foreground font-mono text-[11px] tracking-[0.3em] uppercase">
            Unclassified · public sources only
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Lop Nur Twin — structure analysis
          </h1>
          <p className="text-muted-foreground mt-3 max-w-4xl text-sm leading-relaxed">
            This page describes a{" "}
            <strong className="text-foreground">
              public-source analytical reconstruction
            </strong>
            : a modeled airfield built from cited open Earth-observation products and
            published reporting. It is not operational data, not an official facility
            record, and not a verified statement of any building&rsquo;s interior use.
            Every row carries the evidence classification, confidence and source that
            supports it, and values the project does not know are marked unknown rather
            than estimated.
          </p>
          <nav aria-label="Views of this model" className="mt-5 flex flex-wrap gap-2">
            <Link
              to="/"
              className="border-border bg-secondary text-secondary-foreground hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Globe2 className="size-4" aria-hidden="true" />
              Open the 3D analytical twin
            </Link>
            <Link
              to="/play"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Crosshair className="size-4" aria-hidden="true" />
              Open Blacksite — illustrative simulation, not operational data
            </Link>
            <Link
              to="/compare"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <GitCompare className="size-4" aria-hidden="true" />
              Compare model revisions
            </Link>
            <a
              href={MODEL_MANIFEST_PATH}
              download
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Download className="size-4" aria-hidden="true" />
              Model manifest (JSON)
            </a>
            <Link
              to="/guide"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              Field guide
            </Link>
          </nav>
        </header>

        <PageSections sections={SECTIONS} />

        <section aria-labelledby="mode-heading" className="mt-8">
          <h2 id="mode-heading" className="text-lg font-semibold">
            Evidence mode
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            The same filter the 3D twin draws with, and the same store behind it &mdash; a
            mode chosen here is the mode the scene uses. It decides how much of the
            reconstruction is admitted: only what a cited scene shows, plus what a
            publication reports, plus what this project inferred, plus what it added so
            the site reads as a place.
          </p>
          <EvidenceModeControl
            mode={evidenceMode}
            onChange={setEvidenceMode}
            idPrefix="analysis-evidence-mode"
            className="mt-3"
          />
        </section>

        <section aria-labelledby="plan-heading" className="mt-10">
          <h2 id="plan-heading" className="text-lg font-semibold">
            Site plan
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            The compound drawn to scale and painted by evidence status, under the mode
            above and at the evidence-timeline date. Choose a footprint to see what the
            model claims about it; every footprint is also a link to its claim.
          </p>
          <SitePlanPanel
            selectedId={planSelection ?? undefined}
            onSelectionChange={(id) => setPlanSelection(id ?? null)}
            snapshotDate={snapshotDate}
            onSnapshotDateChange={setSnapshotDate}
            evidenceMode={evidenceMode}
          />
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section aria-labelledby="legend-heading">
            <h2 id="legend-heading" className="text-lg font-semibold">
              Evidence status legend
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Status is shown with a symbol and a word as well as a colour, so it survives
              greyscale printing and colour-blind review. The counts beside each status
              are what the 3D twin&rsquo;s evidence lens paints that way under the mode
              above{snapshotDate === null ? "" : ` on ${snapshotDate}`} &mdash; the same
              tally, whether or not anyone can see the paint.
            </p>
            <div className="border-border mt-3 rounded-lg border p-4">
              <EvidenceLegendList tally={legendTally} />
            </div>
            <p
              role="status"
              className="text-muted-foreground mt-2 text-xs leading-relaxed"
            >
              {describeLens(legendTally, snapshotDate)}
            </p>
            <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
              {CONFIDENCE_SCALE_NOTE}
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {ALL_CLASSIFICATIONS.map((classification) => (
                <div key={classification} className="border-border rounded border p-2">
                  <dt className="text-muted-foreground">
                    {EVIDENCE_CLASSIFICATION_META[classification].label} records
                  </dt>
                  <dd className="font-mono text-base tabular-nums">
                    {counts[classification]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby="manifest-heading">
            <h2 id="manifest-heading" className="text-lg font-semibold">
              Model manifest
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Generated before each build from the committed model data. The hashes
              identify exactly which geometry and which evidence ledger this page is
              rendering.
            </p>
            <dl className="border-border mt-3 space-y-2 rounded-lg border p-4 text-xs">
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Coordinate reference system</dt>
                <dd className="font-mono">{PRIMARY_CRS}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Geographic reference</dt>
                <dd className="font-mono">{GEOGRAPHIC_CRS}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Vertical reference</dt>
                <dd className="text-right font-mono">
                  {SITE_PROFILE.terrainDatum.verticalReference}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Modeled structures</dt>
                <dd className="font-mono tabular-nums">{STRUCTURES.length}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Public sources</dt>
                <dd className="font-mono tabular-nums">{PUBLIC_SOURCES.length}</dd>
              </div>
              {manifest.status === "ready" ? (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Manifest version</dt>
                    <dd className="font-mono">{manifest.manifest.modelVersion}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Generated</dt>
                    <dd className="font-mono">{manifest.manifest.generatedAt}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Validation</dt>
                    <dd className="font-mono">{manifest.manifest.validationStatus}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Geometry hash</dt>
                    <dd
                      className="font-mono break-all"
                      title={manifest.manifest.geometryHash}
                    >
                      {shortHash(manifest.manifest.geometryHash)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">Evidence ledger hash</dt>
                    <dd
                      className="font-mono break-all"
                      title={manifest.manifest.evidenceLedgerHash}
                    >
                      {shortHash(manifest.manifest.evidenceLedgerHash)}
                    </dd>
                  </div>
                </>
              ) : null}
            </dl>
            {/* Outside the list: a status line is not a term/definition pair,
                and a stray <div> inside a <dl> is a markup error. */}
            {manifest.status === "ready" ? null : (
              <p role="status" className="text-muted-foreground mt-3 text-xs">
                {manifest.status === "loading"
                  ? "Reading the manifest…"
                  : "Manifest not available in this build. Run `bun run manifest` (or `npm run manifest`) to generate it."}
              </p>
            )}
          </section>
        </div>

        <SpatialQueryPanel
          search={routeSearch}
          onChange={updateSpatialSearch}
          identity={spatialIdentity}
        />

        <section aria-labelledby={STRUCTURE_TABLE_ID} className="mt-10">
          <h2 id={STRUCTURE_TABLE_ID} className="text-lg font-semibold">
            Modeled structures
          </h2>

          <div className="mt-4 flex flex-col gap-4 md:flex-row md:gap-8">
            <div className="md:w-80">
              <label htmlFor="structure-search" className="text-sm font-medium">
                Search structures
              </label>
              <input
                id="structure-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Name, id, source or note"
                autoComplete="off"
                aria-describedby="structure-search-hint"
                className="border-input bg-secondary/60 text-foreground placeholder:text-muted-foreground focus-visible:ring-ring mt-1 h-10 w-full rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              />
              <p
                id="structure-search-hint"
                className="text-muted-foreground mt-1 text-xs"
              >
                Matches structure names, ids, descriptions, analyst notes and source
                titles.
              </p>
            </div>

            <fieldset className="min-w-0">
              <legend className="text-sm font-medium">Filter by evidence status</legend>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                {ALL_CLASSIFICATIONS.map((classification) => (
                  <label
                    key={classification}
                    className="flex cursor-pointer items-center gap-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={enabled.includes(classification)}
                      onChange={() => toggleClassification(classification)}
                      className="accent-primary focus-visible:ring-ring size-4 focus-visible:ring-2 focus-visible:outline-none"
                    />
                    <span aria-hidden="true">
                      {EVIDENCE_CLASSIFICATION_META[classification].glyph}
                    </span>
                    {EVIDENCE_CLASSIFICATION_META[classification].label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <p role="status" className="text-muted-foreground mt-4 text-sm">
            Showing {rows.length} of {STRUCTURES.length} modeled structures.
          </p>

          <ScrollRegion
            id="structure-table"
            label="Table of modeled structures"
            className="held-header mt-3 overflow-x-auto"
          >
            <table className="w-full min-w-[76rem] table-fixed border-collapse text-left text-xs">
              <caption className="text-muted-foreground pb-3 text-left text-xs">
                Modeled structures in the public-source reconstruction. Positions are
                approximate modeled coordinates in {PRIMARY_CRS}, not surveyed control
                points; dimensions are modeled geometry.
              </caption>
              {/* Set widths, because one long unbroken cell once pushed the last
                  two columns off the screen and made every row 660 px tall. */}
              <colgroup>
                <col className="w-[9rem] sm:w-[13rem]" />
                <col className="w-[9.5rem]" />
                <col className="w-[9rem]" />
                <col className="w-[9rem]" />
                <col />
                <col className="w-[12rem]" />
                <col className="w-[5rem]" />
                <col className="w-[7rem]" />
              </colgroup>
              <thead>
                <tr className="border-border border-b align-bottom">
                  <th
                    scope="col"
                    className="sticky-cell bg-background sticky left-0 z-10 px-2 py-2 font-semibold"
                  >
                    Structure
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Evidence status and confidence
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Modeled position and size (W × D × H)
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Stated uncertainty
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Sources
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    In this model
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Note
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Inspect
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((structure) => {
                  const records = getEvidenceForSubject(structure.id);
                  const classification = structureClassification(structure);
                  const grid = gridEastingNorthing(
                    structure.position[0],
                    structure.position[1],
                  );
                  const envelope = getUncertaintyForSubject(structure.id);
                  const events = temporalEventsForSubject(structure.id);
                  const [width, height, depth] = structure.size;
                  const isSelected = highlighted === structure.id;
                  const history = modelEntryCells(structure.id);

                  const claim = isSelected
                    ? inspectClaim(structure.id, snapshotDate)
                    : undefined;

                  return (
                    <Fragment key={structure.id}>
                      <tr
                        id={`row-${structure.id}`}
                        className={
                          isSelected
                            ? "border-border border-b bg-[var(--row-open)] align-top"
                            : "border-border border-b align-top"
                        }
                      >
                        <th
                          scope="row"
                          className={cn(
                            "sticky-cell sticky left-0 z-10 px-2 py-3 text-left font-medium",
                            isSelected ? "bg-[var(--row-open)]" : "bg-background",
                          )}
                        >
                          {structure.name}
                          <span className="text-muted-foreground mt-0.5 block text-[10px] font-normal break-words">
                            <span className="font-mono">{structure.id}</span> ·{" "}
                            {STRUCTURE_TYPE_LABELS[structure.type]}
                          </span>
                          {isSelected ? (
                            <span className="text-primary block text-[10px] font-normal">
                              Claim open below
                            </span>
                          ) : null}
                          {isAircraft(structure.type) ? (
                            <span className="text-muted-foreground block text-[10px] font-normal">
                              Aircraft — identification follows cited reporting and is not
                              official
                            </span>
                          ) : null}
                        </th>
                        <td className="px-2 py-3">
                          <EvidenceBadge classification={classification} />
                          <ConfidenceValue
                            confidence={structureConfidence(structure)}
                            className="mt-1.5 block"
                          />
                        </td>
                        <td className="px-2 py-3 font-mono">
                          {grid.easting.toFixed(0)} E<br />
                          {grid.northing.toFixed(0)} N
                          <span className="text-muted-foreground mt-1.5 block">
                            {width} × {depth} × {height} m
                          </span>
                        </td>
                        <td className="px-2 py-3">
                          {envelope === undefined
                            ? "no envelope recorded"
                            : formatUncertainty(envelope)}
                          {envelope === undefined ? null : (
                            <details className="mt-1">
                              <summary className="focus-visible:ring-ring cursor-pointer text-[10px] focus-visible:ring-2 focus-visible:outline-none">
                                Full uncertainty and temporal record
                              </summary>
                              <UncertaintyPanel
                                envelope={envelope}
                                events={events}
                                className="mt-1.5"
                              />
                            </details>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          <ul className="space-y-1">
                            {records.map((record) => {
                              const href = safeExternalHref(record.sourceUrl);
                              return (
                                <li key={record.id}>
                                  {href === undefined ? (
                                    <span>{record.sourceTitle}</span>
                                  ) : (
                                    <a
                                      href={href}
                                      {...EXTERNAL_LINK_PROPS}
                                      className="text-primary focus-visible:ring-ring inline-flex items-start gap-1 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                                    >
                                      {record.sourceTitle}
                                      <ExternalLink
                                        className="mt-0.5 size-3 shrink-0"
                                        aria-hidden="true"
                                      />
                                      <span className="sr-only">
                                        (opens in a new tab)
                                      </span>
                                    </a>
                                  )}
                                  <span className="text-muted-foreground block text-[10px]">
                                    {record.sourcePublisher ?? "publisher unknown"} ·
                                    published {record.sourceDate ?? "unknown"} · accessed{" "}
                                    {record.accessedAt ?? "unknown"}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </td>
                        <td className="px-2 py-3 font-mono text-[10px]">
                          {history === null ? (
                            "not recorded"
                          ) : (
                            <>
                              <span className="block">entered {history.entered}</span>
                              <span className="text-muted-foreground mt-1 block">
                                last change {history.lastChange}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="px-2 py-3">
                          {ANALYST_NOTES.filter((note) =>
                            note.subjectIds.includes(structure.id),
                          ).map((note) => (
                            <a
                              key={note.number}
                              href={`#analyst-note-${note.number}`}
                              className="text-primary focus-visible:ring-ring mr-1.5 inline-block rounded underline underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
                            >
                              <span className="sr-only">Analyst note </span>
                              {note.number}
                            </a>
                          ))}
                        </td>
                        <td className="space-y-1.5 px-2 py-3">
                          <Link
                            to="/"
                            search={{ structure: structure.id }}
                            className="border-border hover:bg-accent focus-visible:ring-ring block rounded border px-2 py-1 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                          >
                            Open in 3D
                            <span className="sr-only"> — {structure.name} dossier</span>
                          </Link>
                          <Link
                            to="/analysis"
                            search={(previous) => ({
                              ...previous,
                              structure: isSelected ? undefined : structure.id,
                            })}
                            replace
                            resetScroll={false}
                            className="border-border hover:bg-accent focus-visible:ring-ring block rounded border px-2 py-1 whitespace-nowrap focus-visible:ring-2 focus-visible:outline-none"
                          >
                            {isSelected ? "Close claim" : "Inspect claim"}
                            <span className="sr-only"> — {structure.name}</span>
                          </Link>
                        </td>
                      </tr>
                      {claim === undefined ? null : (
                        <tr
                          id={`claim-${structure.id}`}
                          className="border-border bg-accent/20 border-b"
                        >
                          <td colSpan={8} className="px-4 py-4">
                            <section
                              aria-labelledby="analysis-claim-heading"
                              className="sticky left-4 max-w-[min(56rem,calc(100vw-4rem))]"
                            >
                              <h3
                                id="analysis-claim-heading"
                                className="text-base font-semibold"
                              >
                                Claim inspector: {structure.name}
                              </h3>
                              <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                                The same answers the 3D dossier gives, from the same
                                derivation
                                {snapshotDate === null
                                  ? ""
                                  : `, read at the evidence-timeline date ${snapshotDate}`}
                                .
                              </p>
                              <div className="mt-3">
                                <ClaimInspector
                                  claim={claim}
                                  events={events}
                                  density="comfortable"
                                  headingLevel={4}
                                  idPrefix="analysis-claim"
                                />
                              </div>
                            </section>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {rows.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-sm">
                No structures match this search and filter combination.
              </p>
            ) : null}
          </ScrollRegion>

          <h3 className="mt-6 text-base font-semibold">Analyst notes</h3>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            The Note column refers to these. Each says how a group of structures was
            placed and what that leaves unknown.
          </p>
          <ol className="mt-3 grid gap-x-8 gap-y-4 text-xs leading-relaxed lg:grid-cols-2">
            {ANALYST_NOTES.map((note) => (
              <li
                key={note.number}
                id={`analyst-note-${note.number}`}
                className="border-border target:border-primary target:bg-accent/30 flex gap-3 border-l-2 py-1 pl-3"
              >
                <span className="font-mono text-sm tabular-nums">{note.number}</span>
                <div className="text-muted-foreground max-w-prose space-y-1">
                  {note.parts.map((part, index) => (
                    <p key={part} className={index === 0 ? "text-foreground" : undefined}>
                      {part}
                    </p>
                  ))}
                  <p className="font-mono text-[10px]">
                    {note.subjectIds.length} structure
                    {note.subjectIds.length === 1 ? "" : "s"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="claims-heading" className="mt-10">
          <h2 id="claims-heading" className="text-lg font-semibold">
            Claims beyond the structures
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            The runway measurements and the site&rsquo;s reference coordinate are the only
            claims in this model observed in a cited scene. They, the pavements, the
            terrain proxy, the climatology, off-site context and the illustrative scenario
            elements each answer the same questions as a structure.
          </p>
          <ClaimList
            open={openClaim}
            evidenceMode={evidenceMode}
            snapshotDate={snapshotDate}
          />
        </section>

        <section aria-labelledby="measure-heading" className="mt-10">
          <h2 id="measure-heading" className="text-lg font-semibold">
            Measure between modeled points
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            The 3D site map&rsquo;s ruler, as a form. Distances and bearings are in{" "}
            {PRIMARY_CRS} grid metres between modeled positions.
          </p>
          <MeasureBetween evidenceMode={evidenceMode} snapshotDate={snapshotDate} />
        </section>

        <section aria-labelledby="temporal-heading" className="mt-10">
          <h2 id="temporal-heading" className="text-lg font-semibold">
            Temporal evidence, snapshots and change
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            Three dates are kept apart throughout, because collapsing them is how a
            publication date turns into a construction date. A first appearance in a cited
            scene bounds when something existed <em>by</em>, not when it was built; a
            publication date is exactly known and says nothing about when the thing it
            describes happened; and the date a change entered this model is a fact about
            this repository, which it does not currently record.
          </p>
          <p className="text-muted-foreground mt-2 max-w-4xl text-sm leading-relaxed">
            The snapshot date is the evidence timeline the 3D twin draws with, from the
            same store. A subject is{" "}
            <strong className="text-foreground">publicly established</strong> on a date
            only when it existed by then <em>and</em> the evidence that says so had been
            published by then &mdash; what someone reading public sources that day could
            have drawn. The scene draws those solid and outlines everything else the model
            holds today: absence of evidence, not evidence of absence.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor="analysis-snapshot" className="text-sm font-medium">
                Snapshot date
              </label>
              <select
                id="analysis-snapshot"
                value={snapshotDate ?? ""}
                onChange={(event) => setSnapshotDate(event.target.value || null)}
                className="border-input bg-secondary/60 focus-visible:ring-ring mt-1 block h-9 rounded-md border px-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
              >
                <option value="">now (the model&rsquo;s current state)</option>
                {TEMPORAL_SNAPSHOT_DATES.map((date) => (
                  <option key={date} value={date}>
                    {date}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="analysis-comparison" className="text-sm font-medium">
                Compare with
              </label>
              <select
                id="analysis-comparison"
                value={comparisonDate ?? ""}
                onChange={(event) => setComparisonDate(event.target.value || null)}
                disabled={snapshotDate === null}
                className="border-input bg-secondary/60 focus-visible:ring-ring mt-1 block h-9 rounded-md border px-2 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
              >
                <option value="">none</option>
                {TEMPORAL_SNAPSHOT_DATES.map((date) => (
                  <option key={date} value={date}>
                    {date}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p role="status" className="mt-3 text-sm">
            {snapshot === null
              ? "Reading the model's current state. Choose a date to see what was established and what evidence had been published by then."
              : `${snapshotPubliclyEstablishedCount(snapshot)} of ${snapshot.subjects.length} modeled subjects were publicly established on ${snapshot.date} (${snapshotEstablishedCount(snapshot)} established in hindsight); ${snapshot.publishedSourceIds.length} of ${PUBLIC_SOURCES.length} sources were public.`}
          </p>

          {snapshot === null ? null : (
            <ScrollRegion
              label="Modeled state at the selected date"
              className="mt-4 overflow-x-auto"
            >
              <table className="w-full min-w-[54rem] border-collapse text-left text-xs">
                <caption className="text-muted-foreground pb-2 text-left text-xs">
                  Modeled state at {snapshot.date}. &ldquo;Established&rdquo; means a
                  cited source shows the subject existed by this date; it is never a
                  construction date. &ldquo;Undated&rdquo; means the model holds no date
                  at all for it, which is different from it not being there.
                </caption>
                <thead>
                  <tr className="border-border border-b">
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Subject
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Presence at this date
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Established by
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Publicly established then
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Evidence knowable by then
                    </th>
                    <th scope="col" className="px-2 py-2 font-semibold">
                      Sources public by then
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.subjects.map((subject) => (
                    <tr
                      key={subject.subjectId}
                      className="border-border border-b align-top"
                    >
                      <th scope="row" className="px-2 py-2 text-left font-medium">
                        {subject.label}
                        <span className="text-muted-foreground block font-mono text-[10px] font-normal">
                          {subject.subjectId}
                          {subject.modelOnly ? " · model-only content" : ""}
                        </span>
                      </th>
                      <td className="px-2 py-2 font-mono">{subject.presence}</td>
                      <td className="px-2 py-2 font-mono">
                        {subject.establishedBy ?? "no date recorded"}
                      </td>
                      <td className="px-2 py-2">
                        {subject.publiclyEstablished
                          ? "yes — drawn solid"
                          : subject.presence === "established"
                            ? "no — hindsight only; evidence not yet public"
                            : "no — drawn as an outline"}
                      </td>
                      <td className="px-2 py-2">
                        {subject.evidenceClass === undefined ? (
                          "none knowable yet"
                        ) : (
                          <EvidenceBadge classification={subject.evidenceClass} />
                        )}
                      </td>
                      <td className="px-2 py-2 font-mono">
                        {subject.sourceIds.length === 0
                          ? "none"
                          : subject.sourceIds.join(", ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
          )}

          {comparison === null ? null : (
            <div className="mt-6">
              <h3 className="text-base font-semibold">
                Change between {comparison.from} and {comparison.to}
              </h3>
              <p role="status" className="mt-1 text-sm">
                {comparison.empty
                  ? "Nothing differs between these two dates."
                  : `${comparison.changes.length} change${comparison.changes.length === 1 ? "" : "s"}, ${comparison.addedSourceIds.length} newly published source${comparison.addedSourceIds.length === 1 ? "" : "s"}, ${comparison.eventsInWindow.length} temporal event${comparison.eventsInWindow.length === 1 ? "" : "s"} in the window.`}
              </p>
              {comparison.empty ? null : (
                <ScrollRegion
                  label="Differences between the two snapshots"
                  className="mt-3 overflow-x-auto"
                >
                  <table className="w-full min-w-[54rem] border-collapse text-left text-xs">
                    <caption className="text-muted-foreground pb-2 text-left text-xs">
                      Differences between the two snapshots, ordered by subject identifier
                      then by change kind. Rows marked model-only concern this
                      reconstruction rather than the site.
                    </caption>
                    <thead>
                      <tr className="border-border border-b">
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Subject
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Change
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          At {comparison.from}
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          At {comparison.to}
                        </th>
                        <th scope="col" className="px-2 py-2 font-semibold">
                          Scope
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.changes.map((change) => (
                        <tr
                          key={`${change.subjectId}-${change.kind}`}
                          className="border-border border-b align-top"
                        >
                          <th scope="row" className="px-2 py-2 text-left font-medium">
                            {change.label}
                          </th>
                          <td className="px-2 py-2 font-mono">{change.kind}</td>
                          <td className="max-w-[16rem] px-2 py-2 break-words">
                            {change.before}
                          </td>
                          <td className="max-w-[16rem] px-2 py-2 break-words">
                            {change.after}
                          </td>
                          <td className="px-2 py-2">
                            {change.modelOnly ? "model only" : "site claim"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollRegion>
              )}
            </div>
          )}

          <h3 className="mt-6 text-base font-semibold">Temporal event ledger</h3>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            {TEMPORAL_LEDGER.length} events. Each is scoped so a site claim, a publication
            and a model-only note can never be read as the same kind of statement.
          </p>
          <ScrollRegion
            label="Temporal events"
            className="held-header mt-3 overflow-x-auto"
          >
            <table className="w-full min-w-[76rem] border-collapse text-left text-xs">
              <caption className="text-muted-foreground pb-2 text-left text-xs">
                Every temporal event this model holds, ordered by date with undated events
                last. Estimated site date, evidence publication date and model-entry date
                are separate columns on purpose.
              </caption>
              <thead>
                <tr className="border-border border-b">
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Subject
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Scope
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Estimated site date
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Evidence published
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Entered this model
                  </th>
                  <th scope="col" className="px-2 py-2 font-semibold">
                    Note
                  </th>
                </tr>
              </thead>
              <tbody>
                {TEMPORAL_LEDGER.map((event) => {
                  const scope = TEMPORAL_SCOPE_META[event.scope];
                  return (
                    <tr key={event.id} className="border-border border-b align-top">
                      <th
                        scope="row"
                        className="px-2 py-2 text-left font-mono font-medium"
                      >
                        {event.subjectId}
                      </th>
                      <td className="px-2 py-2 font-mono">{event.category}</td>
                      <td className="px-2 py-2">
                        <span aria-hidden="true" className="mr-1 font-mono">
                          {scope.glyph}
                        </span>
                        {scope.label}
                      </td>
                      <td className="px-2 py-2 font-mono">
                        {event.latestDate === undefined
                          ? "none recorded"
                          : event.bestSupportedDate === undefined
                            ? `existed by ${event.latestDate}`
                            : event.bestSupportedDate}
                      </td>
                      <td className="px-2 py-2 font-mono">
                        {event.publicationDate ?? "not stated"}
                      </td>
                      <td className="px-2 py-2 font-mono">{eventModelEntry(event)}</td>
                      <td className="text-muted-foreground w-[45%] px-2 py-2 leading-relaxed">
                        {event.analystNote ?? "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ScrollRegion>

          <h3 className="mt-6 text-base font-semibold">Temporal coverage gaps</h3>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            {coverageGaps.length === 0
              ? "Every event category the schema defines has at least one record."
              : `The schema defines these categories and this repository holds no evidence for any of them: ${coverageGaps.join(", ")}. They are shown as gaps rather than filled with plausible history.`}
          </p>
        </section>

        <section aria-labelledby="limitations-heading" className="mt-10">
          <h2 id="limitations-heading" className="text-lg font-semibold">
            Known limitations
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            Published in the release manifest as well, so a downstream consumer of the
            data receives them with it.
          </p>
          <ul className="mt-3 grid gap-2 md:grid-cols-2">
            {KNOWN_LIMITATIONS.map((limitation) => (
              <li
                key={limitation}
                className="border-border bg-card/40 rounded border px-3 py-2 text-xs leading-relaxed"
              >
                {limitation}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="sources-heading" className="mt-10">
          <h2 id="sources-heading" className="text-lg font-semibold">
            Public source register
          </h2>
          <ol className="mt-3 space-y-3">
            {PUBLIC_SOURCES.map((source) => {
              const href = safeExternalHref(source.url);
              return (
                <li key={source.id} className="border-border border-l-2 pl-3">
                  <p className="text-sm font-medium">
                    {href === undefined ? (
                      source.title
                    ) : (
                      <a
                        href={href}
                        {...EXTERNAL_LINK_PROPS}
                        className="text-primary focus-visible:ring-ring inline-flex items-start gap-1 underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                      >
                        {source.title}
                        <ExternalLink
                          className="mt-1 size-3 shrink-0"
                          aria-hidden="true"
                        />
                        <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    )}
                  </p>
                  <p className="text-muted-foreground mt-0.5 font-mono text-xs">
                    {source.publisher} · published {source.publishedOn ?? "unknown"} ·
                    accessed {source.accessedOn} · role: {source.role}
                  </p>
                  <p className="text-muted-foreground mt-1 text-xs leading-relaxed">
                    {source.attribution}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="bookmarks-heading" className="mt-10">
          <h2 id="bookmarks-heading" className="text-lg font-semibold">
            Bookmarks
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            A saved analytical position: date, evidence mode, selection, measurement path
            and, for a view saved in the 3D twin, the point its camera was looking at
            &mdash; and the two hashes identifying the model it was taken against, so
            reopening it against a changed build says so instead of quietly showing you
            something else. Stored in this browser only. A shareable link carries the view
            settings; the note, the tags and the measurement path never leave this
            machine.
          </p>
          <BookmarkPanel
            captureView={captureView}
            provenance={
              manifest.status === "ready"
                ? {
                    geometryHash: manifest.manifest.geometryHash,
                    evidenceLedgerHash: manifest.manifest.evidenceLedgerHash,
                    modelVersion: manifest.manifest.modelVersion,
                    ...(manifest.manifest.manifestSchemaVersion === undefined
                      ? {}
                      : {
                          manifestSchemaVersion: manifest.manifest.manifestSchemaVersion,
                        }),
                  }
                : {}
            }
            currentModel={currentModel}
            className="mt-4"
          />
        </section>

        <section aria-labelledby="research-intelligence-heading" className="mt-10">
          <h2 id="research-intelligence-heading" className="text-lg font-semibold">
            R.A.I.N. research observatory
          </h2>
          <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
            Inspect a recorded local CPU research campaign: its hypotheses, falsification
            protocols, computational budget, screening and held-out confirmation,
            independent checks, failures and provenance. The report provides keyboard
            filters and expandable measurement panels. Its results characterize the
            registered computational experiments; the report states their limits.
          </p>
          <a
            href="/research-intelligence/index.html"
            className="text-primary focus-visible:ring-ring mt-3 inline-block rounded underline underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
          >
            Open the recorded research campaign
          </a>
          <a
            href="/research-memory/index.html"
            className="text-primary focus-visible:ring-ring mt-3 ml-4 inline-block rounded underline underline-offset-2 focus-visible:ring-2 focus-visible:outline-none"
          >
            Trace an institutional memory correction
          </a>
        </section>

        <footer className="border-border text-muted-foreground mt-12 border-t pt-6 text-xs leading-relaxed">
          <p>
            Lop Nur Twin · unclassified public-source research prototype · not
            government-certified, not FedRAMP authorized, not CMMC certified, and not
            approved for classified or controlled unclassified information. Observation
            and simulation are labelled separately throughout: source observations come
            from the cited register above; everything the model adds is marked interpreted
            or illustrative.
          </p>
        </footer>
      </div>
    </main>
  );
}
