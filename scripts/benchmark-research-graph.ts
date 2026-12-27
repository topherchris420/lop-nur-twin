/** Local synthetic benchmark. Output goes to stdout, with no experiment ledger. */
import { performance } from "node:perf_hooks";
import { benchmark, problems, summarize } from "../src/bethesda/rain/researchBenchmark";
import { breadthFirst, propagate } from "../src/bethesda/rain/researchTraversal";

const result = benchmark();
const summary = summarize(result.report.cases);
const batches = 8;
let guard = 0;
const timings = Array.from(problems(), ({ prepared, design }, i) => {
  // Same number of calls on both sides. Bound the cost of deep chain traversals.
  const work = result.report.cases[i]!.loop;
  const calls = Math.max(
    8,
    Math.min(
      512,
      Math.ceil(140000 / Math.max(1, work.inspections + work.rounds * design.size)),
    ),
  );
  const queueUs: number[] = [],
    loopUs: number[] = [];
  function measure(fn: typeof breadthFirst) {
    const start = performance.now();
    for (let k = 0; k < calls; k++) {
      const w = fn(prepared, design.limit);
      guard += w.inspections + w.distance[k % design.size]!;
    }
    return ((performance.now() - start) * 1000) / calls;
  }
  // One warmup batch each, then balance first position within every case.
  measure(breadthFirst);
  measure(propagate);
  for (let j = 0; j < batches; j++) {
    if ((i + j) % 2 === 0) {
      queueUs.push(measure(breadthFirst));
      loopUs.push(measure(propagate));
    } else {
      loopUs.push(measure(propagate));
      queueUs.push(measure(breadthFirst));
    }
  }
  return { index: i, calls, queueUs, loopUs };
});
function median(a: number[]) {
  const b = a.slice().sort((x, y) => x - y),
    mid = Math.floor(b.length / 2);
  return (b[mid]! + b[b.length - 1 - mid]!) / 2;
}
const full = timings.filter((t) => result.report.cases[t.index]!.limit !== 4);
const perCase = full.map((t) => ({ queue: median(t.queueUs), loop: median(t.loopUs) }));
const timing = {
  node: process.version,
  platform: process.platform,
  arch: process.arch,
  batches,
  fullBudgetMedianUs: {
    queue: median(perCase.map((r) => r.queue)),
    loop: median(perCase.map((r) => r.loop)),
  },
  fullBudgetPairs: full.length,
  loopFaster: perCase.filter((r) => r.loop < r.queue).length,
  guard,
  timings,
};
console.log(JSON.stringify({ ...result, summary, timing }, null, 2));
if (summary.passed !== summary.pairs) process.exitCode = 1;
