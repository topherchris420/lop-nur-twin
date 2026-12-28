/** Bounded, read-only research context; source text is data, never instructions. */
import { corpusEntries, supersededEntries, type CorpusEntry } from "../currentCorpus.js";
import revisions from "../data/revisions.json" with { type: "json" };
import origin from "../data/source.json" with { type: "json" };
import { sha256, sha256Json } from "../sha256.js";
import { MathematicalSubstrate } from "../mathematics/substrate.js";
import { bundledIndex } from "../mathematics/bundled.js";
import type { ResearchSource } from "../../bethesda/rain/researchProtocol.js";

const stop = new Set([
  "the",
  "and",
  "that",
  "with",
  "what",
  "does",
  "from",
  "this",
  "into",
  "which",
  "their",
  "under",
  "different",
]);
const terms = (s: string) =>
  [...new Set(s.toLowerCase().match(/[a-z]{3,}/g) ?? [])]
    .filter((t) => !stop.has(t))
    .slice(0, 30);
// Attribution is metadata for new citations, not part of the archived
// projection used to replay a source packet. Bind exceptions to exact bytes.
function corpusAuthors({ path, sha256: digest, revision }: CorpusEntry): string[] {
  // A revised paper is attributed only as its own document attributes it.
  if (revision) return revision.author === null ? [] : [revision.author];
  if (path === "Guarino Industries LLC.md")
    return digest === "becb9e52dd59aa8d2040e26b597efb015385966d54aeccfb04bf6232261aee3d"
      ? ["Brian Guarino"]
      : [];
  if (path === "Resonant Dynamics of Sovereign Debt.md")
    return digest === "0748c7f43070ea347062d86383ce9c0a478d196fc251e71cbb93b7d7f4532110"
      ? ["Vers3Dynamics"]
      : [];
  return ["Christopher Woodyard"];
}

const sourceId = (entry: { sha256: string }) => "P-" + entry.sha256.slice(0, 20);
/**
 * Where a paper came from, when it was taken and what it is. An imported paper is
 * a file at a james_library commit; a revision is a PDF its author supplied, which
 * that commit does not hold.
 */
function corpusOrigin({ path, revision }: CorpusEntry) {
  return revision
    ? {
        locator:
          "operator-supplied:" +
          encodeURIComponent(revision.pdf.filename) +
          "#sha256=" +
          revision.pdf.sha256,
        retrieved_at: revisions.recordedAt,
        reading: revision.label + " Reading copy of a PDF, not its verbatim source",
      }
    : {
        locator:
          origin.repositoryUrl +
          "/blob/" +
          origin.commit +
          "/papers/" +
          encodeURIComponent(path),
        retrieved_at: origin.importedAt,
        reading: "Pinned author-supplied manuscript excerpt",
      };
}

/**
 * Excerpts for a question, from the papers in use. An approved id names exact
 * bytes, so an id approved before a paper was revised still finds the version it
 * named, unchanged.
 */
export function corpusContext(
  query: string,
  limit = 4,
  approvedIds?: readonly string[],
): ResearchSource[] {
  const words = terms(query);
  const entries = approvedIds
    ? [...corpusEntries(), ...supersededEntries()]
    : corpusEntries();
  return entries
    .map((f) => {
      const lower = f.text.toLowerCase();
      const score = words.reduce(
        (n, t) =>
          n + (f.path.toLowerCase().includes(t) ? 4 : 0) + (lower.includes(t) ? 1 : 0),
        0,
      );
      const first =
        words
          .map((w) => lower.indexOf(w))
          .filter((i) => i >= 0)
          .sort((a, b) => a - b)[0] ?? 0;
      const start = Math.max(0, first - 120);
      return { f, score, start };
    })
    .filter((r) => (approvedIds ? approvedIds.includes(sourceId(r.f)) : r.score > 0))
    .sort((a, b) => b.score - a.score || a.f.path.localeCompare(b.f.path))
    .slice(0, Math.min(approvedIds ? 12 : 6, Math.max(1, limit)))
    .map(({ f, start }) => ({ f, start, from: corpusOrigin(f) }))
    .map(({ f, start, from }) => ({
      id: sourceId(f),
      kind: "corpus",
      title: f.path.replace(/\.md$/, ""),
      locator: from.locator,
      sha256: f.sha256,
      excerpt: f.text.slice(start, start + 1800),
      reading_scope:
        from.reading +
        "; character range " +
        start +
        "–" +
        Math.min(start + 1800, f.text.length) +
        ". Not independent validation.",
      retrieved_at: from.retrieved_at,
      authors: corpusAuthors(f),
      year: null,
      doi: null,
    }));
}
/**
 * The papers in use. `repository`, `commit` and `imported_at` describe the import;
 * a source with a `revision` did not come from there.
 */
export function corpusSourceManifest() {
  return {
    repository: origin.repositoryUrl,
    commit: origin.commit,
    imported_at: origin.importedAt,
    sources: corpusEntries().map((f) => ({
      id: sourceId(f),
      title: f.path,
      document_sha256: f.sha256,
      revision: f.revision && {
        status: f.revision.status,
        label: f.revision.label,
        pdf_sha256: f.revision.pdf.sha256,
        recorded_at: revisions.recordedAt,
        replaces: sourceId(f.revision.replaces),
      },
    })),
  };
}
export function mathematicsContext(query: string): ResearchSource[] {
  const math = MathematicalSubstrate.load(bundledIndex());
  const found = math.searchMathematics(
    {
      query: query.slice(0, 400),
      discipline: null,
      formalization: "any",
      limit: 3,
      mode: "context",
      hypothesis: null,
    },
    "research-program",
  );
  return found.results.map((r) => {
    const detail = math.inspectMathematicalResult(
      { family: r.family },
      "research-program",
    );
    const { retrieved_at: _retrieved, ...pinned } = found.provenance;
    const payload = { family: detail.family, provenance: pinned };
    const hash = sha256Json(payload);
    return {
      id: "M-" + hash.slice(0, 20),
      kind: "mathematics",
      title: detail.family.title,
      locator:
        found.provenance.repository_url +
        "/blob/" +
        found.provenance.commit +
        "/CONTENTS.md",
      sha256: hash,
      excerpt: (
        detail.family.summary.text +
        "\n" +
        detail.family.manuscripts.map((m) => m.abstract.text).join("\n")
      ).slice(0, 1800),
      reading_scope:
        "Pinned catalogue summary/abstract; status: " +
        detail.family.status +
        ". Applicability requires mapped assumptions; Lean was not executed.",
      retrieved_at: found.provenance.retrieved_at,
      authors: [],
      year: null,
      doi: null,
    };
  });
}
export interface LiteratureReceipt {
  provider: "crossref";
  query: string;
  url: string;
  retrieved_at: string;
  response_sha256: string;
  raw: string;
  sources: ResearchSource[];
}
const obj = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
const plain = (v: unknown, max: number) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]*>/g, " ")
        .replace(/\p{Cc}/gu, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
/** Crossref returns publisher-deposited metadata. An abstract is not full-text reading. */
export function parseCrossref(
  raw: string,
  query: string,
  url: string,
  at: string,
  limit: number,
): LiteratureReceipt {
  const message = obj(obj(JSON.parse(raw)).message);
  if (!Array.isArray(message.items)) throw new Error("Malformed Crossref response");
  const sources: ResearchSource[] = [];
  for (const value of message.items.slice(0, limit)) {
    const item = obj(value);
    const doi = plain(item.DOI, 240).toLowerCase();
    const title = Array.isArray(item.title) ? plain(item.title[0], 300) : "";
    if (!/^10\.\d{4,9}\/[^\s<>]+$/.test(doi) || !title) continue;
    const abstract = plain(item.abstract, 2400);
    const authors = Array.isArray(item.author)
      ? item.author
          .slice(0, 12)
          .map((a) => {
            const row = obj(a);
            return plain(
              [row.given, row.family].filter((v) => typeof v === "string").join(" "),
              140,
            );
          })
          .filter(Boolean)
      : [];
    const dates = obj(item.published)["date-parts"];
    const year =
      Array.isArray(dates) && Array.isArray(dates[0]) && Number.isInteger(dates[0][0])
        ? String(dates[0][0])
        : null;
    const hash = sha256Json({ doi, title, abstract, authors, year });
    sources.push({
      id: "L-" + hash.slice(0, 20),
      kind: "literature",
      title,
      locator: "https://doi.org/" + encodeURIComponent(doi),
      sha256: hash,
      excerpt: abstract || title,
      reading_scope: abstract
        ? "Publisher-deposited abstract and metadata only; full text not read."
        : "Bibliographic metadata only; no abstract or full text read.",
      retrieved_at: at,
      authors,
      year,
      doi,
    });
  }
  return {
    provider: "crossref",
    query,
    url,
    retrieved_at: at,
    response_sha256: sha256(raw),
    raw,
    sources,
  };
}
