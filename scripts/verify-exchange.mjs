/** Read trusted local snapshots only. A match checks bytes, not Git ancestry. */
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";

function documentBytes(root, repo, path) {
  if (typeof repo !== "string" || typeof path !== "string")
    throw new Error("Missing path");
  const parts = [repo, ...path.split("/")];
  let file = root;
  for (const [i, part] of parts.entries()) {
    if (
      !/^[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(part) ||
      part.endsWith(".") ||
      /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i.test(part)
    )
      throw new Error("Unsafe source path");
    file = join(file, part);
    const stat = lstatSync(file);
    if (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())
      throw new Error("Expected ordinary directories and a regular file, without links");
  }
  return readFileSync(file);
}

function check(root, record) {
  const { repo, path, commit, quote, start, end, sha256 } = record;
  if (typeof commit !== "string" || !/^[a-f0-9]{40}$/.test(commit))
    throw new Error("Expected a full commit pin");
  const bytes = documentBytes(root, repo, path);
  if (createHash("sha256").update(bytes).digest("hex") !== sha256)
    throw new Error("File SHA-256 mismatch");
  // Preserve every byte inside the span, including CRs and leading whitespace.
  const lines = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })
    .decode(bytes)
    .split("\n");
  if (lines.at(-1) === "") lines.pop();
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 1 ||
    end < start ||
    end > lines.length ||
    typeof quote !== "string" ||
    !quote.trim() ||
    lines.slice(start - 1, end).join("\n") !== quote
  )
    throw new Error("Source lines do not match the quoted passage");
}

try {
  if (process.argv.length !== 3 || !process.argv[2])
    throw new Error("Usage: node scripts/verify-exchange.mjs <snapshot-directory>");
  const root = realpathSync(process.argv[2]);
  const manifest = new URL("../src/bethesda/rain/exchangeSources.json", import.meta.url);
  const records = JSON.parse(readFileSync(manifest, "utf8"));
  if (
    !records ||
    typeof records !== "object" ||
    Array.isArray(records) ||
    !Object.keys(records).length
  )
    throw new Error("Expected a nonempty Exchange source register");
  for (const [id, record] of Object.entries(records)) {
    try {
      check(root, record);
    } catch (error) {
      throw new Error(`${id}: ${error.message}`);
    }
  }
  console.log(
    `Matched ${Object.keys(records).length} Exchange passages and file digests.`,
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
