/** Run from the repository root with npm run evidence:challenge -- --help. */
import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { answerSheet, buildSuite, digest, score } from "./challenge/bench.js";
import { explore } from "./challenge/report.js";
import { MAX_ANSWERS_BYTES, readChallengeFile } from "./challenge/read.js";

const usage = [
  "evidence:challenge --export --out NEW_DIR",
  "evidence:challenge --demo careful|overclaim --subject BUILD --out NEW_DIR",
  "evidence:challenge --answers PATH.csv --subject BUILD --out NEW_DIR",
  "For a replay, replace --out NEW_DIR with --verify EXISTING_DIR (scores only).",
].join("\n");

function run() {
  const args = process.argv.slice(process.argv[1]?.endsWith("run-ts.mjs") ? 3 : 2);
  if (args[0] === "--") args.shift();
  const { values } = parseArgs({
    args,
    strict: true,
    allowPositionals: false,
    options: {
      export: { type: "boolean" },
      demo: { type: "string" },
      answers: { type: "string" },
      subject: { type: "string" },
      out: { type: "string" },
      verify: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) {
    console.log(usage);
    return 0;
  }
  const { demo, subject, answers } = values;
  const out = values.verify ?? values.out;
  if (
    !out ||
    (values.verify !== undefined && (values.export || values.out !== undefined)) ||
    [values.export, demo, answers].filter((v) => v !== undefined).length !== 1
  )
    throw new Error(usage);
  if (demo !== undefined && demo !== "careful" && demo !== "overclaim")
    throw new Error(usage);
  const suite = buildSuite();
  const createOutput = () => {
    mkdirSync(dirname(out), { recursive: true });
    mkdirSync(out, { mode: 0o700 });
  };
  const write = (name: string, bytes: string | Uint8Array) =>
    writeFileSync(join(out, name), bytes, { flag: "wx", mode: 0o600 });
  if (values.export) {
    if (subject !== undefined) throw new Error(usage);
    createOutput();
    write("cases.json", JSON.stringify(suite.tasks, null, 2) + "\n");
    write("answers.csv", answerSheet(suite, "blank"));
    console.log(suite.trials.length + " cases | " + suite.settings.suite_sha256);
    return 0;
  }
  if (!subject || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(subject))
    throw new Error(
      "Supply a short build ID using letters, digits, dots, underscores or hyphens",
    );
  let raw: Buffer;
  if (demo) {
    raw = Buffer.from(answerSheet(suite, demo));
  } else {
    if (!answers) throw new Error(usage);
    try {
      raw = readChallengeFile(answers, MAX_ANSWERS_BYTES, false);
    } catch {
      throw new Error("Expected a regular answers file up to 1 MiB");
    }
  }
  const input = new TextDecoder("utf-8", { fatal: true }).decode(raw);
  const report = score(suite, input);
  const { metrics } = report;
  const details = JSON.stringify(report, null, 2) + "\n";
  const receipt = {
    schema: "vers3dynamics.measurements/v1",
    producer: "twin.evidence/v1",
    subject,
    origin: demo ? "synthetic" : "provided",
    input_sha256: digest(raw),
    details_sha256: digest(details),
    settings: suite.settings,
    metrics,
  };
  const view = explore(suite, input, report, receipt);
  const files = [
    ["input.csv", raw],
    ["details.json", Buffer.from(details)],
    ["receipt.json", Buffer.from(JSON.stringify(receipt, null, 2) + "\n")],
    ["screened.csv", Buffer.from(view.csv)],
    ["screening.json", Buffer.from(JSON.stringify(view.screening, null, 2) + "\n")],
    ["index.html", Buffer.from(view.html)],
  ] as const;
  if (values.verify) {
    const directory = lstatSync(out);
    if (!directory.isDirectory()) throw new Error("Expected a score directory");
    for (const [name, bytes] of files) {
      const path = join(out, name);
      let actual: Buffer;
      try {
        actual = readChallengeFile(path, bytes.length, true);
      } catch {
        throw new Error(name + " differs from recomputed evidence");
      }
      if (!actual.equals(bytes))
        throw new Error(name + " differs from recomputed evidence");
    }
    const after = lstatSync(out);
    if (
      !after.isDirectory() ||
      after.dev !== directory.dev ||
      after.ino !== directory.ino
    )
      throw new Error("Score directory changed during replay");
    console.log(
      "Replay matched answers, diagnostics, receipt, citation filter and report.",
    );
  } else {
    createOutput();
    for (const [name, bytes] of files) write(name, bytes);
    console.log("Private case explorer: " + join(out, "index.html"));
  }
  console.log(
    subject +
      " (" +
      receipt.origin +
      ") | " +
      metrics.correct +
      "/" +
      metrics.cases +
      " correct | " +
      metrics.unsupported_answers +
      " unsupported | " +
      metrics.missing_answers +
      " missing",
  );
  return metrics.correct === metrics.cases ? 0 : 1;
}

try {
  process.exitCode = run();
} catch (error) {
  console.error(
    "evidence challenge: " + (error instanceof Error ? error.message : String(error)),
  );
  process.exitCode = 2;
}
