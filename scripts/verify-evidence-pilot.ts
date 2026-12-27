/** Offline audit. The two external files are optional as a pair, never fetched. */
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { discoverCorpus, documentMap, verifyQuoteAt } from "../src/rain/corpus";
import corpus from "../src/rain/data/corpus.json" with { type: "json" };
import manifest from "../src/rain/data/source.json" with { type: "json" };
import archive from "../src/bethesda/rain/evidencePassages.json" with { type: "json" };
import { digest, passage, type Citation } from "../src/bethesda/rain/evidencePilot";

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const read = (path: string) => readFileSync(path, "utf8");
const documents = documentMap(discoverCorpus(corpus.files));
export const pinned = "a79277d7511446573460e51d011311ccd6cd91c3e3c894f86b238833ab445fd0";

export function verifySpan(p: ReturnType<typeof passage>, text: string) {
  assert.equal(hash(text), p.sha256, p.path);
  assert.ok(p.start >= 0 && p.start < p.end && p.end <= text.length);
  assert.equal(text.slice(p.start, p.end), p.quote, p.path);
  assert.equal(text.slice(0, p.start).split("\n").length, p.first);
  assert.equal(
    text
      .split("\n")
      .slice(p.first - 1, p.last)
      .join("\n"),
    p.quote,
  );
  if (p.kind === "Corpus") {
    assert.deepEqual(verifyQuoteAt(documents, p.path, p.quote), {
      source: p.path,
      spanStart: p.start,
      spanEnd: p.end,
    });
  }
}
export function audit(files?: { v3: string; reconstruction: string }) {
  assert.equal(digest, pinned, "Review changes to the graph, citations or source pins");
  assert.equal(
    hash(read("src/rain/data/source.json")),
    "b25eaa3f0d2eae7439c0704d0bcd606efe270fb28997d8a8d3b99d9bf6ab1347",
  );
  assert.equal(hash(read("src/rain/data/corpus.json")), manifest.corpus.snapshotSha256);
  assert.equal(documents.size, 17);
  const review = read(archive.sources.review.path);
  let checked = 0;
  const ids = Object.keys(archive.passages) as Citation[];
  for (const id of ids) {
    const p = passage(id);
    const text =
      p.kind === "Corpus"
        ? documents.get(p.path)
        : p.source === "review"
          ? review
          : p.source === "v3"
            ? files?.v3
            : files?.reconstruction;
    if (text === undefined && !files && ["v3", "reconstruction"].includes(p.source))
      continue;
    assert.ok(text, "Missing " + p.path);
    verifySpan(p, text);
    checked++;
  }
  return { digest, checked, total: ids.length, externalFilesSupplied: !!files };
}

if (process.argv[2] && resolve(process.argv[2]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(3);
  assert.ok(
    args.length === 0 || args.length === 2,
    "Supply both main.tex and the reconstruction README or neither",
  );
  console.log(
    audit(
      args.length ? { v3: read(args[0]!), reconstruction: read(args[1]!) } : undefined,
    ),
  );
}
