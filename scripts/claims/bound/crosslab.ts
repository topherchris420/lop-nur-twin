/**
 * README section 04: the CIRCLE and TRIAD component ablation and the
 * finite-clock decision rule.
 */
import type { Binding } from "../check.js";
import { README } from "../documents.js";
import { at, keys, num, readJson, readText, str } from "../records.js";
import { fixed, percent, says, whole } from "../statement.js";

const ABLATION = "experiments/crosslab/component-ablation";
const NOTEBOOK = "docs/finite_clock_discrimination.ipynb";

/**
 * The combined system is the arm with motion-masked reconstruction, the
 * calibrated TRIAD gate and freshness off (`CIRCLE + TRIAD` in the record's
 * REPORT.md). A stratum has a pulse when its correct yield is defined.
 */
function ablation(): { minimum: number } {
  const protocol = readJson(`${ABLATION}/protocol.json`);
  const result = readJson(`${ABLATION}/record/result.json`);
  const minimum = num(protocol, "minimum_coverage");
  const arms = keys(result, "arm_definitions").filter((k) => {
    const d = at(result, ["arm_definitions", k]);
    return (
      str(d, "freshness") === "off" &&
      str(d, "gate") === "triad_calibrated" &&
      str(d, "reconstruction") === "motion_masked"
    );
  });
  if (arms.length !== 1)
    throw new Error(`expected one combined arm, found ${arms.length}`);
  const strata = keys(result, "strata").map((s) =>
    at(result, ["strata", s, "arms", arms[0]!]),
  );
  const pulsed = strata.filter((a) => at(a, "correct_accepted_per_scheduled") !== null);
  if (pulsed.length === 0) throw new Error("no stratum with a pulse");
  for (const a of pulsed)
    if (num(a, "accepted") / num(a, "scheduled") >= minimum)
      throw new Error("the combined system met the coverage minimum in a pulsed stratum");
  return { minimum };
}

/** P(X <= k) for X ~ Binomial(n, p), summed exactly term by term. */
function cdf(k: number, n: number, p: number): number {
  let total = 0;
  let term = (1 - p) ** n; // P(X = 0)
  for (let i = 0; i <= Math.min(k, n); i++) {
    total += term;
    term *= ((n - i) / (i + 1)) * (p / (1 - p));
  }
  return Math.min(total, 1);
}

/**
 * The notebook's `design(a, b)`: the smallest number of measurements n, with
 * k one above the 95th percentile of the phase-noise count, whose
 * false-negative rate is at most 5%.
 */
function design(a: number, b: number) {
  for (let n = 1; n <= 10_000; n++) {
    let ppf = 0;
    while (cdf(ppf, n, b) < 0.95) ppf++;
    const k = ppf + 1;
    if (cdf(k - 1, n, a) <= 0.05)
      return {
        n,
        k,
        falsePositive: 1 - cdf(k - 1, n, b),
        falseNegative: cdf(k - 1, n, a),
      };
  }
  throw new Error("no design within 10,000 measurements");
}

/** The notebook's saved output: its ideal probabilities and the design it printed. */
function finiteClock() {
  const nb = JSON.parse(readText(NOTEBOOK)) as {
    cells: { outputs?: { text?: string[] }[] }[];
  };
  const lines = nb.cells.flatMap((c) =>
    (c.outputs ?? []).flatMap((o) => (o.text ?? []).join("").split("\n")),
  );
  // `for s in [0, ...]: print(s, a, b, design(a, b))`: the noise-free row.
  const ideal = lines
    .map((l) => /^0 ([\d.]+) ([\d.]+) \((\d+), (\d+), /.exec(l))
    .filter((m) => m !== null);
  if (ideal.length !== 1) throw new Error(`${NOTEBOOK}: expected one noise-free row`);
  const [, a, b, n, k] = ideal[0]!;
  const d = design(Number(a), Number(b));
  if (d.n !== Number(n) || d.k !== Number(k))
    throw new Error(`${NOTEBOOK} printed (${n}, ${k}); its rule gives (${d.n}, ${d.k})`);
  return { a: Number(a), b: Number(b), ...d };
}

/** Six decimals, without trailing zeros: 0.853553, 0.5. */
const short = (x: number) => fixed(x, 6).replace(/\.?0+$/, "");

export const crosslab: readonly Binding[] = [
  {
    id: "readme.04.ablation",
    doc: README,
    section: "04",
    statement: () =>
      says`accepted fewer than ${percent(ablation().minimum)}% of the scheduled windows in every condition with a pulse`,
  },
  {
    id: "readme.04.finite-clock",
    doc: README,
    section: "04",
    model: "scripts/claims/bound/crosslab.ts",
    statement: () => {
      const c = finiteClock();
      return says`the ideal positive-outcome probabilities are ${short(c.a)} for reporting noise and ${short(c.b)} for phase noise. Classify the mechanism as reporting noise if at least ${whole(c.k)} of ${whole(c.n)} independent measurements are positive. The exact false-positive rate is ${percent(c.falsePositive, 4)}% and the false-negative rate is ${percent(c.falseNegative, 4)}%.`;
    },
  },
];
