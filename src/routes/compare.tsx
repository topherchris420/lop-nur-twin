import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Crosshair, Download, FileJson, Globe2, Table2, Upload } from "lucide-react";
import {
  CHANGE_CATEGORIES,
  CHANGE_CATEGORY_META,
  MAX_MANIFEST_BYTES,
  diffManifests,
  diffToCsv,
  diffToMarkdown,
  parseManifest,
  type ChangeCategory,
  type ComparableManifest,
  type ManifestDiff,
} from "@/lib/manifestDiff";
import { MODEL_MANIFEST_PATH, fetchManifestText, shortHash } from "@/lib/modelManifest";
import {
  LATEST_REVISION,
  MODEL_REVISIONS,
  revisionLabel,
  type ModelRevision,
} from "@/lib/modelHistory";
import { parseRevisionValue } from "@/lib/params";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

/**
 * `/compare` — two model manifests, side by side.
 *
 * The manifest already answered "is this the copy that was reviewed?". This
 * route answers the follow-up: *what changed between two builds, and is it the
 * kind of change I need to re-review?* A wording fix and a moved hangar used to
 * be the same event — "the evidence hash is different" — and the per-subject
 * digests added in manifest schema 1.1 are what separate them.
 *
 * It renders no canvas, mounts no Three.js and starts no timer. That is not a
 * concession: verification is exactly the task most likely to be done on a
 * locked-down machine, over a remote session, or by someone reading with a
 * screen reader, and a comparison tool that needs a GPU is a comparison tool
 * that is unavailable when it matters.
 *
 * Nothing is fetched from a third party. Either side is the manifest this
 * build serves (same origin), one of the model's recorded revisions (bundled
 * with the build, see `model-history/`), or a file the user chooses. There is
 * deliberately no "compare with a URL" field — it would turn this page into a
 * request-forwarding surface and break the offline guarantee for a convenience
 * that a download already provides.
 *
 * `?before=r2&after=r3` opens two recorded revisions; the claim inspector
 * links here that way for every revision that touched a subject.
 */

interface CompareSearch {
  before?: string;
  after?: string;
}

export const Route = createFileRoute("/compare")({
  component: CompareView,
  // Only `r<n>` naming a recorded revision is let through; anything else is
  // dropped, not coerced, and the page opens empty.
  //
  // Both keys are always returned, `undefined` when rejected: the router keeps
  // any raw key a validator leaves out, so omitting one would hand the page the
  // unvalidated value (`?before=1e309` arrived as the number Infinity).
  validateSearch: (search: Record<string, unknown>): CompareSearch => {
    const revision = (key: "before" | "after") => {
      const parsed = parseRevisionValue(search[key], MODEL_REVISIONS.length);
      return parsed === null ? undefined : `r${parsed}`;
    };
    return { before: revision("before"), after: revision("after") };
  },
});

/**
 * The recorded manifests, as raw text. Lazy: each is its own chunk, read only
 * when chosen, and parsed by the same validator as a file from disk.
 */
const RECORDED_MANIFESTS = import.meta.glob<string>("/model-history/manifests/*.json", {
  query: "?raw",
  import: "default",
});

function recordedManifestLoader(revision: ModelRevision) {
  return RECORDED_MANIFESTS[`/model-history/${revision.manifest}`];
}

type Side = "before" | "after";

interface LoadedManifest {
  manifest: ComparableManifest;
  label: string;
  warnings: readonly string[];
}

function ManifestSummary({
  loaded,
  side,
}: {
  loaded: LoadedManifest | null;
  side: Side;
}) {
  if (loaded === null) {
    return (
      <p className="text-muted-foreground text-sm">No {side} manifest loaded yet.</p>
    );
  }
  const { manifest } = loaded;
  return (
    <>
      <dl className="space-y-1.5 text-xs">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Source</dt>
          <dd className="text-right font-mono break-all">{loaded.label}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Model</dt>
          <dd className="text-right font-mono">
            {manifest.modelName} {manifest.modelVersion}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Schema</dt>
          <dd className="text-right font-mono">
            {manifest.manifestSchemaVersion ?? "unstated"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Generated</dt>
          <dd className="text-right font-mono">{manifest.generatedAt}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Validation</dt>
          <dd className="text-right font-mono">{manifest.validationStatus}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Geometry hash</dt>
          <dd className="text-right font-mono break-all" title={manifest.geometryHash}>
            {shortHash(manifest.geometryHash)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Evidence ledger hash</dt>
          <dd
            className="text-right font-mono break-all"
            title={manifest.evidenceLedgerHash}
          >
            {shortHash(manifest.evidenceLedgerHash)}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Subjects</dt>
          <dd className="text-right font-mono tabular-nums">
            {manifest.subjects?.length ?? "not carried"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Evidence records</dt>
          <dd className="text-right font-mono tabular-nums">
            {manifest.evidenceRecordCount ?? "not carried"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Sources</dt>
          <dd className="text-right font-mono tabular-nums">
            {manifest.sourceCount ?? "not carried"}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Timeline</dt>
          <dd className="text-right font-mono tabular-nums">
            {manifest.timelineYears === undefined
              ? "not carried"
              : `${manifest.timelineYears.min}–${manifest.timelineYears.max}`}
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Known limitations</dt>
          <dd className="text-right font-mono tabular-nums">
            {manifest.knownLimitations.length}
          </dd>
        </div>
      </dl>
      {loaded.warnings.length > 0 ? (
        <ul className="mt-3 space-y-1">
          {loaded.warnings.map((warning) => (
            <li
              key={warning}
              className="border-border bg-card/40 rounded border px-2 py-1.5 text-[11px] leading-relaxed"
            >
              ⚠ {warning}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function ManifestSlot({
  side,
  heading,
  loaded,
  error,
  onFile,
  onLoadBundled,
  busy,
}: {
  side: Side;
  heading: string;
  loaded: LoadedManifest | null;
  error: string | null;
  onFile: (file: File) => void;
  onLoadBundled: () => void;
  busy: boolean;
}) {
  const inputId = `manifest-file-${side}`;
  return (
    <section
      aria-labelledby={`${side}-heading`}
      className="border-border rounded-lg border p-4"
    >
      <h2 id={`${side}-heading`} className="text-lg font-semibold">
        {heading}
      </h2>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label
          htmlFor={inputId}
          className="border-border hover:bg-accent focus-within:ring-ring inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm focus-within:ring-2"
        >
          <Upload className="size-4" aria-hidden="true" />
          Load a manifest file
          <input
            id={inputId}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file !== undefined) onFile(file);
              // Reset so choosing the same file twice fires a change event.
              event.target.value = "";
            }}
          />
        </label>
        <button
          type="button"
          onClick={onLoadBundled}
          disabled={busy}
          className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
        >
          <FileJson className="size-4" aria-hidden="true" />
          Use this build&rsquo;s manifest
        </button>
      </div>

      {error === null ? null : (
        <p
          role="alert"
          className="mt-3 rounded border border-amber-400/50 px-3 py-2 text-sm leading-relaxed"
        >
          {error}
        </p>
      )}

      <div className="mt-4">
        <ManifestSummary loaded={loaded} side={side} />
      </div>
    </section>
  );
}

function DifferenceTable({
  diff,
  category,
}: {
  diff: ManifestDiff;
  category: ChangeCategory;
}) {
  const rows = diff.differences.filter((difference) => difference.category === category);
  if (rows.length === 0) return null;
  const meta = CHANGE_CATEGORY_META[category];
  return (
    <section aria-labelledby={`category-${category}`} className="mt-8">
      <h3
        id={`category-${category}`}
        tabIndex={-1}
        className="text-base font-semibold focus-visible:outline focus-visible:outline-2"
      >
        <span aria-hidden="true" className="mr-2 font-mono">
          {meta.glyph}
        </span>
        {meta.label} ({rows.length})
      </h3>
      <p className="text-muted-foreground mt-1 max-w-3xl text-sm leading-relaxed">
        {meta.description}
      </p>
      <ScrollRegion
        label="Differences between the two manifests"
        className="mt-3 overflow-x-auto"
      >
        <table className="w-full min-w-[52rem] border-collapse text-left text-xs">
          <caption className="text-muted-foreground pb-2 text-left text-xs">
            {meta.label} differences between the two manifests, ordered by subject
            identifier then by field. The ordering is fixed, so the same pair of manifests
            always produces this table in this order.
          </caption>
          <thead>
            <tr className="border-border border-b">
              <th scope="col" className="px-2 py-2 font-semibold">
                Subject
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                Field
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                Before
              </th>
              <th scope="col" className="px-2 py-2 font-semibold">
                After
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((difference) => (
              <tr
                key={`${difference.subjectId}-${difference.field}`}
                className="border-border border-b align-top"
              >
                <th scope="row" className="px-2 py-2 text-left font-mono font-medium">
                  {difference.subjectId}
                </th>
                <td className="px-2 py-2 font-mono">{difference.field}</td>
                <td className="max-w-[20rem] px-2 py-2 break-words">
                  {difference.before}
                </td>
                <td className="max-w-[20rem] px-2 py-2 break-words">
                  {difference.after}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
    </section>
  );
}

/**
 * The model's recorded revisions (`model-history/`), each a manifest that one
 * commit on `main` produced. Choosing two compares what this repository said
 * then; it says nothing new about the site.
 */
function RecordedRevisions({
  busy,
  onUse,
}: {
  busy: boolean;
  onUse: (side: Side, revision: ModelRevision) => void;
}) {
  const previous = MODEL_REVISIONS[LATEST_REVISION.revision - 2];
  const button =
    "border-border hover:bg-accent focus-visible:ring-ring rounded border px-2 py-1 text-xs focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50";
  return (
    <section aria-labelledby="revisions-heading" className="mt-8">
      <h2 id="revisions-heading" className="text-lg font-semibold">
        Recorded revisions
      </h2>
      <p className="text-muted-foreground mt-1 max-w-4xl text-sm leading-relaxed">
        Every change to what this model says, from the first manifest that digested each
        subject. Each file is the manifest that commit&rsquo;s own generator writes,
        reproducible byte for byte with{" "}
        <code className="font-mono text-xs">bun run model:verify</code>, and the build
        refuses a model that is not the latest of them.
        {previous === undefined
          ? null
          : ` The latest change is ${revisionLabel(LATEST_REVISION)}; compare it with the revision before.`}
      </p>
      <ScrollRegion
        label="Recorded model revisions"
        className="border-border mt-3 overflow-x-auto rounded-md border"
      >
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Recorded model revisions, oldest first, with their commit and date
          </caption>
          <thead className="bg-secondary/60 text-xs">
            <tr>
              <th scope="col" className="px-2 py-2">
                Revision
              </th>
              <th scope="col" className="px-2 py-2">
                Landed on main
              </th>
              <th scope="col" className="px-2 py-2">
                Commit
              </th>
              <th scope="col" className="px-2 py-2">
                Schema
              </th>
              <th scope="col" className="px-2 py-2">
                Use as
              </th>
            </tr>
          </thead>
          <tbody>
            {MODEL_REVISIONS.map((revision) => (
              <tr key={revision.revision} className="border-border border-t">
                <th scope="row" className="px-2 py-2 font-mono font-medium">
                  r{revision.revision}
                </th>
                <td className="px-2 py-2 font-mono text-xs">{revision.committedAt}</td>
                <td className="px-2 py-2">
                  <span className="font-mono text-xs">
                    {revision.commit.slice(0, 12)}
                  </span>{" "}
                  <span className="text-muted-foreground">{revision.title}</span>
                </td>
                <td className="px-2 py-2 font-mono text-xs">
                  {revision.manifestSchemaVersion}
                </td>
                <td className="px-2 py-2">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={busy}
                      className={button}
                      onClick={() => onUse("before", revision)}
                      aria-label={`Use r${revision.revision} as before`}
                    >
                      Before
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className={button}
                      onClick={() => onUse("after", revision)}
                      aria-label={`Use r${revision.revision} as after`}
                    >
                      After
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      {previous === undefined ? null : (
        <button
          type="button"
          disabled={busy}
          className="border-border bg-secondary hover:bg-accent focus-visible:ring-ring mt-3 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
          onClick={() => {
            onUse("before", previous);
            onUse("after", LATEST_REVISION);
          }}
        >
          Compare r{previous.revision} with r{LATEST_REVISION.revision}
        </button>
      )}
    </section>
  );
}

function download(filename: string, text: string, mime: string) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function CompareView() {
  const [before, setBefore] = useState<LoadedManifest | null>(null);
  const [after, setAfter] = useState<LoadedManifest | null>(null);
  const [beforeError, setBeforeError] = useState<string | null>(null);
  const [afterError, setAfterError] = useState<string | null>(null);
  // Loads in flight, counted: one finishing must not clear another's busy.
  const [pending, setPending] = useState(0);
  const busy = pending > 0;
  // The latest request per side. A load resolves into its side only while it
  // is still that side's latest, so a slow earlier choice never overwrites a
  // newer one.
  const requests = useRef<Record<Side, number>>({ before: 0, after: 0 });
  const bundledText = useRef<string | null>(null);

  useEffect(() => {
    document.title = "Model manifest comparison — Lop Nur Twin (public-source model)";
  }, []);

  const accept = useCallback((side: Side, text: string, label: string) => {
    const setLoaded = side === "before" ? setBefore : setAfter;
    const setError = side === "before" ? setBeforeError : setAfterError;
    const result = parseManifest(text);
    if (!result.ok) {
      setLoaded(null);
      setError(result.error);
      return;
    }
    setError(null);
    setLoaded({ manifest: result.manifest, label, warnings: result.warnings });
  }, []);

  const loadFile = useCallback(
    (side: Side, file: File) => {
      const setError = side === "before" ? setBeforeError : setAfterError;
      const ticket = ++requests.current[side];
      if (file.size > MAX_MANIFEST_BYTES) {
        setError(
          `"${file.name}" is ${file.size} bytes, over the ${MAX_MANIFEST_BYTES}-byte limit. It is refused without being read.`,
        );
        return;
      }
      file
        .text()
        .then((text) => {
          if (requests.current[side] === ticket) accept(side, text, file.name);
        })
        .catch(() => {
          if (requests.current[side] === ticket) setError("The file could not be read.");
        });
    },
    [accept],
  );

  const loadBundled = useCallback(
    (side: Side) => {
      const setError = side === "before" ? setBeforeError : setAfterError;
      const ticket = ++requests.current[side];
      const cached = bundledText.current;
      if (cached !== null) {
        accept(side, cached, MODEL_MANIFEST_PATH);
        return;
      }
      setPending((n) => n + 1);
      fetchManifestText()
        .then((text) => {
          bundledText.current = text;
          if (requests.current[side] === ticket) accept(side, text, MODEL_MANIFEST_PATH);
        })
        .catch((error: unknown) => {
          if (requests.current[side] !== ticket) return;
          setError(
            `This build's manifest could not be read (${
              error instanceof Error ? error.message : "unknown error"
            }). Run \`bun run manifest\` if you are on a dev server that has not generated it.`,
          );
        })
        .finally(() => {
          setPending((n) => n - 1);
        });
    },
    [accept],
  );

  const loadRecorded = useCallback(
    (side: Side, revision: ModelRevision) => {
      const setError = side === "before" ? setBeforeError : setAfterError;
      const ticket = ++requests.current[side];
      const load = recordedManifestLoader(revision);
      if (load === undefined) {
        setError(`Revision r${revision.revision}'s manifest is not part of this build.`);
        return;
      }
      setPending((n) => n + 1);
      load()
        .then((text) => {
          if (requests.current[side] === ticket)
            accept(side, text, `${revisionLabel(revision)} (recorded revision)`);
        })
        .catch(() => {
          if (requests.current[side] === ticket)
            setError(`Revision r${revision.revision}'s manifest could not be read.`);
        })
        .finally(() => setPending((n) => n - 1));
    },
    [accept],
  );

  // A link naming two revisions opens them; each side loads once per value.
  const search = Route.useSearch();
  useEffect(() => {
    for (const side of ["before", "after"] as const) {
      const parsed = parseRevisionValue(search[side], MODEL_REVISIONS.length);
      if (parsed === null) continue;
      const revision = MODEL_REVISIONS[parsed - 1];
      if (revision !== undefined) loadRecorded(side, revision);
    }
  }, [search, loadRecorded]);

  const diff = useMemo(
    () =>
      before === null || after === null
        ? null
        : diffManifests(before.manifest, after.manifest),
    [before, after],
  );

  return (
    <main className="bg-background text-foreground h-full overflow-y-auto">
      <a
        href="#comparison"
        className="bg-primary text-primary-foreground focus:ring-ring sr-only rounded px-4 py-2 text-sm font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:ring-2"
      >
        Skip to the comparison
      </a>

      <div className="mx-auto max-w-[100rem] px-4 py-8 sm:px-8">
        <header>
          <p className="text-muted-foreground font-mono text-[11px] tracking-[0.3em] uppercase">
            Unclassified · public sources only
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Model manifest comparison
          </h1>
          <p className="text-muted-foreground mt-3 max-w-4xl text-sm leading-relaxed">
            A release manifest states what one build of this model contains: its geometry
            hash, its evidence-ledger hash, a digest per modeled subject, and what the
            model does not know. Comparing two of them answers a question a single
            manifest cannot &mdash;{" "}
            <strong className="text-foreground">
              what changed, and does it need re-reviewing?
            </strong>{" "}
            Differences are grouped so a build that only reworded a description is visibly
            not the same event as one that moved a footprint.
          </p>
          <p className="text-muted-foreground mt-3 max-w-4xl text-sm leading-relaxed">
            This page loads nothing from a third party. Either side can be a recorded
            revision of this model, the manifest this build serves from the same origin,
            or a file you choose from your own machine. There is no field for a remote
            URL.
          </p>
          <nav aria-label="Views of this model" className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/analysis"
              className="border-border bg-secondary text-secondary-foreground hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Table2 className="size-4" aria-hidden="true" />
              Accessible analysis view
            </Link>
            <Link
              to="/"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Globe2 className="size-4" aria-hidden="true" />
              3D analytical twin
            </Link>
            <a
              href={MODEL_MANIFEST_PATH}
              download
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Download className="size-4" aria-hidden="true" />
              Download this build&rsquo;s manifest
            </a>
            <Link
              to="/play"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Crosshair className="size-4" aria-hidden="true" />
              Blacksite &mdash; illustrative simulation, not analysis
            </Link>
            <Link
              to="/guide"
              className="border-border hover:bg-accent focus-visible:ring-ring inline-flex items-center rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              Field guide
            </Link>
          </nav>
        </header>

        <RecordedRevisions busy={busy} onUse={loadRecorded} />

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <ManifestSlot
            side="before"
            heading="Before (baseline)"
            loaded={before}
            error={beforeError}
            busy={busy}
            onFile={(file) => loadFile("before", file)}
            onLoadBundled={() => loadBundled("before")}
          />
          <ManifestSlot
            side="after"
            heading="After (comparison)"
            loaded={after}
            error={afterError}
            busy={busy}
            onFile={(file) => loadFile("after", file)}
            onLoadBundled={() => loadBundled("after")}
          />
        </div>

        <section aria-labelledby="comparison-heading" className="mt-10">
          <h2 id="comparison-heading" className="text-lg font-semibold">
            Comparison
          </h2>
          <div id="comparison" tabIndex={-1}>
            {diff === null ? (
              <p role="status" className="text-muted-foreground mt-2 text-sm">
                Load a manifest into both slots to compare them &mdash; two recorded
                revisions above, this build&rsquo;s own, or a file. CI also publishes the
                manifest as an artifact on every run.
              </p>
            ) : (
              <>
                <p role="status" className="mt-2 text-sm">
                  {diff.empty
                    ? "No differences in shared manifest fields. This is not evidence of identical builds."
                    : `${diff.differences.length} difference${
                        diff.differences.length === 1 ? "" : "s"
                      } across ${diff.categoriesTouched.length} categor${
                        diff.categoriesTouched.length === 1 ? "y" : "ies"
                      }: ${diff.categoriesTouched
                        .map((category) => CHANGE_CATEGORY_META[category].label)
                        .join(", ")}.`}
                </p>
                {diff.empty ? (
                  <button
                    type="button"
                    onClick={() =>
                      document.getElementById("not-covered-heading")?.focus()
                    }
                    className="border-border hover:bg-accent focus-visible:ring-ring mt-2 rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    Review comparison limits
                  </button>
                ) : null}
                {diff.addedSubjectIds.length > 0 || diff.removedSubjectIds.length > 0 ? (
                  <p className="text-muted-foreground mt-1 text-sm">
                    {diff.addedSubjectIds.length} subject
                    {diff.addedSubjectIds.length === 1 ? "" : "s"} added,{" "}
                    {diff.removedSubjectIds.length} removed.
                  </p>
                ) : null}

                {diff.categoriesTouched.length > 1 ? (
                  <nav aria-label="Jump to change category" className="mt-3">
                    <p className="text-muted-foreground text-xs">Jump to a category</p>
                    <ul className="mt-1 flex flex-wrap gap-2">
                      {diff.categoriesTouched.map((category) => (
                        <li key={category}>
                          <button
                            type="button"
                            onClick={() =>
                              document.getElementById(`category-${category}`)?.focus()
                            }
                            className="border-border hover:bg-accent focus-visible:ring-ring rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                          >
                            {CHANGE_CATEGORY_META[category].label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </nav>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      download(
                        "manifest-diff.json",
                        `${JSON.stringify(diff, null, 2)}\n`,
                        "application/json",
                      )
                    }
                    className="border-border hover:bg-accent focus-visible:ring-ring rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      download("manifest-diff.csv", diffToCsv(diff), "text/csv")
                    }
                    className="border-border hover:bg-accent focus-visible:ring-ring rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      download(
                        "manifest-diff.md",
                        diffToMarkdown(diff, before!.manifest, after!.manifest),
                        "text/markdown",
                      )
                    }
                    className="border-border hover:bg-accent focus-visible:ring-ring rounded-md border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                  >
                    Export Markdown
                  </button>
                </div>

                {CHANGE_CATEGORIES.map((category) => (
                  <DifferenceTable key={category} diff={diff} category={category} />
                ))}

                <section aria-labelledby="not-covered-heading" className="mt-10">
                  <h3
                    id="not-covered-heading"
                    tabIndex={-1}
                    className="text-base font-semibold focus-visible:outline focus-visible:outline-2"
                  >
                    What this comparison cannot see
                  </h3>
                  <p className="text-muted-foreground mt-1 max-w-3xl text-sm leading-relaxed">
                    An empty diff means the manifests agree, not that the builds are
                    identical. These are outside the manifest by design:
                  </p>
                  <ul className="mt-3 grid gap-2 md:grid-cols-2">
                    {diff.notCovered.map((item) => (
                      <li
                        key={item}
                        className="border-border bg-card/40 rounded border px-3 py-2 text-xs leading-relaxed"
                      >
                        {item}
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            )}
          </div>
        </section>

        <footer className="border-border text-muted-foreground mt-12 border-t pt-6 text-xs leading-relaxed">
          <p>
            Lop Nur Twin · unclassified public-source research prototype · not
            government-certified, not FedRAMP authorized, not CMMC certified, and not
            approved for classified or controlled unclassified information. This page
            compares two statements about model content; it does not validate either model
            against the real world.
          </p>
        </footer>
      </div>
    </main>
  );
}
