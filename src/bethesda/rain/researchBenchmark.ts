import { mulberry32 } from "../../lib/noise";
import { sha256Json } from "../../rain/sha256";
import {
  breadthFirst,
  certified,
  prepare,
  propagate,
  sameAnswer,
  type Network,
  type ResearchLink,
  type Walk,
} from "./researchTraversal";

export const families = ["Chain", "Branches", "Cycles", "Islands", "Dense"] as const;
export type Family = (typeof families)[number];
export const sizes = [16, 64, 192] as const;
export const seeds = [1021, 2081, 3083, 4091] as const;

/** Synthetic dependencies. IDs are shuffled independently of logical order. */
export function fixture(family: Family, n: number, seed: number) {
  if (
    !families.includes(family) ||
    !Number.isSafeInteger(n) ||
    n < 4 ||
    n > 192 ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 0xffffffff
  )
    throw new Error("Invalid synthetic design");
  const random = mulberry32(seed);
  const names = Array.from({ length: n }, (_, i) => "r" + i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [names[i], names[j]] = [names[j]!, names[i]!];
  }
  const edges: ResearchLink[] = [];
  const seen = new Set<string>();
  function add(i: number, j: number, relation: ResearchLink["relation"] = "requires") {
    const id = names[i] + "-" + names[j] + "-" + relation;
    if (seen.has(id)) return;
    seen.add(id);
    edges.push({ from: names[i]!, to: names[j]!, id, relation });
  }
  const split = Math.floor(n / 2);
  for (let i = 1; i < n; i++) {
    if (family === "Islands" && i === split) continue;
    const parent = family === "Branches" ? Math.floor((i - 1) / 2) : i - 1;
    add(i, parent, i % 3 === 1 ? "assumes" : i % 3 === 2 ? "tests" : "requires");
    if (family === "Branches" && parent > 0 && parent % 2 === 1) add(i, parent - 1);
    if (family === "Cycles") add(parent, i);
    if (family === "Dense" || family === "Cycles") {
      const fan = family === "Dense" ? 14 : 1;
      for (let k = 0; k < fan; k++) add(i, Math.floor(random() * n));
    }
  }
  // An objection must not create a shortcut or connect the islands.
  add(n - 1, 0, "contradicts");
  return { nodes: names.map((id) => ({ id })), edges } satisfies Network;
}

export function* problems() {
  for (const family of families)
    for (const size of sizes)
      for (const seed of seeds) {
        const graph = fixture(family, size, seed);
        for (const direction of ["dependents", "inputs"] as const) {
          const start = graph.nodes[direction === "dependents" ? 0 : size - 1]!.id;
          const prepared = prepare(graph, start, direction);
          for (const limit of [4, size - 1]) {
            const design = { family, size, seed, direction, start, limit };
            yield { design, prepared };
          }
        }
      }
}
function metrics(w: Walk) {
  const reached = w.distance.filter((d) => d >= 0).length;
  return { complete: w.complete, reached, rounds: w.rounds, inspections: w.inspections };
}
export function benchmark() {
  const cases = Array.from(problems(), ({ design, prepared: g }) => {
    const a = breadthFirst(g, design.limit),
      b = propagate(g, design.limit);
    const match = sameAnswer(a, b);
    const queueCertified = certified(g, a, design.limit),
      loopCertified = certified(g, b, design.limit);
    const answer = (w: Walk) => ({
      distance: [...w.distance],
      via: [...w.via],
      complete: w.complete,
    });
    return {
      ...design,
      links: g.arcs.length,
      queue: metrics(a),
      loop: metrics(b),
      match,
      queueCertified,
      loopCertified,
      answerDigest: sha256Json(answer(a)),
      failure:
        match && queueCertified && loopCertified
          ? null
          : { queue: answer(a), loop: answer(b) },
    };
  });
  const report = {
    schema: "research-traversal/v1",
    source: "Synthetic graphs only",
    cases,
  };
  return { report, digest: sha256Json(report) };
}
export type Trial = ReturnType<typeof benchmark>["report"]["cases"][number];
export function summarize(cases: Trial[]) {
  return {
    pairs: cases.length,
    passed: cases.filter((c) => !c.failure).length,
    capped: cases.filter((c) => !c.queue.complete || !c.loop.complete).length,
    queue: cases.reduce((s, c) => s + c.queue.inspections, 0),
    loop: cases.reduce((s, c) => s + c.loop.inspections, 0),
  };
}
