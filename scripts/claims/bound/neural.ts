/**
 * Connectome register quantities rebuilt from frozen benchmark records.
 * Report-only exploratory rows are not counted as passed criteria. These are
 * computations over archived results, not new neural simulations or hardware runs.
 */
import type { Binding } from "../check.js";
import { REGISTER } from "../documents.js";
import { at, list, num, only, readJson, str } from "../records.js";
import { fixed, says } from "../statement.js";

const BASE = "docs/benchmarks/fly-neural";
const record = (path: string) => readJson(`${BASE}/${path}.json`);
const adaptive = (name: string) => record(`adaptive/${name}-v783-heldout`);
const criterion = (r: unknown, id: string) =>
  only(list(r, "criteria"), (c) => str(c, "id") === id, `criterion ${id}`);

/** A criterion with no judgement is not an engineering pass. */
function judged(r: unknown) {
  return list(r, "criteria").filter((c) => str(c, "test") !== "report_only");
}
function tally(r: unknown): [number, number] {
  const cs = judged(r);
  for (const c of cs)
    if (typeof at(c, "passed") !== "boolean") throw new Error("non-boolean criterion");
  return [cs.filter((c) => at(c, "passed") === true).length, cs.length];
}

export const neural: Binding[] = [
  {
    id: "15.brian-reference",
    doc: REGISTER,
    section: "15",
    statement: () => {
      const r = criterion(record("brian2-reference"), "R1");
      return says`MN9 ${fixed(num(r, "ours.mean"), 1)} against ${fixed(num(r, "brian2.mean"), 1)} Hz`;
    },
  },
  {
    id: "15.water-response",
    doc: REGISTER,
    section: "15",
    statement: () =>
      says`Water input drives MN9 to ${fixed(num(criterion(record("shiu2024-v783-heldout"), "S6"), "mean_hz"), 1)} Hz`,
  },
  {
    id: "15.water-target",
    doc: REGISTER,
    section: "15",
    statement: () =>
      says`Hz, not ${num(criterion(readJson("fly-neural/experiments/shiu2024-v783.json"), "S6"), "min_hz")}, and the sign-shuffle control`,
  },
  {
    id: "16.banc",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const [p, n] = tally(record("banc/banc-cord-v888-heldout"));
      const [scaled, of] = tally(record("banc/banc-cord-v888-calibrated-heldout"));
      return says`${p} of ${n} criteria at the published weight; ${scaled} of ${of} with it scaled to BANC's density`;
    },
  },
  {
    id: "16.plasticity-negative",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const [p, n] = tally(adaptive("plasticity-v2"));
      return says`${n - p} of ${n} criteria fail; no mechanism shown to matter for specificity`;
    },
  },
  {
    id: "16.threats",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const r = adaptive("threat");
      const fa = criterion(r, "T1");
      const reduction = 100 * (1 - num(fa, "selected") / num(fa, "merged"));
      return says`Recall ${fixed(num(criterion(r, "T2"), "selected"), 3)}; false alarms down only ${fixed(reduction, 0)}%`;
    },
  },
  {
    id: "16.threat-outcome",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const [p, n] = tally(adaptive("threat"));
      return says`Negative (${n - p} of ${n} fail)`;
    },
  },
  {
    id: "16.relocation",
    doc: REGISTER,
    section: "16",
    statement: () =>
      says`Relocated in ${fixed(num(criterion(adaptive("adaptive-life"), "A1"), "mean_a"), 1)} visits`,
  },
  {
    id: "16.restores",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const subjects = list(adaptive("adaptive-life"), "results.long-life.full.subjects");
      const sizes = subjects.map((s) => {
        if (at(s, "restored_equals_uninterrupted") !== true)
          throw new Error(
            "a restored neural subject differs from its uninterrupted control",
          );
        return list(s, "checkpoints").length;
      });
      if (sizes.length === 0 || new Set(sizes).size !== 1)
        throw new Error("neural subjects do not share a checkpoint count");
      return says`persisted exactly through ${sizes[0]!} restores`;
    },
  },
  {
    id: "16.adaptive-outcome",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const [p, n] = tally(adaptive("adaptive-life"));
      return says`${p} of ${n} criteria pass`;
    },
  },
  {
    id: "16.closed-loop",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const r = adaptive("closed-loop");
      const escape = criterion(r, "CL3"),
        feed = criterion(r, "CL4"),
        threat = criterion(r, "CL6");
      return says`Escapes and feeding ${num(escape, "executed")}/${num(escape, "issued")} and ${num(feed, "executed")}/${num(feed, "issued")}; escaped ${num(threat, "numerator")} of ${num(threat, "denominator")} threats`;
    },
  },
  {
    id: "16.closed-loop-outcome",
    doc: REGISTER,
    section: "16",
    statement: () => {
      const [p, n] = tally(adaptive("closed-loop"));
      return says`${p} of ${n} criteria pass`;
    },
  },
  {
    id: "23.development",
    doc: REGISTER,
    section: "23",
    statement: () => {
      // Use the frozen configuration embedded in the cut, not today's experiment file.
      const r = record("adaptive/feeding-reduced-v783-cut");
      const rates = list(r, "config.dev")
        .filter((c) => "rate_hz" in (c as object))
        .map((c) => num(c, "rate_hz"));
      return says`sugar at ${Math.min(...rates)}–${Math.max(...rates)} Hz and in pulses, ${num(r, "config.cut_trials")} trials each`;
    },
  },
];
