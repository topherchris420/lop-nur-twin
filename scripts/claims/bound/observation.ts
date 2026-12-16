/**
 * README section 03, "The observation that missed the failure": which single
 * reading separates every changed pair, and which one is chosen when the pair
 * under test is held out.
 *
 * Records: the paired research flies in docs/benchmarks/echo-collision/
 * 2026-11-03/flies/, read by `collisionPairs`. The plan is the wall test's own
 * (`trialPlan` in src/guide/collision/trials.ts, the same function the lab and
 * `scripts/observation-audit.ts --collision` use).
 */
import { trialPlan } from "../../../src/guide/collision/trials.js";
import type { Binding } from "../check.js";
import { README } from "../documents.js";
import { grouped, says } from "../statement.js";
import { collisionPairs } from "./collision.js";

const INSIDE = "Seconds inside";

function plan() {
  const { pairs } = collisionPairs();
  const result = trialPlan(pairs);
  // The pair the held-out search missed: changed, but "no difference" when
  // its own column was left out of the fit.
  const missed = result.folds.filter(
    (f) => result.changed.includes(f.seed) && f.result === "no difference",
  );
  if (missed.length !== 1)
    throw new Error(`expected one missed pair, found ${missed.length}`);
  const fold = missed[0]!;
  const pair = pairs.find((p) => p.seed === fold.seed)!;
  const hours = pair.old.intervals.map((x) => x.hour);
  const width = hours[1]! - hours[0]!;
  if (hours.some((h, i) => h !== hours[0]! + i * width))
    throw new Error("the trial periods are not evenly spaced");
  const at = (hour: number) => {
    const i = hours.indexOf(hour);
    if (i < 0) throw new Error(`no period ends at hour ${hour}`);
    return { old: pair.old.intervals[i]!, repaired: pair.repaired.intervals[i]! };
  };
  return { result, fold, width, at };
}

/** The one reading the plan names; anything else is a plan this sentence does not describe. */
function single(readings: readonly { time: number; metric: string }[]) {
  if (readings.length !== 1 || readings[0]!.metric !== INSIDE)
    throw new Error(`expected one "${INSIDE}" reading, found ${readings.length}`);
  return readings[0]!.time;
}

export const observation: readonly Binding[] = [
  {
    id: "readme.03.all-seeds",
    doc: README,
    section: "03",
    model: "src/guide/collision/trials.ts",
    statement: () => {
      const { result, width, at } = plan();
      const full = result.frontier.find((f) => f.count === result.changed.length);
      if (!full) throw new Error("no plan separates every changed pair");
      const hour = single(full.readings);
      const { old, repaired } = at(hour);
      if (repaired.insideS !== 0) throw new Error("the repaired fly was inside");
      return says`**With all seeds** selects hours ${hour - width}–${hour}. The fly under the old physics spent **${grouped(old.insideS)} seconds** inside a solid. Its counterpart stayed outside.`;
    },
  },
  {
    id: "readme.03.held-out",
    doc: README,
    section: "03",
    model: "src/guide/collision/trials.ts",
    statement: () => {
      const { fold, width, at } = plan();
      const hour = single(fold.readings);
      const { old, repaired } = at(hour);
      if (old.insideS !== 0 || repaired.insideS !== 0)
        throw new Error("a fly was inside at the held-out reading");
      return says`**Without ${fold.seed}** selects hours ${hour - width}–${hour}. Both flies were still outside.`;
    },
  },
];
