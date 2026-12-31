import {
  replicationTolerance,
  verifyReport,
  type ReplicationReport,
} from "./blindReplication";

/** Only the replay screen supplies reports. Moving the threshold is arithmetic
 * on two existing distances and has no access to either execution path. */
export function exploreThreshold(
  report: ReplicationReport,
  threshold = replicationTolerance,
) {
  const data = sensitivityData(report, threshold);
  // A fixed scale keeps both measurements still when the shaded interval moves.
  const span = Math.min(
    2,
    1.1 *
      Math.max(
        replicationTolerance,
        Math.abs(data.primaryExcess),
        Math.abs(data.repeatExcess),
      ),
  );
  return { data, span, svg: plot(data, span) };
}

function sensitivityData(report: ReplicationReport, threshold: number) {
  const { primaryExcess, repeatExcess, digest, outcome } = verifyReport(report);
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 2)
    throw new Error("Use a tolerance between zero and two plate radii.");
  const boundary = Math.min(Math.abs(primaryExcess), Math.abs(repeatExcess));
  const exploratory: ReplicationReport["outcome"] =
    threshold >= boundary
      ? "inconclusive"
      : Math.sign(primaryExcess) === Math.sign(repeatExcess)
        ? "consistent"
        : "conflicting";
  return {
    schema: "rain-foundry-sensitivity/v1",
    reportDigest: digest,
    units: "plate radii",
    seconds: 120,
    primaryExcess,
    repeatExcess,
    registeredTolerance: replicationTolerance,
    registeredOutcome: outcome,
    threshold,
    exploratory,
    boundary,
    scientificEvidence: false,
    authorizes_execution: false,
  } as const;
}

type View = ReturnType<typeof sensitivityData>;

function label(n: number) {
  return String(Number(n.toPrecision(5)));
}

// Interpolate finite numbers, validated hex and closed outcome values only.
// The metadata retains the exact values behind the rounded tick labels.
function plot(v: View, span: number): string {
  const x = (value: number) => 350 + 220 * (value / span);
  const band = Math.min(span, v.threshold);
  const a = x(v.primaryExcess),
    b = x(v.repeatExcess);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="414" viewBox="0 0 800 414" role="img" aria-labelledby="title description">
  <title id="title">Palimpsest · Tolerance sensitivity</title>
  <desc id="description">Primary ${v.primaryExcess} and repeat ${v.repeatExcess} plate radii. The registered outcome is ${v.registeredOutcome}. At a tolerance of ${v.threshold} the exploratory comparison is ${v.exploratory}.</desc>
  <metadata>${JSON.stringify(v)}</metadata>
  <rect width="800" height="414" fill="#fcfaf3"/>
  <g font-family="Arial, sans-serif" fill="#222823" font-size="17">
    <text x="26" y="38" font-size="24" font-weight="bold">Palimpsest · Pattern distance at 120 s</text>
    <text x="774" y="36" text-anchor="end" fill="#a63620" font-weight="bold">SIMULATION</text>
    <text x="26" y="67">Excess = across-order distance − within-order distance, in plate radii</text>
    <rect x="${x(-band)}" width="${x(band) - x(-band)}" y="90" height="124" fill="#e8e3d5"/>
    <path d="M130 90v124 M570 90v124 M130 124h440 M130 182h440" stroke="#bdbbad" fill="none"/>
    <path d="M350 90v124" stroke="#535950" stroke-width="1.5"/>
    <g fill="#1e5466" font-weight="bold">
      <text x="26" y="130">Primary</text>
      <path d="M350 124H${a}" stroke="#1e5466" stroke-width="4"/>
      <circle cx="${a}" cy="124" r="8"/>
      <text x="774" y="130" text-anchor="end">${label(v.primaryExcess)}</text>
    </g>
    <g fill="#a63620" font-weight="bold">
      <text x="26" y="188">Repeat</text>
      <path d="M350 182H${b}" stroke="#a63620" stroke-width="4"/>
      <path d="M${b} 172l10 10 -10 10 -10 -10Z"/>
      <text x="774" y="188" text-anchor="end">${label(v.repeatExcess)}</text>
    </g>
    <g text-anchor="middle" fill="#535950" font-size="15">
      <text x="130" y="235">${label(-span)}</text>
      <text x="350" y="235">0</text>
      <text x="570" y="235">${label(span)}</text>
    </g>
    <rect x="26" y="257" width="20" height="14" fill="#e8e3d5" stroke="#bdbbad"/>
    <text x="57" y="270">Either point in the shaded interval, including its edges, makes the pair inconclusive.</text>
    <text x="26" y="304" font-weight="bold">Registered · ${v.registeredOutcome}</text>
    <text x="350" y="304">Tolerance ±${v.registeredTolerance}</text>
    <text x="26" y="331" font-weight="bold">Exploratory · ${v.exploratory}</text>
    <text x="350" y="331">Tolerance ±${v.threshold}</text>
    <path d="M26 348h748" stroke="#bdbbad"/>
    <text x="26" y="375" font-family="monospace" font-size="14">Report SHA-256  ${v.reportDigest}</text>
    <text x="26" y="398" fill="#535950" font-size="14">Synthetic comparison only. The original result stays fixed. No experiment is authorized.</text>
  </g>
</svg>`;
}
