import archive from "./evidencePassages.json" with { type: "json" };
import { sha256Json } from "../../rain/sha256";
import {
  breadthFirst,
  certified,
  dependency,
  prepare,
  propagate,
  route,
  sameAnswer,
  type Direction,
  type ResearchLink,
} from "./researchTraversal";

export type Citation = keyof typeof archive.passages;
export function passage(id: Citation) {
  const p = archive.passages[id];
  const source = archive.sources[p.source as keyof typeof archive.sources];
  const path = source.kind === "Corpus" ? "src/rain/data/corpus.json" : source.path;
  const lines = source.kind === "Corpus" ? "" : "#L" + p.first + "-L" + p.last;
  return {
    ...p,
    ...source,
    url:
      "https://github.com/" +
      source.repository +
      "/blob/" +
      source.commit +
      "/" +
      path +
      lines,
  };
}

type Standing =
  | "Historical"
  | "Revision"
  | "Assumption"
  | "Reported"
  | "Negative result"
  | "Scope"
  | "Review correction"
  | "Withdrawn"
  | "Under review"
  | "Separate proposal";
function record(
  id: string,
  label: string,
  status: Standing,
  note: string,
  ...citations: [Citation, ...Citation[]]
) {
  return { id, label, status, note, citations };
}
// These readings are editorial. Only the excerpts in evidencePassages are quotations.
const drr = [
  record(
    "v3",
    "DRR · November 2026 v3",
    "Revision",
    "The review points to Calibrated Resonance and Lead–Lag Diagnostics. Its claims concern diagnostics. Read the reconstruction and the external tests separately.",
    "versions",
    "scope",
  ),
  record(
    "draft",
    "Computational Framework",
    "Historical",
    "A precursor on the same research line. A lead indicates a candidate relationship and requires independent validation.",
    "diagnostic",
    "versions",
  ),
  record(
    "oscillator",
    "Known oscillator",
    "Historical",
    "A planted 12.5 Hz target and lag 2 were recovered in this example. A known target makes scoring possible.",
    "oscillator",
  ),
  record(
    "validation",
    "Independent validation",
    "Assumption",
    "Interpreting a detected lead outside the benchmark requires independent checks and comparisons with simpler methods.",
    "diagnostic",
    "benchmark",
  ),
  record(
    "friction",
    "Friction Mechanism",
    "Separate proposal",
    "The optimization proposal has its own corpus file. It is outside the revision chain.",
    "friction",
    "versions",
  ),
  record(
    "null",
    "Full rotation group",
    "Assumption",
    "Under the complete null the coordinates are independent and circularly stationary. The theorem samples independent uniform rotations from the full group.",
    "null",
  ),
  record(
    "theorem",
    "Ideal error guarantee",
    "Reported",
    "The proposition bounds the chance of any false rejection under its assumptions.",
    "null",
    "guarantee",
  ),
  record(
    "restricted",
    "Restricted offsets",
    "Scope",
    "The pinned manuscript describes separated offsets and a rotation seam. It explicitly leaves the implemented test outside the proposition. This describes that version only.",
    "offsets",
  ),
  record(
    "calibration",
    "Calibration failures",
    "Negative result",
    "The paper reports family-wise error of 0.28 for random walks and 0.145 for independent oscillators at a shared frequency. Neither result refutes the ideal theorem.",
    "failures",
    "offsets",
  ),
  record(
    "protocol",
    "Reconstruction rules",
    "Assumption",
    "Use Holm correction across 123 Monte Carlo rates. A separate 0.01 tolerance applies to long-run correlations.",
    "criteria",
  ),
  record(
    "rebuild",
    "Independent reconstruction",
    "Scope",
    "The original scripts and machine-readable outputs were unavailable. The report records reconstruction choices and checks against the paper.",
    "lost",
    "replay",
  ),
  record(
    "twelve",
    "12 findings retained",
    "Reported",
    "All twelve registered findings held in the reconstruction. The separate tolerance check still matters.",
    "findings",
    "replay",
  ),
  record(
    "holm",
    "123 rate comparisons",
    "Reported",
    "No difference reached significance after Holm correction. Equivalence remains unestablished.",
    "holm",
  ),
  record(
    "miss",
    "Reverse correlation miss",
    "Negative result",
    "At φ = 0.9 the raw reverse correlation was 0.228 in the paper and 0.2177 in the reconstruction. The absolute difference of 0.0103 exceeds 0.01. Five of six were within tolerance.",
    "miss",
    "tolerance",
  ),
  record(
    "external",
    "Three unsupported holdouts",
    "Negative result",
    "All three missed their own registered criteria. This limits claims about performance outside the initial benchmarks.",
    "holdouts",
    "replay",
  ),
  record(
    "gates",
    "Fixed holdout criteria",
    "Assumption",
    "The external tests fixed data, holdouts, baselines, decision rules and tolerances before scoring.",
    "holdouts",
  ),
  record(
    "qbo",
    "QBO disruptions",
    "Negative result",
    "The holdout false-alarm rate was 0.272 against a 0.05 tolerance. There was no unique hit.",
    "qbo",
  ),
  record(
    "returns",
    "Daily crypto returns",
    "Negative result",
    "Small gains over zero return and ridge left two of five gates unmet. Holm-adjusted p = 1.0.",
    "returns",
  ),
  record(
    "delay",
    "Lead–lag breakdown",
    "Negative result",
    "DRR was faster for coupling drops but 41.7 observations slower than signed correlation overall. All three gates failed.",
    "delay",
    "tradeoff",
  ),
];
const depth = [
  record(
    "percent",
    "Error percentages",
    "Under review",
    "The manuscript leaves the reported 4.7% mean and 9.3% maximum unchecked. The review recommends withdrawing percentages inferred from Proposition 12.",
    "percent",
    "spike",
  ),
  record(
    "prop",
    "Proposition 12",
    "Under review",
    "The manuscript flags a gap in the proof. The review recommends withdrawing the bound. It does not report a completed manuscript revision.",
    "proposition",
    "caution",
    "spike",
  ),
  record(
    "step39",
    "Pointwise step (39)",
    "Assumption",
    "The proof tries to bound a point value using only an integrated norm.",
    "bound",
    "caution",
  ),
  record(
    "spike",
    "Endpoint counterexample",
    "Review correction",
    "On [0,1] a unit signal confined to the final ε has norm √ε but endpoint 1. This contradicts the general step used in the proof. It does not settle a prime-specific bound.",
    "spike",
  ),
  record(
    "repair",
    "Possible repair",
    "Review correction",
    "A sampled inequality needs a grid-dependent constant. A continuous version needs an explicit stronger assumption. Neither repair is established here.",
    "repair",
  ),
  record(
    "grid",
    "Nonzero sampled signal",
    "Assumption",
    "The finite ratio divides by signal energy. Exclude zero norm and specify the discrete grid.",
    "range",
    "rate",
  ),
  record(
    "range",
    "Normalized mean",
    "Reported",
    "On the nonzero sampled input, limiting depth is the normalized DC magnitude, between zero and one.",
    "range",
  ),
  record(
    "threshold",
    "Above-one criterion",
    "Withdrawn",
    "The manuscript withdraws Corollary 11. Its trigger cannot occur in the stated range.",
    "threshold",
  ),
  record(
    "rates",
    "Detection rates",
    "Withdrawn",
    "The manuscript explicitly withdraws the 92% and 3.1% rates with their threshold.",
    "rates",
  ),
  record(
    "separation",
    "Amplitude confounding",
    "Negative result",
    "At A = 0.1 the reported limiting depths for δ = 0.001 and δ = 0.010 agree to four decimals.",
    "separation",
  ),
  record(
    "profile",
    "Finite profile",
    "Reported",
    "The finite norm profile weights bin energies. Identical magnitudes can hide different phases.",
    "profile",
    "phase",
  ),
  record(
    "rate",
    "Rate ceiling",
    "Review correction",
    "The largest non-DC multiplier gives a bound. A signal with no first-bin power cannot attain that bin’s rate. Specify whether the rate concerns power or norm.",
    "rate",
    "profile",
  ),
  record(
    "empirical",
    "Earlier rate unreproduced",
    "Negative result",
    "The manuscript could not reproduce the earlier 0.231 estimate. Its reported window-specific fit does not establish a universal rate.",
    "empirical",
  ),
  record(
    "conversion",
    "From ψ to π",
    "Under review",
    "The spectral argument uses a shortcut from the weighted prime count to the prime count.",
    "conversion",
  ),
  record(
    "summation",
    "Missing summation term",
    "Review correction",
    "The review identifies an omitted main contribution of order x/log²(x) and a prime-power correction. The finite signal calculation alone establishes no number-theory theorem.",
    "summation",
  ),
];
export const topics = { DRR: drr, "Coherence Depth": depth };
export const nodes = [...drr, ...depth];
export function entry(id: string) {
  const item = nodes.find((n) => n.id === id);
  if (!item) throw new Error("Unknown evidence record");
  return item;
}
// Evidence for each editorial link consists of the cited passages at both ends.
function link(
  from: string,
  relation: ResearchLink["relation"],
  to: string,
  reason: string,
) {
  return { id: [from, relation, to].join("."), from, relation, to, reason };
}
export const edges = [
  link("v3", "revises", "draft", "The review identifies one manuscript line."),
  link("draft", "states", "oscillator", "This is the old reproduction example."),
  link(
    "draft",
    "requires",
    "validation",
    "The text conditions scientific interpretation on validation.",
  ),
  link("v3", "states", "theorem", "The proposition is conditional."),
  link(
    "theorem",
    "assumes",
    "null",
    "Uniform draws from the full group enter the guarantee.",
  ),
  link(
    "restricted",
    "limits",
    "theorem",
    "The manuscript separates measured calibration from the theorem.",
  ),
  link(
    "calibration",
    "tests",
    "restricted",
    "These simulations evaluate the implemented procedure.",
  ),
  link("rebuild", "tests", "v3", "The reconstruction checks published findings."),
  link("rebuild", "requires", "protocol", "The protocol fixes comparison rules."),
  link(
    "twelve",
    "requires",
    "rebuild",
    "These are the reconstruction’s registered findings.",
  ),
  link("holm", "requires", "rebuild", "These comparisons use rebuilt rates."),
  link(
    "miss",
    "requires",
    "rebuild",
    "The comparison uses the table’s four-decimal reconstruction.",
  ),
  link("miss", "limits", "twelve", "The six diagnostics have a separate tolerance."),
  link(
    "holm",
    "limits",
    "twelve",
    "A non-significant comparison cannot demonstrate equivalence.",
  ),
  link(
    "external",
    "limits",
    "v3",
    "These are the scope limits for external performance.",
  ),
  link(
    "external",
    "informs",
    "validation",
    "The later tests address an earlier validation need.",
  ),
  ...["qbo", "returns", "delay"].flatMap((id) => [
    link("external", "requires", id, "The overall count includes this holdout."),
    link(id, "requires", "gates", "Its verdict uses the prespecified gates."),
  ]),
  link(
    "percent",
    "requires",
    "prop",
    "The manuscript names the proposition behind the figures.",
  ),
  link("prop", "assumes", "step39", "The proof uses this pointwise step."),
  link(
    "spike",
    "contradicts",
    "step39",
    "The norm shrinks while the endpoint stays fixed.",
  ),
  link(
    "spike",
    "challenges",
    "prop",
    "The review recommends withdrawing the unsupported conclusion.",
  ),
  link(
    "repair",
    "informs",
    "step39",
    "The review identifies possible additional conditions.",
  ),
  link("range", "assumes", "grid", "The denominator must be positive."),
  link(
    "range",
    "contradicts",
    "threshold",
    "A depth capped at one cannot exceed one plus a positive threshold.",
  ),
  link(
    "rates",
    "requires",
    "threshold",
    "The authors tie the withdrawn rates to this trigger.",
  ),
  link(
    "separation",
    "limits",
    "range",
    "The reported example illustrates poor separation by the limit.",
  ),
  link(
    "profile",
    "assumes",
    "grid",
    "The formula uses normalized discrete bin energies.",
  ),
  link("profile", "informs", "range", "The non-DC contributions decay under iteration."),
  link("rate", "limits", "profile", "The slowest possible bin need not be present."),
  link(
    "empirical",
    "requires",
    "profile",
    "The rate estimate uses the finite-depth trajectory.",
  ),
  link(
    "rate",
    "limits",
    "empirical",
    "The largest multiplier alone cannot predict a fitted rate.",
  ),
  link(
    "summation",
    "contradicts",
    "conversion",
    "The missing term exceeds the stated remainder.",
  ),
  link(
    "conversion",
    "informs",
    "profile",
    "The prime application motivates the diagnostic. The finite identity stands independently.",
  ),
];
export const pilot = { nodes, edges };
export const digest = sha256Json({ schema: "rain-reading/v1", ...pilot, ...archive });
export function trace(
  start: string,
  direction: Direction,
  limit: number,
  target: string,
) {
  const g = prepare(pilot, start, direction);
  const a = breadthFirst(g, limit),
    b = propagate(g, limit);
  if (!sameAnswer(a, b) || !certified(g, a, limit) || !certified(g, b, limit))
    throw new Error("Uncertified evidence path");
  const reached = g.ids
    .flatMap((id, i) => (a.distance[i]! < 0 ? [] : [{ id, hops: a.distance[i]! }]))
    .sort((x, y) => x.hops - y.hops);
  const path = route(g, a, target)?.map((id) => edges.find((e) => e.id === id)!);
  const adjacent = edges.filter((e) => e.from === target || e.to === target);
  return {
    reached,
    path,
    complete: a.complete,
    dependencies: adjacent.filter(dependency),
    context: adjacent.filter((e) => !dependency(e)),
  };
}
