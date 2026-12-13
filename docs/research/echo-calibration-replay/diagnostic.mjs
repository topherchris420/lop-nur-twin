import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const root = process.cwd();
const moduleAt = (path) => import(pathToFileURL(resolve(root, path)).href);
await moduleAt("scripts/ts-hooks.mjs");
const { attributionMetrics, echoTrialFor, scoreChanges } = await moduleAt(
  "src/rain/scientific/flyEcho.ts",
);
const { cellBlock, ECHO_EVALUATION_ARMS } = await moduleAt(
  "src/rain/scientific/flyEchoReport.ts",
);
const { canonicalJson } = await moduleAt("src/rain/sha256.ts");
const recorded = JSON.parse(readFileSync(process.argv[2], "utf8"));
const count = Number(process.argv[3] ?? recorded.trials.length);
const differences = (a, b, path = "") => {
  if (Object.is(a, b)) return [];
  if (a && b && typeof a === "object" && typeof b === "object") {
    return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((key) =>
      differences(a[key], b[key], path + "/" + key),
    );
  }
  return [
    {
      path,
      before: a,
      after: b,
      ...(typeof a === "number" && typeof b === "number" ? { difference: b - a } : {}),
    },
  ];
};
let matchingStates = 0,
  matchingMetrics = 0,
  matchingEvents = 0;
console.log(
  JSON.stringify({
    runtime: process.version,
    platform: process.platform,
    arch: process.arch,
    trials: count,
  }),
);
for (const reference of recorded.trials.slice(0, count)) {
  const block = cellBlock("attribution", reference.cell);
  const arm = ECHO_EVALUATION_ARMS.attribution.find((arm) => arm.id === reference.arm);
  const trial = echoTrialFor(
    { ...block, echo: block.echo },
    { variant: arm.variant, reset_s: null, config: {} },
    reference.seed,
    0x617474,
  );
  const hashBeforeMetrics = trial.fly.stateHash();
  const metrics = Object.fromEntries(
    Object.entries(attributionMetrics(trial, block.echo)).map(([key, value]) => [
      key,
      value === null ? null : Number(value.toPrecision(4)),
    ]),
  );
  const hashAfterMetrics = trial.fly.stateHash();
  const changes = scoreChanges(trial.truth, trial.events);
  const stateMatches = hashBeforeMetrics === reference.state_hash;
  const metricsMatch = canonicalJson(metrics) === canonicalJson(reference.legacy_metrics);
  const eventsMatch = canonicalJson(changes) === canonicalJson(reference.changes);
  matchingStates += Number(stateMatches);
  matchingMetrics += Number(metricsMatch);
  matchingEvents += Number(eventsMatch);
  console.log(
    JSON.stringify({
      cell: reference.cell,
      arm: reference.arm,
      seed: reference.seed,
      stateMatches,
      metricsMatch,
      eventsMatch,
      metricsMutatedState: hashBeforeMetrics !== hashAfterMetrics,
      recordedHash: reference.state_hash,
      currentHash: hashBeforeMetrics,
      eventDifferences: differences(reference.changes, changes).slice(0, 12),
    }),
  );
}
console.log(
  JSON.stringify({ trials: count, matchingStates, matchingMetrics, matchingEvents }),
);
if (matchingStates !== count || matchingMetrics !== count || matchingEvents !== count)
  process.exitCode = 1;
