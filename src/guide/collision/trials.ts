import { witnessPlan } from "../../bethesda/rain/witnessPlan.js";
import type { CollisionArchive } from "./probes.js";

export function trialPlan(pairs: CollisionArchive["pairs"]) {
  const rows = pairs[0]!.old.intervals.flatMap(({ hour }, i) =>
    (["meals", "insideS"] as const).map((metric) => ({
      time: hour,
      metric: metric === "meals" ? "Meals" : "Seconds inside",
      deltas: pairs.map(
        ({ old, repaired }) => repaired.intervals[i]![metric] - old.intervals[i]![metric],
      ),
    })),
  );
  return witnessPlan(
    pairs.map((p) => p.seed),
    rows,
  );
}
