/**
 * Record revised papers over the imported R.A.I.N. corpus.
 *
 * `src/rain/data/corpus.json` is what `scripts/import-rain-source.ts` took from
 * james_library, and old meetings, citations and evidence are checked against
 * it, so it is never rewritten here. A revised paper its author supplied as a
 * PDF is recorded beside it, in `src/rain/data/revisions.json`, with the entry
 * it takes the place of; `src/rain/currentCorpus.ts` reads the two together.
 *
 *   node scripts/run-ts.mjs scripts/import-rain-revisions.ts --from <directory>
 *
 * The directory holds, for each entry of `REVISIONS`, the PDF (`<key>.pdf`) and
 * its reading copy (`<key>.md`), and for each entry of `UNMATCHED` the PDF. A PDF
 * whose bytes are not the ones named below is refused: everything stated about a
 * document here was read from exactly those bytes. PDFs are not committed; the
 * reading copy is, and it is described as a reading copy, never as the text of
 * another source file. Hashes, sizes, fingerprints and the time are computed.
 *
 * The output holds no array of strings, so its JSON is already the formatter's.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  corpusFingerprint,
  discoverCorpus,
  hashCorpusDocuments,
  isCorpusPath,
} from "../src/rain/corpus.ts";
import snapshot from "../src/rain/data/corpus.json" with { type: "json" };

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(REPO, "src", "rain", "data", "revisions.json");

const METHOD =
  "Reading copy made from the PDF: its text layer was read by glyph position, and displayed equations and tables were transcribed from the rendered pages. It is not the verbatim text of any other source file; the PDF named here is the authority.";
const LIMITS =
  "Figures are not reproduced; their captions are, and text inside a figure is left out. Running heads, page numbers and repeated table headers are left out. Line-end hyphens are resolved, and figures and tables stand after the paragraph they interrupted. Displayed equations are LaTeX between $$; inline subscripts and superscripts are written _{} and ^{}. Text is Unicode NFC.";

const REVISIONS = [
  {
    key: "location",
    path: "Location is a Dynamic Variable.md",
    replaces: "Location is a Dynamic Variable.md",
    title: "Location Is a Dynamic Variable: Frequency, localization and testable limits",
    author: "Christopher Woodyard",
    status: "author-revision",
    declaredVersion: "Manuscript synthesis, 28 December 2026",
    label:
      "Author-supplied revision, “Manuscript synthesis, 28 December 2026”; it contains an appendix and a source note the paper itself marks as working. Publication status not stated.",
    pdf: {
      filename: "Location_revised_preprint_1.pdf",
      sha256: "807f7f8c535712dd6bae4a52b80bb16a30bd74dd0d7c60999e618f31c6e0266a",
      pages: 12,
      createdAt: "2026-12-28T02:18:01Z",
    },
    limits: LIMITS,
  },
  {
    key: "plasma",
    path: "Integrated Plasma Confinement.md",
    replaces: "Integrated Plasma Confinement.md",
    title:
      "Integrated Plasma Confinement and Electromagnetic Energy Harvesting System: A Critical Synthesis of the Woodyard Disclosure",
    author: null,
    status: "review-draft",
    declaredVersion: "Review draft, revision 5, December 27, 2026",
    label:
      "Review draft, revision 5, December 27, 2026: a critical synthesis of the disclosure it takes the place of, not a new edition of that disclosure. The document names no author of the synthesis.",
    pdf: {
      filename: "Plasma_Harvesting_Critical_Synthesis_Revision_5.pdf",
      sha256: "7c016f987411c4f4ea903a5bb8110e25e0fe0e04e2016de168e99305ceeb0bcf",
      pages: 30,
      createdAt: "2026-12-28T03:06:10Z",
    },
    limits: LIMITS,
  },
  {
    key: "drr",
    path: "Dynamic Resonance Rooting.md",
    replaces: "Dynamic Resonance Rooting.md",
    title:
      "Dynamic Resonance Rooting: Calibrated Resonance and Lead–Lag Diagnostics for Complex Adaptive Systems",
    author: "Christopher Woodyard",
    status: "author-revision",
    declaredVersion: "Revision date: December 23, 2026",
    label:
      "Author-supplied revision dated December 23, 2026; its filename calls it a draft compile. Publication status not stated.",
    pdf: {
      filename: "DRR_draft_compile_2026-12-24_0056.pdf",
      sha256: "8ac342aec214ee6d2098229d5b6976e3709a366dbebfbc09b68ac815c1843cc8",
      pages: 15,
      createdAt: "2026-12-24T00:55:56Z",
    },
    limits:
      LIMITS +
      " Two-level column heads in the tables are written out in full in each column, and Figure 1's box text is left out.",
  },
  {
    key: "rrs",
    path: "Recursive Resonance Stabilization (working candidate).md",
    replaces: "Recursive Resonance Stabilization.md",
    title:
      "Recursive Resonance Stabilization: A Fractal-Inspired Framework for Multiscale Coherence in Adaptive Intelligence Systems",
    author: "Christopher Woodyard",
    status: "working-candidate",
    declaredVersion: "REVISED MANUSCRIPT — PUBLICATION CANDIDATE",
    label:
      "WORKING CANDIDATE, NOT A PUBLISHED REVISION. The manuscript states: “Model-derived text; source and mathematical checks are incomplete. Historical simulations and clinical claims remain unverified.”",
    pdf: {
      filename: "RRS_candidate___final_checks_2026_12_24_1.pdf",
      sha256: "337fad138a3f3f8bb0e74ef65974b243063e338fdb03049c4dbcd6d8a8eef3dd",
      pages: 32,
      createdAt: "2026-12-24T02:19:09Z",
    },
    limits:
      LIMITS +
      " The two archived figures on pages 22 and 23 carry hidden text of the February 2026 manuscript that is not visible on the page; it is left out.",
  },
] as const;

const UNMATCHED = [
  {
    key: "spatial",
    title: "Field-Modulated Spatial Localization as a Dynamical Variable",
    reason:
      "No corpus entry has this title or this content. Temporal Re-Localization via Scalar Resonance is a different paper. Nothing was replaced and nothing was added.",
    pdf: {
      filename: "spatial_localization_final.pdf",
      sha256: "0d99dfc1b6a413bbe93a6395f59fd742c8ec3227a70cb0b78c85e421ecafb6ca",
      pages: 16,
      createdAt: "2026-12-28T03:31:45Z",
    },
  },
] as const;

const sha256 = (data: Buffer | string) => createHash("sha256").update(data).digest("hex");
const args = process.argv.slice(2).filter((a) => !a.endsWith("import-rain-revisions.ts"));
if (args.length !== 2 || args[0] !== "--from") {
  console.error("usage: import-rain-revisions.ts --from <directory>");
  process.exit(2);
}
const from = resolve(args[1]!);

/** The PDF's record, once its bytes are the ones the description was read from. */
function pdfOf(entry: {
  key: string;
  pdf: { filename: string; sha256: string; pages: number; createdAt: string };
}) {
  const bytes = readFileSync(join(from, entry.key + ".pdf"));
  if (sha256(bytes) !== entry.pdf.sha256)
    throw new Error(`${entry.key}.pdf is not the document described here`);
  return { ...entry.pdf, bytes: bytes.length };
}

const files = REVISIONS.map((entry) => {
  const old = snapshot.files.find((f) => f.path === entry.replaces);
  if (!old) throw new Error("the imported corpus has no " + entry.replaces);
  if (!isCorpusPath(entry.path)) throw new Error("not a paper's path: " + entry.path);
  const text = readFileSync(join(from, entry.key + ".md"), "utf8").normalize("NFC");
  return {
    path: entry.path,
    replaces: { path: old.path, sha256: old.sha256 },
    title: entry.title,
    author: entry.author,
    status: entry.status,
    declaredVersion: entry.declaredVersion,
    label: entry.label,
    pdf: pdfOf(entry),
    method: METHOD,
    limits: entry.limits,
    sha256: sha256(text),
    bytes: Buffer.byteLength(text, "utf8"),
    text,
  };
});
const replaced = new Set<string>(files.map((f) => f.replaces.path));
const fingerprint = (docs: readonly { path: string; text: string }[]) =>
  corpusFingerprint(hashCorpusDocuments(discoverCorpus(docs)));
const output = {
  schema: "rain-corpus-revisions/v1",
  recordedAt: new Date().toISOString(),
  importer: "scripts/import-rain-revisions.ts",
  importedFingerprintSha256: fingerprint(snapshot.files),
  currentFingerprintSha256: fingerprint([
    ...snapshot.files.filter((f) => !replaced.has(f.path)),
    ...files,
  ]),
  files,
  unmatched: UNMATCHED.map(({ title, reason, ...entry }) => ({
    title,
    reason,
    pdf: pdfOf({ ...entry }),
  })),
};
writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + "\n", "utf8");
console.log(
  `recorded ${files.length} revisions; corpus ${output.importedFingerprintSha256.slice(0, 12)} -> ${output.currentFingerprintSha256.slice(0, 12)}`,
);
