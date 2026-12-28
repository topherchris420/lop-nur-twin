// Human-reported engineering evidence. No experiment execution or admission.
export const checks = [
  { id: "normal", label: "Expected behavior" },
  { id: "failure", label: "Failure and boundary paths" },
  { id: "constraints", label: "Security, accessibility and preservation constraints" },
  { id: "entry", label: "Real entry-point / end-to-end check" },
] as const;
export type CheckId = (typeof checks)[number]["id"];
export type Status = "pass" | "fail" | "not-run";
export type Plan = {
  objective: string;
  baseline: string;
  candidate: string;
  workload: string;
  metric: string;
  unit: string;
  direction: "lower" | "higher";
  target: string;
  falsifier: string;
};
export type Pair = { before: string; after: string };
export type Observation = { status: Status; evidence: string };
export type Observations = Record<CheckId, Observation>;
export const emptyPlan: Plan = {
  objective: "",
  baseline: "",
  candidate: "",
  workload: "",
  metric: "",
  unit: "",
  direction: "lower",
  target: "",
  falsifier: "",
};
export const emptyPairs = (): Pair[] =>
  Array.from({ length: 3 }, () => ({ before: "", after: "" }));
export const emptyChecks = (): Observations => ({
  normal: { status: "not-run", evidence: "" },
  failure: { status: "not-run", evidence: "" },
  constraints: { status: "not-run", evidence: "" },
  entry: { status: "not-run", evidence: "" },
});
const bounded = (value: string, limit = 400) =>
  value.trim().length > 0 && value.length <= limit;
function number(value: string): number | null {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim())) return null;
  const n = Number(value);
  return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : null;
}
export function freezePlan(plan: Plan): Readonly<Plan> | null {
  if (
    !["lower", "higher"].includes(plan.direction) ||
    number(plan.target) === null ||
    !bounded(plan.target, 40) ||
    ![
      plan.objective,
      plan.baseline,
      plan.candidate,
      plan.workload,
      plan.metric,
      plan.unit,
      plan.falsifier,
    ].every((v) => bounded(v)) ||
    plan.baseline.trim() === plan.candidate.trim()
  )
    return null;
  return Object.freeze({ ...plan });
}
function median(values: number[]) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[1]!;
}
export function review(
  plan: Readonly<Plan>,
  pairs: Pair[],
  matched: boolean,
  observations: Observations,
  limitations: string,
  synthetic: boolean,
) {
  const frozen = freezePlan(plan);
  const parsed =
    pairs.length === 3
      ? pairs.map(({ before, after }) => [number(before), number(after)] as const)
      : [];
  const complete =
    parsed.length === 3 && parsed.every(([a, b]) => a !== null && b !== null);
  const comparable = complete && matched && frozen !== null;
  let metric: {
    baselineMedian: number;
    candidateMedian: number;
    delta: number;
    targetMet: boolean;
    improved: boolean;
    allPairsImproved: boolean;
  } | null = null;
  if (comparable) {
    const before = parsed.map((p) => p[0]!);
    const after = parsed.map((p) => p[1]!);
    const a = median(before),
      b = median(after),
      target = number(plan.target)!;
    const better = (x: number, y: number) => (plan.direction === "lower" ? y < x : y > x);
    metric = {
      baselineMedian: a,
      candidateMedian: b,
      delta: b - a,
      targetMet: plan.direction === "lower" ? b <= target : b >= target,
      improved: better(a, b),
      allPairsImproved: before.every((x, i) => better(x, after[i]!)),
    };
  }
  const checklist = checks.map(({ id, label }) => {
    const obs = observations[id];
    const status: Status =
      obs.status === "fail"
        ? "fail"
        : obs.status === "pass" && bounded(obs.evidence)
          ? "pass"
          : "not-run";
    return { id, label, status, evidence: obs.evidence.slice(0, 400) };
  });
  const blocked =
    checklist.some((row) => row.status === "fail") ||
    (metric !== null &&
      (!metric.targetMet || !metric.improved || !metric.allPairsImproved));
  const completeForReview =
    !blocked &&
    metric !== null &&
    checklist.every((row) => row.status === "pass") &&
    bounded(limitations);
  const disposition = blocked
    ? "blocked"
    : completeForReview
      ? "reported-ready-for-human-review"
      : "incomplete";
  return {
    schema: "rain-engineering-review/v1",
    provenance: synthetic ? "synthetic-example" : "human-reported-unverified",
    plan,
    pairs,
    matchedConditionsReported: matched,
    metric,
    checklist,
    limitations: limitations.slice(0, 400),
    disposition,
    grantsAuthority: false,
    scientificEvidence: false,
  } as const;
}
export const syntheticPlan: Plan = {
  objective: "Reduce a fictional preview build's latency without losing checks.",
  baseline: "synthetic baseline A",
  candidate: "synthetic candidate B",
  workload: "Same invented preview workload, three matched repeats",
  metric: "Elapsed time",
  unit: "ms",
  direction: "lower",
  target: "90",
  falsifier:
    "Any failed required check, missed target, or worsening repeat blocks review.",
};
export const syntheticPairs = (): Pair[] => [
  { before: "105", after: "84" },
  { before: "103", after: "86" },
  { before: "108", after: "87" },
];
export function syntheticChecks(): Observations {
  return {
    normal: { status: "pass", evidence: "Synthetic normal case: expected result." },
    failure: {
      status: "fail",
      evidence: "Synthetic boundary case: an error was not recoverable.",
    },
    constraints: { status: "not-run", evidence: "No independent safety test performed." },
    entry: { status: "not-run", evidence: "No real application was launched." },
  };
}
