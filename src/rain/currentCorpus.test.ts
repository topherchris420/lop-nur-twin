import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import demo from "../bethesda/rain/fixtures/demo-meeting.json" with { type: "json" };
import {
  corpusFingerprint,
  documentMap,
  hashCorpusDocuments,
  isCorpusPath,
  verifyQuoteAt,
} from "./corpus.js";
import {
  applyRevisions,
  corpusDocuments,
  corpusDocumentsAt,
  corpusEntries,
  supersededEntries,
} from "./currentCorpus.js";
import imported from "./data/corpus.json" with { type: "json" };
import revisions from "./data/revisions.json" with { type: "json" };
import source from "./data/source.json" with { type: "json" };
import {
  buildOfflineMeeting,
  loadCorpus,
  quotesOf,
  verifyMeetingQuotes,
} from "./meeting/offline.js";
import { offlineMeetingRecord } from "./meeting/record.js";
import { corpusContext, corpusSourceManifest } from "./research/knowledge.js";
import { buildScientificKnowledge } from "./research/scientificKnowledge.js";

/**
 * Four papers were revised; what was recorded over the import still has to
 * verify against the import, and every other paper has to be the import's.
 */
const sha = (text: string | Buffer) => createHash("sha256").update(text).digest("hex");
const IMPORTED = "054dbede81142484221121055c5fb9dfd2a5a5d23591d7a3d95f63c5a293417a";
const CANDIDATE = "Recursive Resonance Stabilization (working candidate).md";
const REPLACED: Record<string, string> = {
  "Dynamic Resonance Rooting.md":
    "f34bf5c23db820e84ea959169ead030c1e0cd2c92a40b7c1e587eb1ebb2facd6",
  "Integrated Plasma Confinement.md":
    "903638bf475060869b48625f681458ce9a14598503c2ef89bd4549ad247452c2",
  "Location is a Dynamic Variable.md":
    "295a4101ffeab4ea9adbbd033708d0153832c28b95d481dcb25cf9dd933e0b1e",
  "Recursive Resonance Stabilization.md":
    "53a377fc637766a18b4ab2ed07ed547cc568403a1f711e040766269d4ca9d1ef",
};
/** The PDFs the author supplied; anything recorded from other bytes is a new revision. */
const PDFS: Record<string, string> = {
  "Dynamic Resonance Rooting.md":
    "8ac342aec214ee6d2098229d5b6976e3709a366dbebfbc09b68ac815c1843cc8",
  "Integrated Plasma Confinement.md":
    "7c016f987411c4f4ea903a5bb8110e25e0fe0e04e2016de168e99305ceeb0bcf",
  "Location is a Dynamic Variable.md":
    "807f7f8c535712dd6bae4a52b80bb16a30bd74dd0d7c60999e618f31c6e0266a",
  [CANDIDATE]: "337fad138a3f3f8bb0e74ef65974b243063e338fdb03049c4dbcd6d8a8eef3dd",
};
const idOf = (hash: string) => "P-" + hash.slice(0, 20);

describe("revised papers over the imported corpus", () => {
  it("keeps the import and its manifest byte for byte", () => {
    const read = (name: string) => readFileSync(join(__dirname, "data", name));
    expect(sha(read("corpus.json"))).toBe(
      "231661fe65be2dfec78ecd73e92310b5fc4c42d13174e6ccbbb5c88b550dee5a",
    );
    expect(sha(read("source.json"))).toBe(
      "b25eaa3f0d2eae7439c0704d0bcd606efe270fb28997d8a8d3b99d9bf6ab1347",
    );
    expect(revisions.importedFingerprintSha256).toBe(IMPORTED);
    expect(source.corpus.fingerprintSha256).toBe(IMPORTED);
  });

  it("names, for each revision, the exact text, PDF and entry it replaces", () => {
    expect(
      Object.fromEntries(
        revisions.files.map((f) => [f.replaces.path, f.replaces.sha256]),
      ),
    ).toEqual(REPLACED);
    expect(
      Object.fromEntries(revisions.files.map((f) => [f.path, f.pdf.sha256])),
    ).toEqual(PDFS);
    for (const f of revisions.files) {
      expect(sha(f.text), f.path).toBe(f.sha256);
      expect(Buffer.byteLength(f.text, "utf8"), f.path).toBe(f.bytes);
      expect(isCorpusPath(f.path), f.path).toBe(true);
      expect(f.text.normalize("NFC") === f.text, f.path).toBe(true);
      expect(f.method).toContain("not the verbatim text of any other source file");
      expect(f.sha256).not.toBe(f.pdf.sha256);
    }
    expect(Number.isNaN(Date.parse(revisions.recordedAt))).toBe(false);
  });

  it("keeps displayed equations delimited, tables rectangular and extraction debris out", () => {
    for (const f of revisions.files) {
      expect((f.text.match(/\$\$/g) ?? []).length % 2, f.path).toBe(0);
      // Private-use and replacement characters, spacing accents left beside their letter.
      expect(/[\uFE00-\uFE0F\uE000-\uF8FF\uFFFD\u02C6\u02DC]/.test(f.text), f.path).toBe(
        false,
      );
      const lines = f.text.split("\n");
      lines.forEach((line, i) => {
        if (!/^\| --- /.test(line)) return;
        const width = line.split("|").length;
        for (let row = i - 1; lines[row]?.startsWith("|"); row++)
          expect(lines[row]!.split(/(?<!\\)\|/).length, `${f.path}:${row + 1}`).toBe(
            width,
          );
      });
    }
  });

  it("replaces those four and leaves the other thirteen papers as imported", () => {
    const current = corpusEntries();
    expect(current).toHaveLength(imported.files.length);
    const untouched = imported.files.filter((f) => !(f.path in REPLACED));
    expect(untouched).toHaveLength(13);
    for (const f of untouched)
      expect(current.find((e) => e.path === f.path)).toEqual({
        path: f.path,
        sha256: f.sha256,
        text: f.text,
        revision: null,
      });
    // The DRR revision is of the paper with that title, not of the friction-mechanism one.
    expect(
      current.find((e) => e.path === "Dynamic Resonance Rooting (Friction Mechanism).md")
        ?.revision,
    ).toBeNull();
    expect(
      supersededEntries()
        .map((e) => e.path)
        .sort(),
    ).toEqual(Object.keys(REPLACED).sort());
    const paths = current.map((e) => e.path);
    expect(paths).toEqual([...paths].sort());
  });

  it("gives each corpus its own fingerprint and finds each by it", () => {
    const at = (fingerprint: string) =>
      corpusFingerprint(hashCorpusDocuments(corpusDocumentsAt(fingerprint)!));
    expect(revisions.currentFingerprintSha256).not.toBe(IMPORTED);
    expect(at(IMPORTED)).toBe(IMPORTED);
    expect(at(revisions.currentFingerprintSha256)).toBe(
      revisions.currentFingerprintSha256,
    );
    expect(corpusDocumentsAt("0".repeat(64))).toBeNull();
  });

  it("refuses a revision of a paper the corpus does not hold", () => {
    const base = imported.files.map(({ path, sha256, text }) => ({
      path,
      sha256,
      text,
      revision: null,
    }));
    const first = revisions.files[0]!;
    expect(() =>
      applyRevisions(base, [
        { ...first, replaces: { ...first.replaces, sha256: "0".repeat(64) } },
      ]),
    ).toThrow(/does not hold/);
    expect(() => applyRevisions(base, [first, first])).toThrow(/does not hold/);
    expect(() =>
      applyRevisions(base, [{ ...first, path: "Guarino Industries LLC.md" }]),
    ).toThrow(/another paper's path/);
  });

  it("reports the attachment that matched no entry, and adds nothing for it", () => {
    expect(revisions.unmatched.map((u) => [u.title, u.pdf.sha256])).toEqual([
      [
        "Field-Modulated Spatial Localization as a Dynamical Variable",
        "0d99dfc1b6a413bbe93a6395f59fd742c8ec3227a70cb0b78c85e421ecafb6ca",
      ],
    ]);
    expect(corpusEntries().some((e) => /spatial localization/i.test(e.path))).toBe(false);
  });
});

describe("recordings made before the revisions", () => {
  it("replays the DEMO meeting over the corpus it names", () => {
    const docs = corpusDocumentsAt(demo.audit.corpus_sha256)!;
    const replay = offlineMeetingRecord(
      buildOfflineMeeting(demo.question, docs),
      docs,
      demo.request_id,
      demo.rain,
      demo.produced_at,
    );
    expect(replay.meeting_id).toBe(demo.meeting_id);
    expect(replay.audit).toEqual(demo.audit);
  });

  it("still finds a quote from a replaced paper, at its span, in the corpus it came from", () => {
    const before = documentMap(corpusDocumentsAt(IMPORTED)!);
    const now = documentMap(corpusDocuments());
    for (const old of supersededEntries()) {
      const quote = loadCorpus([old]).sentences.find(
        (s) => ![...now.values()].some((text) => text.includes(s.text)),
      )!.text;
      const match = verifyQuoteAt(before, old.path, quote)!;
      expect(old.text.slice(match.spanStart, match.spanEnd).replace(/\s+/g, " ")).toBe(
        quote,
      );
      expect(verifyQuoteAt(now, old.path, quote), old.path).toBeNull();
    }
  });

  it("answers an id approved before a revision with the packet it always gave", () => {
    for (const old of supersededEntries()) {
      const [packet, ...rest] = corpusContext("resonance", 1, [idOf(old.sha256)]);
      expect(rest).toEqual([]);
      expect(packet).toMatchObject({
        id: idOf(old.sha256),
        sha256: old.sha256,
        title: old.path.replace(/\.md$/, ""),
        locator: `${source.repositoryUrl}/blob/${source.commit}/papers/${encodeURIComponent(old.path)}`,
        retrieved_at: source.importedAt,
        authors: ["Christopher Woodyard"],
      });
      expect(packet!.reading_scope).toMatch(
        /^Pinned author-supplied manuscript excerpt; character range \d+–\d+\. Not independent validation\.$/,
      );
    }
  });
});

describe("the revised papers in use", () => {
  it("never offers a replaced version for a new question", () => {
    const old = new Set(supersededEntries().map((e) => idOf(e.sha256)));
    const ids = corpusSourceManifest().sources.map((s) => s.id);
    expect(ids).toHaveLength(17);
    expect(ids.some((id) => old.has(id))).toBe(false);
    for (const question of ["resonance", "plasma confinement", "location frequency"])
      expect(corpusContext(question, 6).some((s) => old.has(s.id))).toBe(false);
  });

  it("cites a revision by its PDF, not by a james_library commit that never held it", () => {
    for (const f of revisions.files) {
      const [packet] = corpusContext("", 1, [idOf(f.sha256)]);
      expect(packet!.locator).toBe(
        `operator-supplied:${encodeURIComponent(f.pdf.filename)}#sha256=${f.pdf.sha256}`,
      );
      expect(packet!.retrieved_at).toBe(revisions.recordedAt);
      expect(packet!.reading_scope).toContain(f.label);
      expect(packet!.reading_scope).toContain("Not independent validation.");
      expect(packet!.authors).toEqual(f.author === null ? [] : [f.author]);
    }
    // The synthesis does not say who wrote it.
    expect(
      revisions.files.find((f) => f.path === "Integrated Plasma Confinement.md")?.author,
    ).toBeNull();
  });

  it("says RRS is a working candidate wherever it is cited", () => {
    const rrs = revisions.files.find((f) => f.path === CANDIDATE)!;
    expect(rrs.status).toBe("working-candidate");
    expect(rrs.label).toMatch(/^WORKING CANDIDATE, NOT A PUBLISHED REVISION\./);
    expect(
      rrs.text.startsWith(
        "**REVISED MANUSCRIPT — PUBLICATION CANDIDATE.**\n\nModel-derived text; source and mathematical checks are incomplete. Historical simulations and clinical claims remain unverified.\n",
      ),
    ).toBe(true);
    const [packet] = corpusContext("", 1, [idOf(rrs.sha256)]);
    expect(packet!.title).toBe("Recursive Resonance Stabilization (working candidate)");
    expect(packet!.reading_scope).toContain("NOT A PUBLISHED REVISION");
    const node = buildScientificKnowledge([]).nodes.find((n) => n.id === packet!.id)!;
    expect(node.label).toContain("(working candidate)");
    expect(node.status).toContain("NOT A PUBLISHED REVISION");
    const sentences = loadCorpus(corpusDocuments()).sentences.filter(
      (s) => s.source === CANDIDATE,
    );
    expect(sentences.length).toBeGreaterThan(0);
    expect(new Set(sentences.map((s) => s.title))).toEqual(new Set([packet!.title]));
  });

  it("holds a verified meeting over the current corpus", () => {
    const docs = corpusDocuments();
    for (const question of [
      null,
      "Does recursive resonance filtering converge to a fixed point?",
      "How is resonance depth calibrated against a null?",
    ]) {
      const meeting = buildOfflineMeeting(question, docs);
      expect(meeting.audit.corpusSha256).toBe(revisions.currentFingerprintSha256);
      expect(quotesOf(meeting).length).toBeGreaterThan(0);
      expect(verifyMeetingQuotes(meeting, docs).every(Boolean)).toBe(true);
    }
  });
});
