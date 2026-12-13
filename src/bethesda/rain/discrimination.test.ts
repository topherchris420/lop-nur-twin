import { describe, expect, it } from "vitest";
import { METRIC_IDS, METRIC_LABELS, type MetricId } from "./contracts";
import { competition, observe, optimize, sustained } from "./discrimination";

function grid() {
  const candidates = [100, 200, 300].flatMap((time) =>
    METRIC_IDS.map((metric) => ({
      metric: METRIC_LABELS[metric],
      time,
      deltas: [0, 0, 0] as (number | null)[],
    })),
  );
  const panel = { seeds: [101, 202, 303], primary: "leaving" as const, candidates };
  const set = (id: MetricId, time: number, values: (number | null)[]) => {
    candidates.find(
      (row) => row.metric === METRIC_LABELS[id] && row.time === time,
    )!.deltas = values;
  };
  return { panel, set };
}
describe("prospective two-channel screen", () => {
  it("separates four rival pairs with one probe, all six with two, with earliest equally accurate finish", () => {
    const { panel, set } = grid();
    for (const t of [200, 300]) set("leaving", t, [3, 0, -4]);
    for (const t of [100, 200]) set("vehicles_held", t, [0, 1, -1]);
    const before = structuredClone(panel);
    expect(optimize(panel, 1)).toMatchObject({ separated: 4, considered: 21 });
    const chosen = optimize(panel, 2)!;
    expect(chosen).toMatchObject({
      correct: 6,
      errors: 0,
      separated: 6,
      latency: 200,
      considered: 75,
    });
    expect(chosen.probes.map((p) => [p.metric, p.time])).toEqual([
      ["leaving", 200],
      ["vehicles_held", 100],
    ]);
    expect(chosen.rivals.map((r) => r.supporting)).toEqual([[101], [], [202], [303]]);
    expect(chosen.rivals[0]).toMatchObject({
      status: "contested",
      contradicting: [202, 303],
    });
    expect(
      chosen.rivals.every(
        (r) => r.falsifier && r.uncertainty && r.assumption && r.predictions.length === 2,
      ),
    ).toBe(true);
    expect(panel).toEqual(before);
    expect(optimize(structuredClone(panel), 2)).toEqual(chosen);
  });
  it("does not confuse a spike, a missing value or alternating metrics with persistence", () => {
    const { panel, set } = grid();
    set("leaving", 100, [3, 0, null]);
    set("vehicles_held", 200, [2, null, 0]);
    set("watching", 300, [3, 3, 3]);
    expect(sustained(panel)).toEqual([
      { primary: false, secondary: false },
      { primary: false, secondary: null },
      { primary: null, secondary: false },
    ]);
    expect(
      optimize(panel, 2)!.probes.every((p) => p.time !== 100 || p.metric !== "leaving"),
    ).toBe(true);
    for (const t of [100, 200, 300]) set("leaving", t, [null, null, null]);
    expect(optimize(panel, 2)).toBeNull();
  });
  it("keeps a null control negative and a missing held-out probe unresolved", () => {
    const { panel, set } = grid();
    const plan = optimize(panel, 2)!;
    expect(plan.rivals[1]!.status).toBe("consistent");
    set("leaving", 100, [null, 0, 0]);
    const obs = observe(panel, plan.probes);
    expect(competition(panel.seeds, obs.patterns, plan.probes)[1]).toMatchObject({
      unknown: [101],
      status: "unresolved",
    });
    expect(() => observe(panel, [{ ...plan.probes[0]!, time: 999 }])).toThrow();
  });
  it("refuses unsupported costs, duplicate seeds and repeated or absent cells", () => {
    const { panel } = grid();
    for (const n of [NaN, -1, 0, 1.5, 3]) expect(() => optimize(panel, n)).toThrow();
    expect(() => optimize({ ...panel, seeds: [101, 101, 303] }, 2)).toThrow();
    expect(() =>
      optimize({ ...panel, candidates: panel.candidates.slice(1) }, 1),
    ).toThrow();
    panel.candidates.push(panel.candidates[0]!);
    expect(() => optimize(panel, 2)).toThrow();
  });
});
