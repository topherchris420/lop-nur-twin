/**
 * A separate confidence audit; never writes the legacy ECHO evaluation.
 *
 * node scripts/run-ts.mjs scripts/echo-calibration.ts --replay --output NEW_DIRECTORY
 * node scripts/run-ts.mjs scripts/echo-calibration.ts --verify DIRECTORY
 * node scripts/run-ts.mjs scripts/echo-calibration.ts --replay-check DIRECTORY
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { format } from "prettier";
import { FLY_VERSION } from "../src/bethesda/fly/fly.js";
import { ECHO_VERSION } from "../src/bethesda/fly/echo/params.js";
import {
  attributionMetrics,
  echoTrialFor,
  scoreChanges,
} from "../src/rain/scientific/flyEcho.js";
import {
  cellBlock,
  ECHO_EVALUATION,
  ECHO_EVALUATION_ARMS,
  type EchoEvaluationReport,
} from "../src/rain/scientific/flyEchoReport.js";
import { canonicalJson } from "../src/rain/sha256.js";
import {
  computeFlySource,
  workingTreeReader,
} from "../src/rain/scientific/flySourceDigest.js";
import {
  AUDIT_ARMS,
  AUDIT_CELLS,
  EVENTS_SCHEMA,
  MANIFEST_SCHEMA,
  REFERENCE_PATH,
  deriveAuditReport,
  parseAuditEvents,
  renderAuditReport,
  type AuditArm,
  type AuditCell,
  type AuditEvents,
  type AuditTrial,
} from "./echo-calibration/artifact.js";

const root = process.cwd();
const args = process.argv.slice(process.argv[1]?.endsWith("run-ts.mjs") ? 3 : 2);
if (args[0] === "--") args.shift();
const digest = (bytes: string | Uint8Array) =>
  createHash("sha256").update(bytes).digest("hex");
const json = (value: unknown) => `${JSON.stringify(value, null, 2)}\n`;
const git = (...argv: string[]) =>
  execFileSync("git", argv, { cwd: root, encoding: "utf8" }).trim();
const log = (line: string) => console.log(`[echo-calibration] ${line}`);
const referenceBytes = readFileSync(join(root, REFERENCE_PATH));
const reference = JSON.parse(referenceBytes.toString("utf8")) as EchoEvaluationReport;
if (reference.schema !== ECHO_EVALUATION)
  throw new Error("Unsupported archived evaluation schema");
const archive = reference.cells
  .filter((cell) => cell.schedule === "attribution")
  .flatMap((cell) =>
    cell.per_seed.map((trial) => ({ ...trial, cell: cell.cell, arm: cell.arm })),
  );
const archivedReliability = Object.fromEntries(
  Object.entries(reference.attribution).map(([key, value]) => [key, value.reliability]),
);

function runTrial(cell: AuditCell, arm: AuditArm, seed: number): AuditTrial {
  const block = cellBlock("attribution", cell);
  const variant = ECHO_EVALUATION_ARMS.attribution.find(
    (candidate) => candidate.id === arm,
  );
  if (!variant) throw new Error(`The legacy evaluator no longer has arm ${arm}`);
  // The unchanged attribution salt used by flyEchoReport.ts and fly.ts.
  const trial = echoTrialFor(
    { ...block, echo: block.echo! },
    { variant: variant.variant, reset_s: null, config: {} },
    seed,
    0x617474,
  );
  return {
    cell,
    arm,
    seed,
    state_hash: trial.fly.stateHash(),
    legacy_metrics: Object.fromEntries(
      Object.entries(attributionMetrics(trial, block.echo!)).map(([key, value]) => [
        key,
        value === null ? null : Number(value.toPrecision(4)),
      ]),
    ),
    changes: scoreChanges(trial.truth, trial.events),
  };
}

function sourceFiles(): Record<string, string> {
  const fly = computeFlySource(workingTreeReader(root));
  if (fly.sha256 !== reference.fly_source_sha256)
    throw new Error(
      "Simulator sources differ from the archived evaluation; use its pinned revision",
    );
  const paths = [
    ...new Set([
      ...Object.keys(fly.files).map((path) => path.split("#")[0]!),
      "src/rain/scientific/flyEchoReport.ts",
      "src/rain/scientific/flyEchoCalibration.ts",
      "src/rain/scientific/flySourceDigest.ts",
      "src/rain/sha256.ts",
      "scripts/run-ts.mjs",
      "scripts/ts-hooks.mjs",
      "scripts/echo-calibration.ts",
      "scripts/echo-calibration/artifact.ts",
      "bun.lock",
    ]),
  ];
  return Object.fromEntries(
    paths.sort().map((path) => [path, digest(readFileSync(join(root, path)))]),
  );
}

async function outputs(events: AuditEvents) {
  const report = deriveAuditReport(events, archive, archivedReliability);
  return {
    "events.json": json(events),
    "report.json": json(report),
    "README.md": await format(renderAuditReport(report), {
      parser: "markdown",
      proseWrap: "always",
      printWidth: 90,
    }),
  };
}

function verifySource(events: AuditEvents) {
  if (events.reference.sha256 !== digest(referenceBytes))
    throw new Error("The archived reference report does not match its pinned digest");
  if (events.source.fly !== FLY_VERSION || events.source.echo !== ECHO_VERSION)
    throw new Error("The simulator version differs from the recorded audit");
  if (canonicalJson(sourceFiles()) !== canonicalJson(events.source.files))
    throw new Error(
      "Audit sources changed; use the recorded source revision for verification",
    );
  for (const cell of events.selection.cells) {
    const domain =
      cell === "development" ? reference.seeds.development : reference.seeds.evaluation;
    const expected = domain.values.slice(0, events.selection.seeds_per_cell);
    for (const arm of events.selection.arms) {
      const seeds = events.trials
        .filter((trial) => trial.cell === cell && trial.arm === arm)
        .map((trial) => trial.seed);
      if (canonicalJson(seeds) !== canonicalJson(expected))
        throw new Error("Audit seed order differs from the declared archived prefix");
    }
  }
}

async function verify(directory: string, replay: boolean) {
  const file = (name: string) => readFileSync(join(directory, name), "utf8");
  const manifest = JSON.parse(file("manifest.json")) as {
    schema?: string;
    files?: Record<string, string>;
  };
  const names = ["README.md", "events.json", "report.json"];
  if (
    manifest.schema !== MANIFEST_SCHEMA ||
    canonicalJson(Object.keys(manifest.files ?? {}).sort()) !== canonicalJson(names)
  )
    throw new Error("Invalid confidence manifest");
  for (const name of names)
    if (digest(file(name)) !== manifest.files![name])
      throw new Error(`Digest mismatch: ${name}`);
  const events = parseAuditEvents(JSON.parse(file("events.json")));
  verifySource(events);
  const expected = await outputs(events);
  for (const name of ["report.json", "README.md"] as const)
    if (file(name) !== expected[name])
      throw new Error(`${name} does not follow from the recorded events`);
  const report = deriveAuditReport(events, archive, archivedReliability);
  if (!report.archive_agreement.all_match)
    throw new Error(
      "A replayed state or legacy metric differs from the archived evaluation",
    );
  log(
    `${events.trials.length} trials: hashes, arithmetic, selection and legacy archive agreement verified`,
  );
  if (replay) {
    for (const trial of events.trials) {
      const repeated = runTrial(trial.cell, trial.arm, trial.seed);
      if (canonicalJson(repeated) !== canonicalJson(trial))
        throw new Error(`Fresh replay differs: ${trial.cell}/${trial.arm}/${trial.seed}`);
      log(`replayed ${trial.cell}/${trial.arm}/${trial.seed}`);
    }
    log("every recorded confidence event reproduced from the pinned code");
  }
}

if (args.length === 2 && ["--verify", "--replay-check"].includes(args[0]!)) {
  await verify(resolve(args[1]!), args[0] === "--replay-check");
} else if (args[0] === "--replay") {
  const options = new Map<string, string>();
  for (let i = 1; i < args.length; i += 2) {
    const key = args[i]!,
      value = args[i + 1];
    if (
      !["--output", "--cells", "--arms", "--seeds"].includes(key) ||
      value === undefined ||
      value.startsWith("--") ||
      options.has(key)
    )
      throw new Error(`Invalid or duplicate option ${key}`);
    options.set(key, value);
  }
  if (!options.has("--output"))
    throw new Error("--replay requires --output NEW_DIRECTORY");
  const directory = resolve(options.get("--output")!);
  if (existsSync(directory))
    throw new Error(
      "Output directory already exists; existing evidence is never overwritten",
    );
  if (git("status", "--porcelain"))
    throw new Error(
      "Commit the source changes first; a confidence replay requires a clean working tree",
    );
  const cells = (options.get("--cells")?.split(",") ?? [...AUDIT_CELLS]) as AuditCell[];
  const arms = (options.get("--arms")?.split(",") ?? [...AUDIT_ARMS]) as AuditArm[];
  const seedText = options.get("--seeds") ?? "24";
  if (!/^([1-9]|1[0-9]|2[0-4])$/.test(seedText))
    throw new Error("--seeds must be an integer from 1 to 24");
  if (
    !cells.length ||
    cells.some((cell) => !AUDIT_CELLS.includes(cell)) ||
    new Set(cells).size !== cells.length ||
    !arms.length ||
    arms.some((arm) => !AUDIT_ARMS.includes(arm)) ||
    new Set(arms).size !== arms.length
  )
    throw new Error("Unsupported or duplicate cell/arm selection");
  const events: AuditEvents = {
    schema: EVENTS_SCHEMA,
    evidence_class: "simulated",
    analysis: "retrospective_diagnostic_replay",
    reference: { path: REFERENCE_PATH, sha256: digest(referenceBytes) },
    source: {
      commit: git("rev-parse", "HEAD"),
      runtime: process.version,
      platform: `${process.platform}/${process.arch}`,
      fly: FLY_VERSION,
      echo: ECHO_VERSION,
      files: sourceFiles(),
    },
    selection: { cells, arms, seeds_per_cell: Number(seedText) },
    trials: [],
  };
  for (const cell of cells) {
    const domain =
      cell === "development" ? reference.seeds.development : reference.seeds.evaluation;
    for (const arm of arms)
      for (const seed of domain.values.slice(0, Number(seedText))) {
        events.trials.push(runTrial(cell, arm, seed));
        log(`${cell}/${arm}/${seed}`);
      }
  }
  const files = await outputs(events);
  const report = deriveAuditReport(events, archive, archivedReliability);
  mkdirSync(directory, { recursive: false });
  for (const [name, contents] of Object.entries(files))
    writeFileSync(join(directory, name), contents, { flag: "wx" });
  writeFileSync(
    join(directory, "manifest.json"),
    json({
      schema: MANIFEST_SCHEMA,
      files: Object.fromEntries(
        Object.entries(files).map(([name, contents]) => [name, digest(contents)]),
      ),
    }),
    { flag: "wx" },
  );
  log(
    `wrote ${directory}; ${events.trials.length} trials; archive agreement: ${report.archive_agreement.all_match}`,
  );
  if (!report.archive_agreement.all_match) process.exitCode = 1;
} else {
  console.log(
    "Usage: echo-calibration.ts --replay --output NEW_DIRECTORY [--cells development,held-out] [--arms full,motion_gated,no_metacognition] [--seeds 1..24]\n       echo-calibration.ts --verify DIRECTORY\n       echo-calibration.ts --replay-check DIRECTORY",
  );
  if (args.length && args[0] !== "--help") process.exitCode = 2;
}
