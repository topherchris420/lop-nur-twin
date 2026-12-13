/** Retrospective experimental design. One reading means one metric at one
 * relative time, compared across all matched pairs. A difference is exact at
 * the stored precision. Neither a statistical test nor an admission rule. */
export interface Reading {
  time: number;
  metric: string;
  // Each column is the treatment minus its paired control, or unknown.
  deltas: (number | null)[];
}

export interface Witness {
  time: number;
  metric: string;
  seeds: number[];
}

const size = (mask: number) => {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
};

/** Exact set cover on at most 12 columns (4096 states). In chronological
 * order, first arrival breaks equal-cost ties by earliest finish, then the
 * stable order of the input. Never use the omitted column to break a tie. */
function optimize(masks: number[], columns: number) {
  const best = new Map<number, number[]>([[0, []]]);
  const seen = new Set<number>([0]);
  masks.forEach((m, i) => {
    const bits = m & columns;
    if (seen.has(bits)) return;
    seen.add(bits);
    for (const [covered, plan] of [...best]) {
      const next = covered | bits;
      const previous = best.get(next);
      if (!previous || plan.length + 1 < previous.length) best.set(next, [...plan, i]);
    }
  });
  const byCost = new Map<number, { plan: number[]; count: number }>();
  for (const [covered, plan] of best) {
    const count = size(covered),
      prev = byCost.get(plan.length);
    if (
      !prev ||
      count > prev.count ||
      (count === prev.count && plan.at(-1)! < prev.plan.at(-1)!)
    )
      byCost.set(plan.length, { plan, count });
  }
  // Keep only strictly improving budgets.
  let most = -1;
  return [...byCost.values()]
    .sort((a, b) => a.plan.length - b.plan.length)
    .filter(({ count }) => {
      if (count <= most) return false;
      most = count;
      return true;
    });
}

export function witnessPlan(seeds: readonly number[], readings: readonly Reading[]) {
  if (
    !seeds.length ||
    seeds.length > 12 ||
    new Set(seeds).size !== seeds.length ||
    !seeds.every(Number.isSafeInteger) ||
    !readings.length ||
    readings.length > 256
  )
    throw new Error("Expected 1–12 distinct seeds and 1–256 readings");
  const keys = new Set<string>();
  let missing = 0;
  const ordered = [...readings].sort((a, b) => a.time - b.time);
  const masks = ordered.map(({ deltas, time, metric }) => {
    const key = JSON.stringify([time, metric]);
    if (
      !metric ||
      !Number.isSafeInteger(time) ||
      time < 0 ||
      keys.has(key) ||
      deltas.length !== seeds.length
    )
      throw new Error("Invalid, unpaired or repeated reading");
    keys.add(key);
    let mask = 0;
    for (let i = 0; i < seeds.length; i++) {
      const value = deltas[i];
      if (value === null) missing |= 1 << i;
      else if (!Number.isFinite(value)) throw new Error("Invalid measurement");
      else if (value !== 0) mask |= 1 << i;
    }
    return mask;
  });
  const all = (1 << seeds.length) - 1;
  const changed = masks.reduce((a, b) => a | b, 0);
  const members = (mask: number) => seeds.filter((_, i) => mask & (1 << i));
  const frontier = optimize(masks, all).map(({ plan, count }) => ({
    count,
    readings: plan.map((i): Witness => ({
      metric: ordered[i]!.metric,
      time: ordered[i]!.time,
      seeds: members(masks[i]!),
    })),
  }));
  // Re-fit from scratch with one column removed. Score only the omitted
  // seed. An unmeasured comparison can never become an observed tie.
  const folds = seeds.map((seed, i) => {
    const bit = 1 << i;
    const plan = optimize(masks, all ^ bit).at(-1)!.plan;
    const hit = plan.some((j) => masks[j]! & bit);
    const unknown = plan.some((j) => ordered[j]!.deltas[i] === null);
    return {
      seed,
      readings: plan.map((j) => ({ time: ordered[j]!.time, metric: ordered[j]!.metric })),
      result: hit
        ? "seen"
        : !plan.length
          ? "no plan"
          : unknown
            ? "unknown"
            : "no difference",
    };
  });
  return {
    frontier,
    folds,
    changed: members(changed),
    tied: members(all & ~changed & ~missing),
    unresolved: members(missing & ~changed),
  };
}
export type WitnessPlan = ReturnType<typeof witnessPlan>;
