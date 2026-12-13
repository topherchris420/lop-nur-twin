import { EXPERIMENT_BOUNDS, METRIC_IDS, METRIC_LABELS, METRICS } from "./contracts";
import { aggregate } from "./observations";
import type { ExperimentRecord } from "./record";
import { summarize } from "./runner";
import { witnessPlan, type Reading } from "./witnessPlan";

/**
 * Read-only view of a completed, replay-verified Bethesda run. Replay belongs
 * to the caller (a worker in the lab, verifyRecordSync in the offline tool).
 * No alternative window is ever submitted as a new experiment.
 */
export function observationAudit(record: ExperimentRecord) {
  const { definition: d, run } = record;
  if (!d || !run || !run.per_seed.every((s) => s.t0_matched)) return null;
  const pairs = d.seeds.map((seed) => {
    const arm = (name: "control" | "treatment") =>
      run.arms.find((a) => a.seed === seed && a.arm === name)!;
    return { control: arm("control"), treatment: arm("treatment") };
  });
  const candidates: Reading[] = [];
  const horizons = [];
  for (
    let elapsed = d.sample_interval;
    elapsed <= d.window_ticks;
    elapsed += d.sample_interval
  ) {
    const n = elapsed / d.sample_interval;
    for (const metric of METRIC_IDS) {
      candidates.push({
        time: elapsed,
        metric: METRIC_LABELS[metric],
        deltas: pairs.map(({ control, treatment }) => {
          // Avoid interpreting an empty or insufficient cohort as agreement.
          if (metric.startsWith("cohort_") && control.cohort.length < 5) return null;
          const a = control.observations[n - 1]!,
            b = treatment.observations[n - 1]!;
          if (a.tick !== d.warmup_ticks + elapsed || b.tick !== a.tick)
            throw new Error("Unaligned observations");
          const x = a.metrics[metric],
            y = b.metrics[metric];
          return x === null || y === null ? null : y - x;
        }),
      });
    }
    if (elapsed < EXPERIMENT_BOUNDS.window.min) continue;
    // Same seeds, aggregation rules, direction, thresholds and guard checks.
    // Only trim the observation window, never re-simulate an edited scenario.
    const prefix = run.arms.map((arm) => {
      const observations = arm.observations.slice(0, n);
      return { ...arm, observations, values: aggregate(observations) };
    });
    const result = summarize(d, prefix);
    horizons.push({
      elapsed,
      status: result.status,
      mean: result.measurements.primary_delta_mean,
      deltas: result.per_seed.map((s) => s.delta),
      summary: result.evaluation.summary,
    });
  }
  const final = horizons.at(-1);
  if (
    !final ||
    final.status !== run.status ||
    final.mean !== run.measurements.primary_delta_mean
  )
    throw new Error("Full observation window does not reproduce the recorded summary");
  const plan = witnessPlan(d.seeds, candidates);
  const unseen = run.per_seed
    .filter((s) => s.delta === 0 && plan.changed.includes(s.seed))
    .map((s) => s.seed);
  const lastDifferent = horizons.map((h) => h.status !== run.status).lastIndexOf(true);
  return {
    schema: "rain-observation-audit/v1",
    standing: "Retrospective design diagnostic only. No new run or registry decision.",
    record_sha256: record.record_sha256,
    run_id: record.run_id,
    seeds: d.seeds,
    primary: d.primary_metric,
    unit: METRICS[d.primary_metric].unit,
    primaryTiesWithOtherDifferences: unseen,
    plan,
    horizons,
    stableFrom: horizons[lastDifferent + 1]!.elapsed,
    candidates,
  };
}
