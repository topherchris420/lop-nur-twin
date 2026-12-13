import { sha256Json } from "../sha256.js";
import { observationAudit } from "../../bethesda/rain/observationAudit.js";
import {
  competition,
  observe,
  optimize,
  sustained,
} from "../../bethesda/rain/discrimination.js";
import {
  boundAdmission,
  recordDigestOK,
  type ExperimentRecord,
} from "../../bethesda/rain/record.js";
import { designSha256, type CharterDesign } from "../../bethesda/rain/standing.js";
import type { ResearchState } from "./state.js";
import type { StoredRecord } from "./store.js";

export interface Resources {
  readings: number;
  ticks: number;
  calls: number;
  experiments: number;
  milliseconds: number;
}

function assertRecord(r: ExperimentRecord, d: CharterDesign) {
  const admission = boundAdmission(r);
  if (
    !recordDigestOK(r) ||
    !r.definition ||
    !r.run ||
    !admission ||
    admission.status !== r.run.status ||
    admission.hypothesis_verdict !== r.outcome.verdict ||
    !["COMPLETED", "INCONCLUSIVE"].includes(r.outcome.state) ||
    !r.run.evaluation.guards.every((g) => g.holds === true) ||
    !r.provenance.lop_nur_twin_commit ||
    r.standing?.admission.design_id !== d.design_id ||
    designSha256(r.definition) !== d.design_sha256 ||
    sha256Json(d.seeds) !== sha256Json(r.definition.seeds)
  )
    throw new Error("Unbound planner evidence");
  const audit = observationAudit(r);
  if (!audit) throw new Error("Unmatched evidence");
  return audit;
}

export function freezeSchedule(
  source: ExperimentRecord,
  training: CharterDesign,
  target: CharterDesign,
  readings: number,
) {
  if (
    training.panel !== "primary" ||
    target.panel !== "replication" ||
    target.option !== training.option ||
    target.expected_direction !== training.expected_direction ||
    target.seeds.some((s) => training.seeds.includes(s)) ||
    new Set(target.seeds).size !== target.seeds.length
  )
    throw new Error("Unmatched or overlapping panels");
  const a = assertRecord(source, training);
  const choice = optimize(a, readings);
  if (!choice) return null;
  const body = {
    schema: "rain-frozen-screen/v1",
    source: source.record_sha256,
    run: source.run_id,
    commit: source.provenance.lop_nur_twin_commit,
    registry: source.rain_admission!.run_id,
    verdict: source.outcome.verdict,
    trainingSeeds: a.seeds,
    target,
    readings,
    choice,
  };
  return { ...body, digest: sha256Json(body) };
}
export type Frozen = NonNullable<ReturnType<typeof freezeSchedule>>;

export function assess(frozen: Frozen, r: ExperimentRecord) {
  const { digest, ...body } = frozen;
  if (
    sha256Json(body) !== digest ||
    body.target.seeds.some((s) => body.trainingSeeds.includes(s))
  )
    throw new Error("Changed or overlapping plan");
  const a = assertRecord(r, body.target);
  const observed = observe(a, body.choice.probes);
  const rivals = competition(a.seeds, observed.patterns, body.choice.probes);
  const consistent = rivals.filter((x) => x.status === "consistent");
  return {
    digest,
    record: r.record_sha256,
    registry: r.rain_admission!.run_id,
    verdict: r.outcome.verdict,
    seeds: a.seeds,
    ...observed,
    rivals,
    reference: sustained(a),
    unresolved: consistent.length !== 1,
    nativeStatus: r.outcome.state,
    next:
      consistent.length === 1
        ? "One profile fits these seeds. Move to an unmeasured condition."
        : "Retain disagreement. Further replication needs fresh, separately approved seeds.",
  };
}

export type Recommendation = ReturnType<typeof recommend>;
/** Only the fixed charter is supported. Results of replications can retire a
 * condition but their measurements never reach the schedule optimizer. */
export function recommend(
  designs: CharterDesign[],
  open: Set<string>,
  state: ResearchState,
  records: StoredRecord[],
  left: Resources,
) {
  if (
    ![1, 2].includes(left.readings) ||
    !Number.isSafeInteger(left.ticks) ||
    left.ticks < 0 ||
    !Number.isFinite(left.milliseconds) ||
    ![left.calls, left.experiments].every(Number.isSafeInteger)
  )
    throw new Error("Invalid planning budget");
  if (records.some((r) => !r.record || !r.digestOK))
    throw new Error("Damaged research history");
  const candidates = [];
  const withheld: string[] = [];
  for (const d of designs) {
    if (
      !open.has(d.design_id) ||
      d.simulated_ticks > left.ticks ||
      left.calls < 2 ||
      left.experiments < 1 ||
      left.milliseconds <= 0
    )
      continue;
    let frozen: Frozen | null = null;
    if (d.panel === "replication") {
      const pilots = state.experiments.filter(
        (e) => e.option === d.option && e.panel === "primary",
      );
      if (!pilots.length) continue;
      const e = pilots[0]!;
      if (e.direction !== d.expected_direction) continue;
      if (
        pilots.length !== 1 ||
        e.replay_verified !== true ||
        !["COMPLETED", "INCONCLUSIVE"].includes(e.state) ||
        !e.registry_run_id
      ) {
        withheld.push(d.design_id);
        continue;
      }
      const saved = records.find(
        (r) => r.record?.record_sha256 === e.record_sha256,
      )?.record;
      const training = designs.find((x) => x.design_id === e.design_id);
      if (!saved || !training || saved.run_id !== e.run_id)
        throw new Error("Missing training record");
      if (!saved.run?.evaluation.guards.every((g) => g.holds === true)) {
        withheld.push(d.design_id);
        continue;
      }
      frozen = freezeSchedule(saved, training, d, left.readings);
      if (!frozen) {
        withheld.push(d.design_id);
        continue;
      }
    } else if (
      state.measured[d.option + ":replication"] ||
      d.expected_direction !== "increase"
    )
      continue;
    const choice = frozen?.choice;
    // A primary channel splits four pairs. If all pilot seeds agree,
    // only the three challenges to the leading profile take priority.
    // Contested pilots retain every separable pair.
    const unanimous = choice?.rivals.some((r) => r.status === "consistent");
    const units = choice ? (unanimous ? 3 : choice.separated) : 4;
    const cost = d.simulated_ticks + (choice?.probes.length ?? 0) * 2 * d.seeds.length;
    candidates.push({
      design: d.design_id,
      ticks: d.simulated_ticks,
      units,
      cost,
      utility: units / cost,
      latency: choice?.latency ?? d.window_ticks,
      reason: choice
        ? unanimous
          ? "Challenge the common pilot profile on fresh seeds."
          : "Resolve disagreement between pilot seeds. A new panel may also disagree."
        : "Map an unmeasured condition before fitting a screen.",
      frozen,
    });
  }
  candidates.sort((a, b) => b.utility - a.utility || a.latency - b.latency);
  return {
    left,
    withheld,
    objective:
      "Prioritize separable profile pairs per simulated tick plus scalar read, then earlier detection. A primary pilot splits four pairs. A unanimous pilot leaves three direct challenges. Heuristic, not probability.",
    selected: candidates[0] ?? null,
    alternatives: candidates
      .slice(1)
      .map(({ frozen, ...c }) => ({ ...c, probes: frozen?.choice.probes ?? [] })),
  };
}
