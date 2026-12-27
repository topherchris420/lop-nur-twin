import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ResearchGraph from "./ResearchGraph";
import { sample } from "./observatoryNetwork";
import { benchmark, families, fixture, summarize } from "./researchBenchmark";
import {
  bounds,
  breadthFirst,
  certified,
  prepare,
  propagate,
  route,
  sameAnswer,
  type Direction,
  type Network,
  type ResearchLink,
} from "./researchTraversal";

const directions = ["inputs", "dependents"] as const;
// Independent all-pairs oracle over the original edge list. No shared adjacency,
// masking, ordering, or frontier code with the two visitors.
function floyd(graph: Network) {
  const index = graph.nodes.map((n) => n.id).sort();
  const d = index.map((u) => index.map((v) => (u === v ? 0 : Infinity)));
  for (const e of graph.edges) {
    if (!["requires", "assumes", "tests"].includes(e.relation) || e.from === e.to)
      continue;
    d[index.indexOf(e.from)]![index.indexOf(e.to)] = 1;
  }
  for (const k of d.keys())
    for (const i of d.keys())
      for (const j of d.keys()) d[i]![j] = Math.min(d[i]![j]!, d[i]![k]! + d[k]![j]!);
  return { d, index };
}
function check(graph: Network, starts: string[], limits: number[]) {
  const { d, index } = floyd(graph);
  for (const start of starts)
    for (const direction of directions) {
      const s = index.indexOf(start),
        g = prepare(graph, start, direction);
      for (const limit of limits) {
        const a = breadthFirst(g, limit),
          b = propagate(g, limit);
        const expected = index.map((_, i) =>
          direction === "inputs" ? d[s]![i]! : d[i]![s]!,
        );
        if (
          !sameAnswer(a, b) ||
          !certified(g, a, limit) ||
          !certified(g, b, limit) ||
          expected.some(
            (v, i) =>
              a.distance[i] !== (v <= limit ? v : -1) ||
              (a.complete && v > limit && Number.isFinite(v)),
          ) ||
          (limit >= index.length - 1 && !a.complete)
        )
          throw new Error(
            JSON.stringify({ start, direction, limit, expected, graph, a, b }),
          );
      }
    }
}

describe("Research Observatory · synthetic networks only", () => {
  it("checks all 512 directed three-record graphs, including loops, against Floyd-Warshall", () => {
    const nodes = ["a", "b", "c"].map((id) => ({ id }));
    for (let mask = 0; mask < 512; mask++) {
      const edges: ResearchLink[] = [];
      for (let k = 0; k < 9; k++)
        if (mask & (1 << k))
          edges.push({
            id: "L" + k,
            from: nodes[Math.floor(k / 3)]!.id,
            to: nodes[k % 3]!.id,
            relation: "requires",
          });
      check({ nodes, edges }, ["a", "b", "c"], [0, 1, 2]);
    }
  });
  it("cross-checks separate seeds, both directions and every synthetic family", () => {
    for (const family of families)
      for (const seed of [17, 9887, 23456]) {
        const g = fixture(family, 23, seed);
        check(
          g,
          g.nodes.map((n) => n.id),
          [0, 1, 4, 22],
        );
      }
  });
  it("reports an incomplete search separately from a disconnected graph", () => {
    const graph = fixture("Islands", 16, 17);
    const g = prepare(graph, graph.nodes[0]!.id, "dependents");
    for (const run of [breadthFirst, propagate]) {
      const partial = run(g, 1),
        full = run(g, 15);
      expect(partial.complete).toBe(false);
      expect(partial.distance.filter((x) => x === 1)).toHaveLength(1);
      expect(certified(g, { ...partial, complete: true }, 1)).toBe(false);
      expect(full.complete).toBe(true);
      expect(full.distance.filter((d) => d < 0)).toHaveLength(8);
      expect(route(g, full, graph.nodes[15]!.id)).toBeNull();
      expect(route(g, full, graph.nodes[0]!.id)).toEqual([]);
    }
  });
  it("keeps challenges outside dependency paths and preserves alternate routes", () => {
    const before = structuredClone(sample);
    const path = (start: string, direction: Direction, end: string, omit?: string) => {
      const g = prepare(sample, start, direction, omit);
      return route(g, propagate(g, 9), end);
    };
    expect(path("clock", "dependents", "paperA")).toEqual(["L01", "L03", "L07"]);
    expect(path("paperA", "inputs", "clock")).toEqual(["L07", "L03", "L01"]);
    expect(path("clock", "dependents", "paperA", "L01")).toEqual(["L02", "L06", "L08"]);
    expect(path("clock", "dependents", "pulse", "L01")).toBeNull();
    expect(path("clock", "dependents", "warning")).toBeNull();
    expect(sample).toEqual(before);
  });
  it("breaks tied paths by edge ID even with shuffled records and parallel links", () => {
    const extra = { ...sample.edges[0]!, id: "A" };
    for (const reverse of [true, false]) {
      const edges = [...sample.edges, extra],
        nodes = [...sample.nodes];
      const g = prepare(
        {
          edges: reverse ? edges.reverse() : edges,
          nodes: reverse ? nodes : nodes.reverse(),
        },
        "clock",
        "dependents",
      );
      for (const run of [breadthFirst, propagate]) {
        const w = run(g, 4);
        expect(route(g, w, "joint")).toEqual(["A", "L05"]);
        w.via[g.ids.indexOf("echo")] = g.arcs.findIndex((e) => e.id === "L01");
        expect(certified(g, w, 4)).toBe(false);
      }
    }
  });
  it("keeps one hop per pass and accounts for failed scans", () => {
    const graph = fixture("Chain", 8, 7),
      g = prepare(graph, graph.nodes[0]!.id, "dependents");
    const a = breadthFirst(g, 7),
      b = propagate(g, 7);
    expect(a.inspections).toBe(7);
    expect(b.inspections).toBe(49);
    expect(b.rounds).toBe(7);
    expect(certified(g, b, 7)).toBe(true);
    b.distance[g.ids.indexOf(graph.nodes[7]!.id)] = 1;
    expect(sameAnswer(a, b)).toBe(false);
    expect(certified(g, b, 7)).toBe(false);
  });
  it("rejects invalid graphs and budgets without truncation", () => {
    const run = (graph: Network) => prepare(graph, "clock", "inputs");
    const { nodes, edges } = sample;
    for (const bad of [
      { nodes: [], edges: [] },
      { nodes: [...nodes, ...nodes], edges },
      { nodes, edges: [...edges, ...edges] },
      { nodes, edges: [{ ...edges[0]!, to: "missing" }] },
      { nodes: Array(bounds.nodes + 1).fill(nodes[0]), edges: [] },
      { nodes, edges: Array(bounds.edges + 1).fill(edges[0]) },
    ])
      expect(() => run(bad)).toThrow();
    expect(() => prepare(sample, "bad", "inputs")).toThrow();
    expect(() => prepare(sample, "clock", "inputs", "L11")).toThrow();
    for (const f of [propagate, breadthFirst])
      for (const limit of [-1, 1.1, Infinity, NaN, 257])
        expect(() => f(run(sample), limit)).toThrow();
  });
  it("reproduces all matched cases including incomplete answers and work counts", () => {
    const a = benchmark(),
      b = benchmark();
    expect(a.digest).toBe(b.digest);
    expect(
      new Set(
        a.report.cases.map((c) =>
          [c.family, c.size, c.seed, c.direction, c.limit].join("/"),
        ),
      ).size,
    ).toBe(240);
    expect(summarize(a.report.cases)).toEqual({
      pairs: 240,
      passed: 240,
      capped: 87,
      queue: 60076,
      loop: 792783,
    });
    expect(
      a.report.cases.every(
        (c) =>
          c.loop.rounds === c.queue.rounds &&
          c.loop.inspections === c.links * c.loop.rounds,
      ),
    ).toBe(true);
  });
  it("marks the sample and keeps it independent of live data and evaluation", () => {
    const html = renderToStaticMarkup(createElement(ResearchGraph));
    expect(html).toContain("Synthetic research graphs");
    expect(html).toContain("Drift warning");
    expect(html).toContain("No model or live study");
    expect(html).not.toContain("of 240 pairs passed");
    for (const file of [
      "ResearchGraph.tsx",
      "researchTraversal.ts",
      "researchBenchmark.ts",
      "observatoryNetwork.ts",
    ]) {
      const source = readFileSync(new URL(file, import.meta.url), "utf8");
      expect(source).not.toMatch(
        /fetch\(|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|commonsLive|studioProtocol|corpus.json|authorization|\.\/fixtures/,
      );
    }
  });
});
