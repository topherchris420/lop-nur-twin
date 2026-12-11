import { TEST_SEEDS } from "./model";
import { makePairedReplay, type PulseRule } from "./pairedReplay";

export const outcomes = {
  added: "Escape only with pulse",
  earlier: "Earlier escape",
  same: "Same outcome and timing",
  withheld: "Pulse withheld",
  later: "Later escape",
  lost: "Escape only without pulse",
};

type Outcome = keyof typeof outcomes;
function result(pair: ReturnType<typeof makePairedReplay>): Outcome {
  const a = pair.sham.firstEscape,
    b = pair.selected.firstEscape;
  if (!pair.selected.pulse) return "withheld";
  if (a === b) return "same";
  if (a === null) return "added";
  if (b === null) return "lost";
  return b < a ? "earlier" : "later";
}

/** Group held-out trials by the first crossing of the existing threshold.
 * The decoder has already been fitted on the disjoint calibration set. */
export function sweep(rule: PulseRule, threshold: number) {
  const groups: Record<Outcome, number[]> = {
    added: [],
    earlier: [],
    same: [],
    withheld: [],
    later: [],
    lost: [],
  };
  for (const seed of TEST_SEEDS) {
    groups[result(makePairedReplay(seed, rule, threshold))].push(seed);
  }
  return (Object.keys(outcomes) as Outcome[])
    .map((key) => ({ key, label: outcomes[key], seeds: groups[key] }))
    .filter((group) => group.seeds.length);
}
