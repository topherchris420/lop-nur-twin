/** Scripted controller comparison in disposable registries. Never uses a real model or operator state. */
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runSession } from "../src/rain/autonomy/controller.js";
import { ResearchStore } from "../src/rain/autonomy/store.js";
import { firstOpen, ScriptedModel } from "../src/rain/autonomy/fixtures.js";
import type { TraceEntry } from "../src/rain/autonomy/trace.js";
import { configureRuntime } from "../src/rain/runtime.js";
import { sha256Json } from "../src/rain/sha256.js";
import {
  buildCharter,
  charterSha256,
  authorizeCharter,
  SEED_PANELS,
  parseDesignId,
} from "../src/bethesda/rain/standing.js";
import {
  FLOORS,
  observe,
  sustained,
  type Pattern,
} from "../src/bethesda/rain/discrimination.js";
import { METRIC_LABELS } from "../src/bethesda/rain/contracts.js";
import { observationAudit } from "../src/bethesda/rain/observationAudit.js";

const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (git("status", "--porcelain")) throw new Error("Use a clean checkout");
const commit = git("rev-parse", "HEAD");
Object.assign(globalThis, { __LAB_REVISION__: { commit, dirty: false, source: "git" } });
const root = mkdtempSync(join(tmpdir(), "rain-screen-"));
console.error("Scripted local records:", root);
const ceilings = {
  iterations: 22,
  experiments: 22,
  model_calls: 44,
  runtime_ms: 3600000,
  model_tokens: null,
  failed_proposals: 1,
};
const hit = (x: Pattern) =>
  x.primary || x.secondary
    ? true
    : x.primary === null || x.secondary === null
      ? null
      : false;
const operator = "Scripted.Benchmark";

async function session(enhanced: boolean) {
  const dir = join(root, enhanced ? "enhanced" : "baseline");
  const store = new ResearchStore(dir);
  const runtime = await configureRuntime({
    env: { RAIN_REGISTRY_DIR: join(dir, "registry") },
    cwd: process.cwd(),
  });
  if (runtime.mode !== "local") throw new Error("Scratch registry required");
  const model = new ScriptedModel({ researcher: firstOpen });
  const charter = buildCharter({
    ceilings,
    model: { provider: model.provider, model: model.model, endpoint: model.endpoint },
    validHours: 2,
  });
  const auth = authorizeCharter({
    charter,
    operator,
    typedPrefix: charterSha256(charter).slice(0, 8),
    reviewed: true,
    now: new Date(),
  });
  if (!auth.ok) throw new Error(auth.errors.join("; "));
  const entries: TraceEntry[] = [];
  const started = performance.now(),
    times: number[] = [];
  const summary = await runSession({
    mode: "live",
    model,
    store,
    operator,
    runtime: runtime.runtime,
    charter,
    authorization: auth.value,
    budgets: ceilings,
    planning: enhanced ? { readings: 2, ticks: 198000 } : undefined,
    onEntry(e) {
      entries.push(e);
      if (e.kind === "record") {
        times.push(Math.round(performance.now() - started));
        console.error(enhanced ? "B" : "A", times.length, e.design_id, e.state);
      }
    },
  });
  if (
    summary.experiments.length !== 22 ||
    summary.model_calls !== 44 ||
    summary.failed_proposals ||
    summary.refusals
  )
    throw new Error(summary.stop_reason + " " + summary.detail);
  const records = store.records();
  const rows = summary.experiments.map((x, index) => {
    const r = records.find((s) => s.record?.run_id === x.run_id && s.digestOK)?.record;
    if (
      !r?.run ||
      !r.definition ||
      !r.rain_admission ||
      !r.standing ||
      !r.rain_preregistration ||
      !entries.some((e) => e.kind === "replay" && e.run_id === x.run_id && e.ok)
    )
      throw new Error("Missing verification");
    const d = parseDesignId(x.design_id)!;
    const a = observationAudit(r)!;
    const grid = sha256Json(a.candidates);
    const base = {
      design: x.design_id,
      option: d.option,
      panel: d.panel,
      grid,
      state: r.outcome.state,
      scenario: r.definition.scenario.id,
      location: r.definition.scenario.location,
      primary: a.primary,
      record: r.record_sha256,
      verdict: x.verdict,
      registry: r.rain_admission.run_id,
      ms: times[index]!,
      position: index + 1,
    };
    if (d.panel === "primary") return { ...base, screen: null };
    const plan = entries.find(
      (e) => e.kind === "screen-plan" && e.iteration === index + 1,
    );
    const frozen = plan?.kind === "screen-plan" ? plan.plan.selected?.frozen : null;
    const result = entries.find(
      (e) => e.kind === "screen-result" && e.iteration === index + 1,
    );
    const assessment = result?.kind === "screen-result" ? result.result : null;
    if (
      enhanced &&
      (!frozen ||
        !assessment ||
        frozen.digest !== assessment.digest ||
        assessment.record !== r.record_sha256 ||
        plan!.seq >=
          entries.find((e) => e.kind === "preregistration" && e.iteration === index + 1)!
            .seq)
    )
      throw new Error("Missing prospective screen");
    const reference = sustained(a);
    const primary = a.primary;
    const threshold = FLOORS[primary];
    const pairs = a.seeds.map((seed, i) => {
      const delta = r.run!.per_seed[i]!.delta;
      const baseline = delta === null ? null : Math.abs(delta) >= threshold;
      const fixed = a.candidates
        .filter(
          (c) => c.metric === METRIC_LABELS[primary] && [600, 1200].includes(c.time),
        )
        .map((c) => c.deltas[i]!);
      const sparse = fixed.some((v) => v !== null && Math.abs(v) >= threshold)
        ? true
        : fixed.some((v) => v === null)
          ? null
          : false;
      return {
        seed,
        reference: reference[i]!,
        truth: hit(reference[i]!),
        baseline,
        sparse,
        enhanced: assessment ? hit(assessment.patterns[i]!) : null,
      };
    });
    // Falsification controls use copies, never edit the source or label them simulator runs.
    const controls = frozen
      ? [0, 1].map((spike) => {
          const sample = {
            ...a,
            candidates: a.candidates.map((c) => ({
              ...c,
              deltas: c.deltas.map(() =>
                spike &&
                c.time === frozen.choice.probes[0]!.time &&
                c.metric === METRIC_LABELS[frozen.choice.probes[0]!.metric]
                  ? 100
                  : 0,
              ),
            })),
          };
          return {
            positive: observe(sample, frozen.choice.probes).patterns.filter(hit).length,
            truth: sustained(sample).filter(hit).length,
          };
        })
      : null;
    return {
      ...base,
      screen: {
        pairs,
        controls,
        probes: frozen?.choice.probes,
        digest: frozen?.digest,
        source: frozen?.source,
        pilot: frozen?.choice.training.rows,
        separated: frozen?.choice.separated,
        reason: plan?.kind === "screen-plan" ? plan.plan.selected?.reason : undefined,
        contenders:
          plan?.kind === "screen-plan"
            ? plan.plan.alternatives.slice(0, 3).map((c) => [c.design, c.units, c.cost])
            : undefined,
        latency: frozen?.choice.latency ?? 1200,
        observed: assessment?.rows,
        profiles: assessment?.rivals.map((r) => [r.perspective, r.status]),
        next: assessment?.next,
      },
    };
  });
  return {
    calls: summary.model_calls,
    tokens: summary.tokens,
    elapsedMs: Math.round(performance.now() - started),
    rows,
  };
}
const baseline = await session(false);
const enhanced = await session(true);
for (const r of enhanced.rows) {
  const original = baseline.rows.find((b) => b.design === r.design);
  if (!original || r.grid !== original.grid || r.verdict !== original.verdict)
    throw new Error("Controller disagreement");
}
const cases = enhanced.rows.flatMap((r) =>
  r.screen ? [{ ...r.screen, position: r.position, option: r.option }] : [],
);
const pairs = cases.flatMap((x) => x.pairs);
const strategies = ["baseline", "sparse", "enhanced"] as const;
function metrics(method: (typeof strategies)[number]) {
  const known = pairs.filter((p) => p.truth !== null && p[method] !== null);
  const tp = known.filter((p) => p.truth && p[method]).length;
  const fp = known.filter((p) => !p.truth && p[method]).length;
  const fn = known.filter((p) => p.truth && !p[method]).length;
  const tn = known.length - tp - fp - fn;
  const successes = known.filter((p) => p.truth === p[method]).length;
  const ordered = method === "enhanced" ? enhanced : baseline;
  const first = ordered.rows.find((x) =>
    x.screen?.pairs.some((p) => p.truth && p[method]),
  );
  const readings =
    method === "baseline"
      ? cases.reduce((s, c) => s + (c.option === "X1" ? 1 : 12), 0)
      : cases.reduce((s, c) => s + (method === "enhanced" ? c.probes!.length : 2), 0);
  return {
    tp,
    fp,
    fn,
    tn,
    unknown: pairs.length - known.length,
    successes,
    pairedReadings: readings,
    scalarReadsPerCorrect: successes ? (readings * 6) / successes : null,
    firstTruePositiveExperiment: first?.position ?? null,
    firstTruePositiveMs: first?.ms ?? null,
    meanLastTick:
      method === "enhanced"
        ? cases.reduce((s, c) => s + c.latency, 0) / cases.length
        : 1200,
    correctAtTen: ordered.rows
      .slice(0, 10)
      .flatMap((x) => x.screen?.pairs ?? [])
      .filter((p) => p.truth !== null && p.truth === p[method]).length,
  };
}
const counts = Object.fromEntries(strategies.map((k) => [k, metrics(k)]));
// Exact paired cluster bootstrap. All eleven conditions of a seed move together.
const effects = SEED_PANELS.replication.map((seed) => {
  const cluster = pairs.filter((p) => p.seed === seed);
  return (
    cluster.reduce(
      (n, p) =>
        n +
        (p.truth === null
          ? 0
          : Number(p.enhanced === p.truth) - Number(p.baseline === p.truth)),
      0,
    ) / cluster.length
  );
});
const boot = effects
  .flatMap((a) => effects.flatMap((b) => effects.map((c) => (a + b + c) / 3)))
  .sort((a, b) => a - b);
const interval = [boot[0]!, boot.at(-1)!];
console.log(
  JSON.stringify(
    {
      schema: "rain-screen-comparison/v2",
      commit,
      node: process.version,
      ceilings,
      seeds: SEED_PANELS,
      source:
        "Scripted first-open fixture. Real matched simulations in disposable registries.",
      counts,
      effects,
      interval,
      interpretation:
        "Three seed blocks only. Descriptive, no population superiority claim.",
      baseline,
      enhanced,
    },
    null,
    2,
  ),
);
