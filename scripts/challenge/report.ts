import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { digest, parseAnswers, score, type Suite } from "./bench.js";
import { screenAnswers } from "./screen.js";

function inlineHash(template: string, tag: string) {
  const start = "<" + tag + ">";
  const i = template.indexOf(start);
  const j = template.indexOf("</" + tag + ">", i);
  if (i === -1 || j < i) throw new Error("Missing report " + tag);
  return (
    "sha256-" +
    createHash("sha256")
      .update(template.slice(i + start.length, j))
      .digest("base64")
  );
}

/** Separate post-processing output. The original receipt and CLI exit code
 * always use unmodified answers, including missing and unsupported answers. */
export function explore(
  suite: Suite,
  input: string,
  original: ReturnType<typeof score>,
  receipt: { subject: string; origin: string; input_sha256: string },
) {
  const filtered = screenAnswers(suite.tasks, parseAnswers(suite.tasks, input));
  const checked = score(suite, filtered.csv);
  const rows = original.cases.map((row, i) => ({
    ...row,
    task: suite.tasks.cases[i]!,
    screened: filtered.rows[i]!,
    after: checked.cases[i]!.result,
  }));
  const screening = {
    schema: "twin.citation-screen/v1",
    subject: receipt.subject,
    origin: receipt.origin,
    suite_sha256: suite.settings.suite_sha256,
    input_sha256: receipt.input_sha256,
    screened_sha256: digest(filtered.csv),
    metrics: checked.metrics,
    rows: filtered.rows,
  };
  const data = {
    subject: receipt.subject,
    origin: receipt.origin,
    suite: suite.settings.suite_sha256,
    source: receipt.input_sha256,
    screened: screening.screened_sha256,
    metrics: original.metrics,
    after: checked.metrics,
    rows,
  };
  const template = readFileSync(
    new URL("./report.html", import.meta.url),
    "utf8",
  ).replace(/\r\n?/g, "\n");
  const placeholder = /\/\*RESULTS\*\/\s*null/g;
  if (template.match(placeholder)?.length !== 1)
    throw new Error("Expected one report marker");
  const text = template.replace(placeholder, () =>
    JSON.stringify(data).replaceAll("<", "\\u003c"),
  );
  const html = text
    .replace("STYLE_HASH", inlineHash(text, "style"))
    .replace("SCRIPT_HASH", inlineHash(text, "script"));
  return { html, screening, csv: filtered.csv };
}
