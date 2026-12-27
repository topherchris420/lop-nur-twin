/** Build a self-contained copy from the same components as the lab.
 * No Vite project config, env files, public directory, server or external scripts.
 * Supply a new file outside the checkout. */
import { createHash } from "node:crypto";
import { writeFileSync, realpathSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const [destination, option, file, ...rest] = process.argv.slice(2);
if (
  !destination?.endsWith(".html") ||
  (option !== undefined && (option !== "--scripted-summary" || !file)) ||
  rest.length
)
  throw new Error(
    "Use node tools/offline-observatory.mjs /private/observatory.html [--scripted-summary /private/summary.json]",
  );
const output = join(realpathSync(dirname(destination)), basename(destination));
if (!relative(root, output).startsWith(".." + sep))
  throw new Error("Choose a file outside the checkout");
let copy = null;
if (file) {
  // Never inject a raw file, reader packet, live comparison or free text.
  await import("../scripts/ts-hooks.mjs");
  const { checkedReport } = await import("../src/bethesda/rain/teamReport.ts");
  const { readBoundedRecord } = await import("../scripts/read-bounded-record.ts");
  try {
    const source = realpathSync(file);
    if (!relative(root, source).startsWith(".." + sep)) throw new Error();
    const text = readBoundedRecord(source);
    if (Buffer.byteLength(text) > 65536) throw new Error();
    copy = checkedReport(JSON.parse(text));
    if (copy.generation !== "scripted") throw new Error();
  } catch {
    throw new Error("Select a valid, private v3 scripted summary outside the checkout");
  }
}
const result = await build({
  root,
  configFile: false,
  envDir: false,
  publicDir: false,
  logLevel: "warn",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    __SCRIPTED_COPY__: JSON.stringify(copy),
  },
  build: {
    write: false,
    target: "es2022",
    lib: {
      entry: join(root, "tools/observatory-entry.mjs"),
      formats: ["iife"],
      name: "Observatory",
    },
    cssCodeSplit: false,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const assets = [result].flat().flatMap((r) => r.output);
const js = assets.find((x) => x.type === "chunk")?.code;
const css = assets.find((x) => x.fileName.endsWith(".css"))?.source;
if (!js || !css || assets.length !== 2 || /<\/style/i.test(css))
  throw new Error("Expected one script and one style sheet");
const code = js.replace(/<\/script/gi, "<\\/script");
const digest = createHash("sha256").update(code).digest("base64");
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>R.A.I.N. Observatory · Offline demonstration</title>
<style>
body{margin:0;background:#10373e;color:#fcfaf3;font:16px/1.5 Arial,sans-serif}
main{margin:28vh auto;width:min(80vw,32em);text-align:center}
main h1{font:normal 40px Georgia,serif}
main button{padding:12px;background:#f2bf59;border:none;font:inherit;color:#10373e;cursor:pointer}
${css}
</style></head><body><div id="studio"></div>
<noscript>Enable JavaScript to run this offline demonstration.</noscript>
<script>${code}</script></body></html>`;
writeFileSync(output, html, { flag: "wx", mode: 0o600 });
console.log("Wrote", output, Buffer.byteLength(html), "bytes");
