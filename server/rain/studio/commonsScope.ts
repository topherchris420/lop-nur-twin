import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import {
  ASSUMPTION_PROTOCOL,
  ASSUMPTION_PROTOCOL_SHA256,
  heldOutSystems,
} from "../../../src/rain/collaboration/episode.js";
import { generateCase, type Case } from "../../../src/rain/collaboration/evaluation.js";
import { calibrationCases, calibrationScope, priorCases } from "./commonsStudy.js";
import { configured } from "./provider.js";
import inherited from "./study-v1.json" with { type: "json" };

const fields = [
  "weights",
  "tokenizer",
  "template",
  "runtime",
  "settings",
  "hardware",
] as const;
type Manifest = Record<(typeof fields)[number], string>;

// Operator attestations, never paths, credentials or model contents.
export async function liveReview(
  env: NodeJS.ProcessEnv,
  commit: string,
  manifest: unknown,
) {
  const { protocol, plan } = calibrationScope();
  const local = await configured(env);
  if (
    !local ||
    env.RAIN_MEETING_PRIVACY !== "local" ||
    !/^([a-f0-9]{40})$/.test(commit) ||
    !manifest ||
    typeof manifest !== "object" ||
    Object.keys(manifest).length !== fields.length ||
    !fields.every((k) => {
      const v: unknown = Object.getOwnPropertyDescriptor(manifest, k)?.value;
      return typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
    }) ||
    inherited.completion !== plan.completion
  )
    throw new Error("Incomplete local study seal");
  new URL(local.baseUrl); // Also reject out-of-range ports.
  const arms = plan.pairs * plan.arms.length;
  return {
    protocol,
    plan,
    split: "live" as const,
    generation: "model" as const,
    commit,
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    manifest: structuredClone(manifest) as Manifest,
    local,
    temperature: 0,
    maxTokens: plan.completion,
    context: "fresh stateless requests, no tools or forwarding",
    limits: {
      arms,
      attempts: arms * plan.brief.turns,
      seconds: arms * plan.brief.seconds,
      reserved: arms * plan.brief.tokens,
      runs: arms * plan.brief.experiments,
    },
  };
}
export type Scope = Awaited<ReturnType<typeof liveReview>>;

type Identity = Pick<Case, "system"> & { seed?: number };
export function checkInventory(previous: Identity[], subjects: Case[]) {
  const seeds = new Set<number>(),
    systems = new Set<string>();
  for (const { seed, system } of [...previous, ...subjects]) {
    const key = sha256Json(system);
    if (systems.has(key) || (seed !== undefined && seeds.has(seed)))
      throw new Error("Repeated seed or rounded system");
    systems.add(key);
    if (seed !== undefined) seeds.add(seed);
  }
  return subjects.map((subject) => {
    const { mass, stiffness, damping } = subject.system;
    const d = (w: number) => (stiffness - mass * w * w) ** 2 + (damping * w) ** 2;
    const ratio = Math.sqrt(d(subject.omega_b) / d(subject.omega_a));
    const truth = ratio >= 1.005 ? "true" : ratio <= 0.995 ? "false" : "indeterminate";
    if (
      !Number.isFinite(ratio) ||
      !Number.isFinite(subject.steady_ratio) ||
      Math.abs(ratio - subject.steady_ratio) > 1e-10 * Math.max(1, ratio) ||
      truth !== subject.truth
    )
      throw new Error("Independent answer failed reproduction");
    return { subject, ratio };
  });
}

// This is the sole reserved draw site. No draw at module load or scope review.
export function approvedInventory(scope: Scope, approval: string) {
  const { protocol, plan } = calibrationScope();
  if (
    scope.split !== "live" ||
    scope.protocol !== protocol ||
    sha256Json(scope) !== approval ||
    sha256Json(scope.plan) !== protocol
  )
    throw new Error("Review live scope first");
  const seed = (prefix: string, i: number) =>
    parseInt(sha256(prefix + ":" + i).slice(0, 8), 16);
  const previous = priorInventory();
  return checkInventory(
    previous,
    Array.from({ length: plan.pairs }, (_, i) =>
      generateCase("held_out", i, seed(protocol + ":live", i)),
    ),
  );
}

// Draws already available to the host. No reserved v2 live cases.
export function priorInventory() {
  const seed = (prefix: string, i: number) =>
    parseInt(sha256(prefix + ":" + i).slice(0, 8), 16);
  return [
    ...priorCases(),
    { system: ASSUMPTION_PROTOCOL.exploratory_episode.oscillator },
    ...heldOutSystems().map(({ oscillator }, i) => ({
      system: oscillator,
      seed: seed(ASSUMPTION_PROTOCOL_SHA256 + ":held-out", i),
    })),
    ...calibrationCases().map((row) => row.subject),
  ];
}
