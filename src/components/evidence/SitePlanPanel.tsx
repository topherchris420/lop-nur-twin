import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { Box, Crosshair } from "lucide-react";
import {
  PRIMARY_CRS,
  getEvidenceForSubject,
  getUncertaintyForSubject,
  strongestClassification,
} from "@/lib/evidence";
import { describeLens, lensTally } from "@/lib/evidenceLens";
import type { EvidenceMode } from "@/lib/evidenceMode";
import { subjectDrawState, subjectLensClassification } from "@/lib/drawState";
import { localToProjected } from "@/lib/geospatial";
import { analysisSearchFor, isClaimSubject } from "@/lib/claims";
import { TEMPORAL_SNAPSHOT_DATES } from "@/lib/temporal";
import { formatUncertainty } from "@/lib/uncertainty";
import { PLAN_STRUCTURES, formatGridValue, getPlanSubject } from "@/lib/sitePlan";
import { ConfidenceValue, EvidenceBadge } from "./EvidenceUi";
import { SitePlan, SitePlanKey, planStatusText } from "./SitePlan";

const STRUCTURE_IDS: ReadonlySet<string> = new Set(PLAN_STRUCTURES.map((s) => s.id));

/** Links each footprint to the claim `/analysis` would open for it. */
function useAnalysisHref(): (id: string) => string {
  const router = useRouter();
  return useCallback(
    (id: string) =>
      router.buildLocation({ to: "/analysis", search: analysisSearchFor(id) }).href,
    [router],
  );
}

/**
 * `/analysis`'s site plan: the plan, a card for the footprint chosen on it,
 * the key, and the evidence-timeline date the plan is drawn at.
 *
 * Choosing a footprint here pins its card rather than jumping the page to the
 * table, so a reader can go from building to building; the card's own link
 * does the jump. A structure handed over in the URL — from a 3D dossier, or
 * from the table's "Inspect claim" — is the plan's selection too.
 */
export function SitePlanPanel({
  highlighted,
  snapshotDate,
  onSnapshotDateChange,
  evidenceMode,
}: {
  highlighted: string | undefined;
  snapshotDate: string | null;
  onSnapshotDateChange: (date: string | null) => void;
  evidenceMode: EvidenceMode;
}) {
  const [selectedId, setSelectedId] = useState<string | undefined>(() =>
    highlighted !== undefined && getPlanSubject(highlighted) !== undefined
      ? highlighted
      : undefined,
  );
  useEffect(() => {
    // A claim with no footprint (a runway measurement, the climatology) opens
    // in the claim list and leaves the plan's selection where it was.
    if (highlighted !== undefined && getPlanSubject(highlighted) !== undefined)
      setSelectedId(highlighted);
  }, [highlighted]);
  const hrefFor = useAnalysisHref();

  const tally = useMemo(
    () => describeLens(lensTally(snapshotDate, evidenceMode), snapshotDate),
    [snapshotDate, evidenceMode],
  );

  return (
    <div className="mt-4 grid gap-6 xl:grid-cols-[minmax(0,46rem)_minmax(18rem,24rem)] xl:gap-8">
      <figure className="min-w-0">
        <SitePlan
          snapshotDate={snapshotDate}
          evidenceMode={evidenceMode}
          selectedId={selectedId}
          onSelect={setSelectedId}
          hrefFor={hrefFor}
          label={`Site plan of the modeled compound, ${PRIMARY_CRS} grid`}
          tone="panel"
          className="max-w-[46rem]"
        />
        <figcaption className="text-muted-foreground mt-3 max-w-[46rem] text-xs leading-relaxed">
          Modeled footprints in {PRIMARY_CRS} grid metres, north up, from the same layout
          the 3D scene is built from &mdash; modeled geometry, not surveyed outlines. The
          runway and the graded strips continue beyond the sheet edge. {tally}
        </figcaption>
      </figure>

      <div className="flex flex-col gap-5">
        <div>
          <label htmlFor="plan-snapshot" className="text-sm font-medium">
            Draw the plan as of
          </label>
          <select
            id="plan-snapshot"
            value={snapshotDate ?? ""}
            onChange={(event) => onSnapshotDateChange(event.target.value || null)}
            aria-describedby="plan-snapshot-hint"
            className="border-input bg-secondary/60 focus-visible:ring-ring mt-1 block h-9 w-full rounded-md border px-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
          >
            <option value="">now (the model&rsquo;s current state)</option>
            {TEMPORAL_SNAPSHOT_DATES.map((date) => (
              <option key={date} value={date}>
                {date}
              </option>
            ))}
          </select>
          <p
            id="plan-snapshot-hint"
            className="text-muted-foreground mt-1 text-xs leading-relaxed"
          >
            The evidence timeline the 3D twin and the snapshot below share. At a past date
            a footprint is solid only if public sources established it by then.
          </p>
        </div>

        <PlanSelectionCard
          id={selectedId}
          snapshotDate={snapshotDate}
          evidenceMode={evidenceMode}
          onClear={() => setSelectedId(undefined)}
        />

        <div>
          <h3 className="text-sm font-medium">Key</h3>
          <SitePlanKey snapshotDate={snapshotDate} className="mt-2" />
          <p className="text-muted-foreground mt-2 text-xs leading-relaxed">
            Colour, outline pattern and glyph each carry the status on their own.
            Structures carry the glyph; pavements are fainter, with the same outlines.
          </p>
        </div>
      </div>
    </div>
  );
}

function PlanSelectionCard({
  id,
  snapshotDate,
  evidenceMode,
  onClear,
}: {
  id: string | undefined;
  snapshotDate: string | null;
  evidenceMode: EvidenceMode;
  onClear: () => void;
}) {
  const subject = id === undefined ? undefined : getPlanSubject(id);
  if (subject === undefined) {
    return (
      <div className="border-border bg-card/40 text-muted-foreground rounded-md border border-dashed px-4 py-4 text-sm leading-relaxed">
        Choose a footprint on the plan to see what the model claims about it.
      </div>
    );
  }

  const records = getEvidenceForSubject(subject.id);
  const today = strongestClassification(records);
  const confidence = records.reduce(
    (best, record) => Math.max(best, record.confidence),
    0,
  );
  const draw = subjectDrawState(subject.id, snapshotDate, evidenceMode);
  const classification = subjectLensClassification(
    subject.id,
    snapshotDate,
    evidenceMode,
  );
  const grid = localToProjected({ x: subject.center[0], z: subject.center[1] });
  const envelope = getUncertaintyForSubject(subject.id);
  const isStructure = STRUCTURE_IDS.has(subject.id);
  const [first, second] = subject.dimensions;

  return (
    <section
      aria-labelledby="plan-selection-heading"
      className="border-border bg-card/60 rounded-md border px-4 py-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-muted-foreground font-mono text-[10px] tracking-[0.18em] uppercase">
            {subject.category}
          </p>
          <h3
            id="plan-selection-heading"
            className="mt-1 text-base leading-snug font-semibold"
          >
            {subject.name}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClear}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring -mt-1 -mr-1 rounded px-1.5 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none"
        >
          Clear
        </button>
      </div>

      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-xs">
        <dt className="text-muted-foreground">Evidence status</dt>
        <dd>
          {today === undefined ? "not stated" : <EvidenceBadge classification={today} />}
        </dd>
        {snapshotDate === null && draw !== "hidden" ? null : (
          <>
            <dt className="text-muted-foreground">
              {snapshotDate === null ? "On the plan" : `On ${snapshotDate}`}
            </dt>
            <dd>
              {draw === "hidden"
                ? "Withheld by the evidence mode"
                : planStatusText({ draw, classification }, snapshotDate)}
            </dd>
          </>
        )}
        <dt className="text-muted-foreground">Confidence</dt>
        <dd>
          {records.length === 0 ? (
            "not stated"
          ) : (
            <ConfidenceValue confidence={confidence} />
          )}
        </dd>
        <dt className="text-muted-foreground">Plan size</dt>
        <dd className="font-mono">
          {first.toFixed(0)} × {second.toFixed(0)} m
          <span className="text-muted-foreground block font-sans text-[10px]">
            modeled{" "}
            {isStructure
              ? "width × depth"
              : subject.layer === "apron"
                ? "sides"
                : "width × length"}
          </span>
        </dd>
        <dt className="text-muted-foreground">Centre</dt>
        <dd className="font-mono">
          {formatGridValue(grid.easting)} E
          <br />
          {formatGridValue(grid.northing)} N
        </dd>
        <dt className="text-muted-foreground">Stated uncertainty</dt>
        <dd>{envelope === undefined ? "not stated" : formatUncertainty(envelope)}</dd>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        {isStructure || isClaimSubject(subject.id) ? (
          <Link
            to="/analysis"
            search={(previous) => ({ ...previous, ...analysisSearchFor(subject.id) })}
            replace
            className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs focus-visible:ring-2 focus-visible:outline-none"
          >
            <Crosshair className="size-3.5" aria-hidden="true" />
            Inspect the claim
            <span className="sr-only"> — {subject.name}</span>
          </Link>
        ) : null}
        {isStructure ? (
          <Link
            to="/"
            search={{ structure: subject.id }}
            className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs focus-visible:ring-2 focus-visible:outline-none"
          >
            <Box className="size-3.5" aria-hidden="true" />
            Open in 3D
            <span className="sr-only"> — {subject.name} dossier</span>
          </Link>
        ) : null}
      </div>
    </section>
  );
}
