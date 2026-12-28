/**
 * The corpus R.A.I.N. reads now, and the ones it read before.
 *
 * `data/corpus.json` is the import from james_library: meetings, citations and
 * evidence recorded over it stay checkable against it, so it never changes when
 * a paper is revised. `data/revisions.json` holds the papers that take the place
 * of its entries, each with the PDF it was read from and the entry it replaces
 * (`scripts/import-rain-revisions.ts`). The current corpus is the import with
 * those entries replaced; every other paper is the import's, byte for byte.
 *
 * Server only: the browser never holds a paper.
 */
import { discoverCorpus, type CorpusDocument } from "./corpus.js";
import imported from "./data/corpus.json" with { type: "json" };
import revisions from "./data/revisions.json" with { type: "json" };

export type CorpusRevision = Omit<(typeof revisions.files)[number], "text">;

/** One version of one paper. `revision` is null for a paper as it was imported. */
export interface CorpusEntry extends CorpusDocument {
  sha256: string;
  revision: CorpusRevision | null;
}

const importedEntries: CorpusEntry[] = imported.files.map(({ path, sha256, text }) => ({
  path,
  sha256,
  text,
  revision: null,
}));

/** The import with each revised entry replaced. A revision of anything else is refused. */
export function applyRevisions(
  base: readonly CorpusEntry[],
  revised: readonly (typeof revisions.files)[number][],
): CorpusEntry[] {
  const current = new Map(base.map((entry) => [entry.path, entry]));
  for (const { text, ...revision } of revised) {
    const { path, sha256 } = revision.replaces;
    if (current.get(path)?.sha256 !== sha256)
      throw new Error("a revision replaces a paper the corpus does not hold: " + path);
    current.delete(path);
    if (current.has(revision.path))
      throw new Error("a revision takes another paper's path: " + revision.path);
    current.set(revision.path, {
      path: revision.path,
      sha256: revision.sha256,
      text,
      revision,
    });
  }
  return discoverCorpus([...current.values()]);
}

const currentEntries = applyRevisions(importedEntries, revisions.files);
const currentHashes = new Set(currentEntries.map((entry) => entry.sha256));
const plain = ({ path, text }: CorpusEntry): CorpusDocument => ({ path, text });

/** The papers in use, in corpus order. */
export const corpusEntries = (): readonly CorpusEntry[] => currentEntries;
/** The imported papers a revision has taken the place of. */
export const supersededEntries = (): CorpusEntry[] =>
  importedEntries.filter((entry) => !currentHashes.has(entry.sha256));
/** The papers in use, as the meeting engines and the quote verifier read them. */
export const corpusDocuments = (): CorpusDocument[] => currentEntries.map(plain);

/**
 * The papers behind a corpus fingerprint a recording names, or null when this
 * repository holds no such corpus. A quote is checked against the corpus it was
 * drawn from, never against the one in use since.
 */
export function corpusDocumentsAt(fingerprint: string): CorpusDocument[] | null {
  if (fingerprint === revisions.currentFingerprintSha256) return corpusDocuments();
  if (fingerprint === revisions.importedFingerprintSha256)
    return discoverCorpus(importedEntries).map(plain);
  return null;
}
