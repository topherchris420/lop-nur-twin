import { describe, it, expect } from "vitest";
import results from "../docs/benchmarks/rain-screen/results.json";
import grids from "../docs/benchmarks/rain-screen/grids.json";
import { sha256Json } from "../src/rain/sha256";
import { METRIC_IDS, METRIC_LABELS, type MetricId } from "../src/bethesda/rain/contracts";
import { SEED_PANELS } from "../src/bethesda/rain/standing";
import {
  FLOORS,
  observe,
  optimize,
  sustained,
} from "../src/bethesda/rain/discrimination";

describe("rescore the published paired comparison", () => {
  it("recovers the frozen screens from pilot deltas, then checks held-out responses", () => {
    const rows = results.enhanced.rows;
    expect(new Set(rows.map((r) => r.design)).size).toBe(22);
    const grid = (row: (typeof rows)[number]) => {
      const raw = grids.find((g) => g.design === row.design)!;
      const candidates = raw.deltas.map((deltas, i) => ({
        metric: METRIC_LABELS[METRIC_IDS[i % 7]!],
        time: 100 * (1 + Math.floor(i / 7)),
        deltas,
      }));
      expect(sha256Json(candidates)).toBe(row.grid);
      expect(results.baseline.rows.find((x) => x.design === row.design)).toMatchObject({
        grid: row.grid,
        verdict: row.verdict,
      });
      const seeds =
        row.panel === "primary" ? SEED_PANELS.primary : SEED_PANELS.replication;
      return {
        seeds: [...seeds],
        candidates,
        primary: row.primary as MetricId,
        native: raw.native,
      };
    };
    for (const row of rows) {
      const s = row.screen;
      if (!s) continue;
      const pilot = rows.find((p) => p.record === s.source)!;
      expect(pilot.position).toBeLessThan(row.position);
      expect(pilot.option).toBe(row.option);
      expect(pilot.panel).toBe("primary");
      expect(row.panel).toBe("replication");
      const choice = optimize(grid(pilot), 2)!;
      expect(choice.probes).toEqual(s.probes);
      const held = grid(row);
      const seen = observe(held, choice.probes);
      expect(seen.rows).toEqual(s.observed);
      const truth = sustained(held);
      for (const [i, pair] of s.pairs.entries()) {
        expect(pair.seed).toBe(held.seeds[i]);
        expect(pair.reference).toEqual(truth[i]);
        const any = (x: (typeof truth)[number]) =>
          x.primary || x.secondary
            ? true
            : x.primary === null || x.secondary === null
              ? null
              : false;
        expect(pair.truth).toBe(any(truth[i]!));
        expect(pair.enhanced).toBe(any(seen.patterns[i]!));
        const v = held.native[i]!;
        expect(pair.baseline).toBe(
          v === null ? null : Math.abs(v) >= FLOORS[held.primary],
        );
      }
      expect(s.controls[0]).toEqual({ positive: 0, truth: 0 });
      expect(s.controls[1]).toEqual({ positive: 3, truth: 0 });
    }
  });
  it("counts each seed once per condition and never promotes missing data", () => {
    const pairs = results.enhanced.rows.map((r) => r.screen?.pairs ?? []).flat();
    expect(pairs).toHaveLength(33);
    for (const key of ["baseline", "sparse", "enhanced"] as const) {
      const correct = pairs.filter((p) => p.truth !== null && p.truth === p[key]);
      expect(results.counts[key].successes).toBe(correct.length);
      expect(results.counts[key].fp).toBe(
        pairs.filter((p) => p.truth === false && p[key] === true).length,
      );
      expect(results.counts[key].fn).toBe(
        pairs.filter((p) => p.truth === true && p[key] === false).length,
      );
    }
  });

  it("separates the cost of action ordering from the readout in a post hoc replay", () => {
    const order = results.baseline.rows;
    const hits = order.map((row) => {
      const matched = results.enhanced.rows.find((x) => x.design === row.design)!;
      if (!matched.screen) return 0;
      const pilot = order.find((x) => x.option === row.option && x.panel === "primary")!;
      expect(pilot.position).toBeLessThan(row.position);
      return matched.screen.pairs.filter((p) => p.truth && p.enhanced).length;
    });
    expect(hits.findIndex((n) => n > 0) + 1).toBe(2);
    expect(hits.slice(0, 10).reduce((a, b) => a + b, 0)).toBe(9);
    expect(hits.reduce((a, b) => a + b, 0)).toBe(21);
  });
});
