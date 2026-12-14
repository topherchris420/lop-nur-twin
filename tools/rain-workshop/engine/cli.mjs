// SPDX-License-Identifier: Apache-2.0
//
// node tools/rain-workshop/engine/cli.mjs <command>
//
//   invent [--seed N] [--generations N] [--replicates N]   full report (JSON)
//   write                 regenerate the committed results.json and README tables
//   verify                re-run the default search; fail unless results.json and
//                         the README's tables are reproduced exactly
//   explain <card.json>   validate a mechanism card and print what it says
//   try <card.json>       score a card on the development episodes only
//   observe               which fault families each set of sensors can see

import { constants } from "node:fs";
import { open, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { DEFAULTS, developmentSet, evaluate, report } from "./engine.mjs";
import { explain, measure, parseCard } from "./language.mjs";

const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const RESULTS = here("../../../docs/research/invention-engine/results.json");
const README = here("../../../docs/research/invention-engine/README.md");
const START = "<!-- invention-engine:tables:start (written by cli.mjs write) -->";
const END = "<!-- invention-engine:tables:end -->";

async function localJson(path) {
  const handle = await open(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const { size, mode } = await handle.stat();
    if ((mode & 0o170000) !== 0o100000 || size > 64_000) {
      throw new RangeError("Only regular JSON files up to 64,000 bytes are accepted");
    }
    const buffer = Buffer.alloc(size);
    const { bytesRead } = await handle.read(buffer, 0, size, 0);
    if (bytesRead !== size) throw new Error("File changed while reading");
    return JSON.parse(buffer.toString("utf8"));
  } finally {
    await handle.close();
  }
}

function options(args) {
  const out = {};
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, "");
    if (
      !["seed", "generations", "replicates"].includes(key) ||
      !/^\d{1,6}$/.test(args[i + 1] ?? "")
    ) {
      throw new Error("Options: --seed N, --generations N, --replicates N");
    }
    out[key] = Number(args[i + 1]);
  }
  return out;
}

const cell = (x) => (x === null || x === undefined ? "—" : String(x));
// Caught out of the faults the card's sensors could see; blind ones beside it.
const rate = (r) =>
  `${r.detections}/${r.faults}` +
  (r.blind ? ` · ${r.blind} invisible to its sensors` : "") +
  (r.lucky ? ` (${r.lucky} alarmed by luck)` : "");
const code = (formula) => `\`${formula.replaceAll("|", "\\|")}\``;
// Columns padded the way Prettier lays out a Markdown table, so a written
// README is already formatted (every character here is one column wide).
function table(head, rows) {
  const body = rows.map((r) => r.map(cell));
  const width = head.map((h, i) =>
    Math.max(3, h.length, ...body.map((r) => r[i].length)),
  );
  const line = (r) => `| ${r.map((c, i) => c.padEnd(width[i])).join(" | ")} |`;
  return [
    line(head),
    `| ${width.map((w) => "-".repeat(w)).join(" | ")} |`,
    ...body.map(line),
  ].join("\n");
}

// The README's numbers, rendered from the record so they cannot drift from it.
export function tables(r) {
  const prior = table(
    [
      "Prior instrument",
      "Brief",
      "Formula",
      "Held-out faults caught, of those its sensors can see",
      "False or early alarms",
      "Mean delay",
    ],
    r.priorArt.map((p) => [
      p.source,
      p.brief,
      code(p.formula),
      rate(p.heldOut),
      p.heldOut.falseOrEarly,
      p.heldOut.meanDelay,
    ]),
  );
  const useful = r.inventions.filter(
    (i) => !i.isPriorArt && i.kind !== "silent" && i.trainingFitness > 0,
  );
  const inventions = table(
    [
      "Niche (sensors · speed)",
      "Invention",
      "Kind (share of development first alarms unlike the nearest prior instrument)",
      "Held-out faults caught, of those its sensors can see",
      "False or early alarms",
      "Mean delay",
      "Beats on held-out",
      "Beaten on held-out by",
    ],
    useful.map((i) => [
      i.cell.replaceAll("|", " · "),
      code(i.formula),
      `${i.kind} (${i.nearestPriorArt.distance} vs ${i.nearestPriorArt.id})`,
      rate(i.heldOut),
      i.heldOut.falseOrEarly,
      i.heldOut.meanDelay,
      i.dominatesOnHeldOut.join(", ") || "—",
      i.dominatedOnHeldOutBy.join(", ") || "—",
    ]),
  );
  const sets = ["activity", "progress", "receipt", "activity+progress"];
  const families = Object.keys(r.observability.heldOut);
  const observe = table(
    ["Held-out family", "Faults", ...sets.map((s) => `Visible to ${s}`)],
    families.map((f) => [
      f + (r.episodes.heldOutFamilies.includes(f) ? " (never seen in search)" : ""),
      r.observability.heldOut[f].faults,
      ...sets.map((s) => r.observability.heldOut[f][s]),
    ]),
  );
  const replication = table(
    [
      "Search seed",
      "Lead invention (chosen before held-out)",
      "Held-out faults caught, of those its sensors can see",
      "False or early alarms",
      "Mean delay",
    ],
    r.replication.runs.map((x) => [
      x.seed,
      code(x.lead),
      rate(x.heldOut),
      x.heldOut.falseOrEarly,
      x.heldOut.meanDelay,
    ]),
  );
  const motifs = table(
    ["Idea found by independent searches (constants abstracted)", "Seeds"],
    r.replication.convergentMotifs.map((m) => [code(m.shape), `${m.seeds} of ${m.of}`]),
  );
  const ablations = table(
    ["Lead with this part removed", "Δ faults caught", "Δ false alarms", "Δ mean delay"],
    r.leadAblations.map((a) => [
      code(a.formula),
      a.detections,
      a.falseOrEarly,
      a.meanDelay,
    ]),
  );
  const names = Object.keys(r.stress.stresses);
  const stressRow = (x) => `${x.detections}/${x.faults} · ${x.falseOrEarly}`;
  const stressed = [...r.priorArt, ...useful];
  const stress = table(
    ["Card", "Held-out as generated", ...names],
    stressed.map((x) => [
      code(x.formula),
      stressRow(x.heldOut),
      ...names.map((n) => stressRow(r.stress.stresses[n].cards[x.id])),
    ]),
  );
  const laterRound = (round, name) => {
    const names = Object.keys(round.contenders[0].results);
    const contenders = table(
      ["Card", "Why it is here", ...names],
      round.contenders.map((c) => [
        code(c.formula),
        c.roles.join("; "),
        ...names.map((n) => stressRow(c.results[n])),
      ]),
    );
    const taken = table(
      [
        `${name} lead`,
        "With this part removed",
        "Δ faults caught",
        "Δ false alarms",
        "Δ mean delay",
      ],
      round.runs.flatMap((x) =>
        x.leadAblations.map((a) => [
          code(x.lead),
          code(a.formula),
          a.detections,
          a.falseOrEarly,
          a.meanDelay,
        ]),
      ),
    );
    return [contenders, taken];
  };
  const [roundTwoTable, roundTwoAblations] = laterRound(r.roundTwo, "Round two");
  const [roundThreeTable, roundThreeAblations] = laterRound(r.roundThree, "Round three");
  const uses = r.roundThree.newOperator;
  const roundThreeUse = uses.elitesUsingIt.length
    ? table(
        ["Seed", "Niche", `Useful elite that uses ${code(uses.operator)}`],
        uses.elitesUsingIt.map((e) => [
          e.seed,
          e.cell.replaceAll("|", " · "),
          code(e.formula),
        ]),
      )
    : `No useful elite in any round-three search uses ${code(uses.operator)}.`;
  const lineage = table(
    ["Generation", "Variation", "Card"],
    [...r.lead.ancestry]
      .reverse()
      .map((s) => [s.generation, s.operator ?? s.origin, code(s.formula)]),
  );
  return [
    START,
    "",
    "#### Prior art, transcribed and re-tested",
    "",
    prior,
    "",
    "#### What the engine invented",
    "",
    inventions,
    "",
    "#### What each sensor can see at all",
    "",
    observe,
    "",
    "#### Independent searches",
    "",
    replication,
    "",
    motifs,
    "",
    "#### Outside the world contract (faults caught of those visible · false or early alarms)",
    "",
    stress,
    "",
    "#### Round two: noise in the training world, a fresh held-out stream (caught of visible · false or early alarms)",
    "",
    roundTwoTable,
    "",
    roundTwoAblations,
    "",
    "#### Round three: the same, with one reviewed operator added (caught of visible · false or early alarms)",
    "",
    roundThreeTable,
    "",
    roundThreeAblations,
    "",
    `${uses.elitesUsingIt.length} of ${uses.usefulElites} useful round-three elites use ${code(uses.operator)}.`,
    "",
    roundThreeUse,
    "",
    "#### The lead invention, taken apart (development episodes only)",
    "",
    ablations,
    "",
    "#### The lead invention's lineage",
    "",
    lineage,
    "",
    END,
  ].join("\n");
}

const serialize = (r) => `${JSON.stringify(r, null, 2)}\n`;
// Prettier may realign a table's padding; the numbers and words may not move.
const normalize = (text) =>
  text
    .split("\n")
    .map((line) =>
      line.startsWith("|")
        ? line
            .split("|")
            .map((c) => (/^\s*:?-+:?\s*$/.test(c) ? "---" : c.trim()))
            .join("|")
        : line.trim(),
    )
    .filter(Boolean)
    .join("\n");

function readmeBlock(text) {
  const a = text.indexOf(START);
  const b = text.indexOf(END);
  if (a < 0 || b < a) throw new Error("README has no generated tables block");
  return {
    before: text.slice(0, a),
    block: text.slice(a, b + END.length),
    after: text.slice(b + END.length),
  };
}

async function main() {
  const [action, ...args] = process.argv.slice(2);
  if (action === "invent") return console.log(serialize(report(options(args))).trimEnd());
  if (action === "write" && !args.length) {
    const r = report();
    await writeFile(RESULTS, serialize(r));
    const { before, after } = readmeBlock(await readFile(README, "utf8"));
    await writeFile(README, before + tables(r) + after);
    return console.log(
      `wrote ${RESULTS} and the README tables (search ${r.digests.search})`,
    );
  }
  if (action === "verify" && !args.length) {
    const fresh = report();
    const committed = await readFile(RESULTS, "utf8");
    const { block } = readmeBlock(await readFile(README, "utf8"));
    const problems = [];
    if (serialize(fresh) !== committed)
      problems.push("results.json is not what the search produces");
    if (normalize(block) !== normalize(tables(fresh)))
      problems.push("the README tables differ from the record");
    if (problems.length) throw new Error(problems.join("; "));
    return console.log(`reproduced: search ${fresh.digests.search}`);
  }
  if ((action === "explain" || action === "try") && args.length === 1) {
    const card = parseCard(await localJson(args[0]));
    const shape = measure(card.expr);
    if (action === "explain")
      return console.log(
        JSON.stringify({ id: card.id, formula: explain(card.expr), ...shape }, null, 2),
      );
    const development = evaluate(card, developmentSet().episodes);
    delete development.alarms;
    return console.log(
      JSON.stringify({ id: card.id, formula: explain(card.expr), development }, null, 2),
    );
  }
  if (action === "observe" && !args.length) {
    return console.log(
      JSON.stringify(report({ generations: 0, replicates: 0 }).observability, null, 2),
    );
  }
  throw new Error(
    `Use invent [--seed N --generations N --replicates N], write, verify, explain <card.json>, try <card.json> or observe (defaults: ${JSON.stringify(DEFAULTS)})`,
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
