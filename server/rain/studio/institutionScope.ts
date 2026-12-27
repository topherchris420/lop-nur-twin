/** A new contrast, never an extra arm or redraw of either prior study. */
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import { generateCase } from "../../../src/rain/collaboration/evaluation.js";
import { calibrationScope } from "./commonsStudy.js";
import {
  checkInventory,
  priorInventory,
  liveReview,
  type Scope,
} from "./commonsScope.js";
import plan from "./institution-study-v3.json" with { type: "json" };

import {
  teamProtocol as protocol,
  pairCount,
} from "../../../src/bethesda/rain/teamReport.js";
export { protocol };
function design() {
  const commons = calibrationScope();
  if (
    plan.pairs !== pairCount ||
    sha256Json(plan) !== protocol ||
    commons.protocol !== plan.commons
  )
    throw new Error("Study drift. Freeze a new protocol.");
  const arms = plan.pairs * plan.arms.length;
  const { brief } = commons.plan;
  return {
    protocol,
    plan: structuredClone(plan),
    commons: commons.plan,
    limits: {
      arms,
      attempts: arms * brief.turns,
      seconds: arms * brief.seconds,
      reserved: arms * brief.tokens,
      runs: arms * brief.experiments,
    },
  };
}

export function scriptedScope(commit: string) {
  if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("Seal the implementation first");
  return { ...design(), commit, split: "dry" as const, generation: "scripted" as const };
}

export async function teamLiveReview(...args: Parameters<typeof liveReview>) {
  const seal: Scope = await liveReview(...args);
  return { ...seal, ...design() };
}
export type TeamScope =
  ReturnType<typeof scriptedScope> | Awaited<ReturnType<typeof teamLiveReview>>;

const seeds = (digest: string, split: string, count: number) =>
  Array.from({ length: count }, (_, i) =>
    parseInt(sha256(digest + ":" + split + ":" + i).slice(0, 8), 16),
  );

// Keep undrawn splits sealed. A dry run checks their seed identities only.
export function teamInventory(scope: TeamScope, approval: string) {
  const { limits, commons } = design();
  if (
    approval !== sha256Json(scope) ||
    scope.protocol !== protocol ||
    sha256Json(scope.plan) !== protocol ||
    sha256Json(scope.commons) !== plan.commons ||
    sha256Json(scope.limits) !== sha256Json(limits) ||
    (scope.split === "dry"
      ? approval !== sha256Json(scriptedScope(scope.commit))
      : scope.split !== "live" || scope.generation !== "model")
  )
    throw new Error("Review the team study first");
  const previous = priorInventory();
  const dry = seeds(protocol, "dry", plan.pairs);
  const live = seeds(protocol, "live", plan.pairs);
  const all = [
    ...previous.flatMap((p) => ("seed" in p ? [p.seed] : [])),
    ...seeds(plan.commons, "live", commons.pairs),
    ...dry,
    ...live,
  ];
  if (new Set(all).size !== all.length) throw new Error("Repeated study seed");
  const draw = (seed: number, i: number) => generateCase("held_out", i, seed);
  if (scope.split === "live") previous.push(...dry.map(draw));
  return checkInventory(previous, (scope.split === "live" ? live : dry).map(draw));
}
