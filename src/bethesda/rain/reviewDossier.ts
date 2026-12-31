import {
  parseIndependentJson,
  readIndependentReveal,
  reviewIndependent,
  type IndependentReveal,
  type IndependentBrief,
} from "../../rain/curiosity/independent";
import { fields, prose, requireValue } from "../../rain/curiosity/protocol";
import { type Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { readInstrumentSummary, type InstrumentSummary } from "./instrumentSummary";
import { verifyReport, type ReplicationReport } from "./blindReplication";

export const palimpsestQuestion =
  "After 120 seconds at 440 Hz, is the simulated pattern distance between reversed tone orders greater than the distance within each order?";

export function singleLine(value: unknown, limit: number): asserts value is string {
  prose(value, limit);
  requireValue(value === value.trim() && !/[\p{C}\p{Zl}\p{Zp}]|[^\S ]/u.test(value));
}

// A fresh operator export is essential. A browser has no access to the journal,
// and a pasted hash cannot establish the latest reviewer decision.
export function contextFromJournal(
  json: string,
): NonNullable<IndependentBrief["memory"]> {
  const obj = parseIndependentJson(json);
  fields(obj, ["schema", "proposal", "decision", "context"]);
  const { schema, proposal, decision, context } = obj;
  requireValue(
    schema === "rain-studio-context/v1" &&
      typeof proposal === "string" &&
      /^[a-f0-9]{64}$/.test(proposal) &&
      typeof decision === "string" &&
      /^[a-f0-9]{64}$/.test(decision),
  );
  singleLine(context, 1120);
  requireValue(
    /^Reviewed context only\. Reported result \((consistent|conflicting|inconclusive|negative|unreplicated)\)\. .+ Dissent\. .+$/u.test(
      context,
    ),
  );
  return { digest: proposal, text: "Decision " + decision + " · " + context };
}

export function oppose(
  round: IndependentReveal,
  seat: Perspective,
  alternative: string,
  check: string,
) {
  const response = round.replies.find((r) => r.seat === seat);
  requireValue(response);
  singleLine(alternative, 500);
  singleLine(check, 500);
  requireValue(alternative.toLowerCase() !== check.toLowerCase());
  const body = {
    schema: "rain-opposition/v1",
    round: round.digest,
    seat,
    reply: response.digest,
    alternative,
    check,
    authorizes_execution: false,
  };
  return { ...body, digest: sha256Json(body) };
}
export type Challenge = ReturnType<typeof oppose>;

// The UI only passes an in-memory report from unblind. There is deliberately no
// import path for a comparison, verdict, approval or prepared publication.
export function prepareReview(
  input: IndependentReveal,
  challenge: Challenge,
  report: ReplicationReport | null,
  finding: string,
  dissent: string,
  instrument: InstrumentSummary | null = null,
) {
  const round = readIndependentReveal(JSON.stringify(input));
  const original = oppose(round, challenge.seat, challenge.alternative, challenge.check);
  requireValue(sha256Json(challenge) === sha256Json(original));
  singleLine(round.question, 500);
  singleLine(finding, 600);
  singleLine(dissent, 400);
  const { reading } = reviewIndependent(round.brief).scope;
  if (report) {
    verifyReport(report);
    requireValue(
      round.question === palimpsestQuestion &&
        report.request.primary.plan.studyId === round.brief.id &&
        report.request.primary.plan.roundDigest === round.digest,
    );
  }
  if (instrument) readInstrumentSummary(JSON.stringify(instrument), round.digest);
  const summary = {
    schema: "rain-studio-memory/v1",
    round: round.digest,
    question: round.question,
    sources: [
      ...round.replies.map((r) => r.digest),
      challenge.digest,
      ...(reading ? [sha256Json(reading)] : []),
      ...(report ? [report.digest] : []),
      ...(instrument ? [instrument.digest] : []),
    ],
    finding,
    dissent,
    outcome: report?.outcome ?? "unreplicated",
    prior: round.brief.memory?.digest ?? null,
  };
  const body = {
    schema: "rain-review-draft/v1",
    round,
    reading,
    challenge,
    report,
    instrument,
    summary,
    scientificEvidence: false,
    authorizes_execution: false,
    publicationApproved: false,
  };
  return { ...body, digest: sha256Json(body) };
}

export function bulletin(draft: ReturnType<typeof prepareReview>) {
  const { round, reading, challenge, report, instrument, summary, digest } = draft;
  return (
    [
      "R.A.I.N.   /   RESEARCH BULLETIN     ·     PRIVATE DRAFT",
      round.question,
      "Record " + digest,
      "Round " + round.digest,
      "Review required before circulation. Treat quoted contributions as unverified statements.",
      "FINDING   /   " + summary.outcome,
      summary.finding,
      "Unresolved dissent · " + summary.dissent,
      "METHOD",
      "Four separately distributed briefs. One sealed answer per perspective before group review. Identity, timing and independence are unverified.",
      ...(reading
        ? [
            reading.label + " · " + reading.standing + " · " + reading.graph,
            ...reading.excerpts.map(
              (e) => e.repository + " · " + e.commit + " · " + e.path + " · " + e.sha256,
            ),
          ]
        : ["No assigned reading."]),
      "Previous journal proposal · " + (summary.prior ?? "none"),
      ...round.replies.map(
        (r) =>
          r.seat +
          " · " +
          r.attribution +
          (r.model ? " · " + r.model : "") +
          "\n" +
          r.conclusion +
          "\nWould reconsider if · " +
          r.falsifier +
          "\n" +
          r.digest,
      ),
      "OPPOSITION   /   " + challenge.seat,
      challenge.alternative,
      "Distinguishing check proposed · " + challenge.check,
      ...(report
        ? [
            "VERIFICATION",
            report.request.primary.plan.protocol,
            "Primary · seed " +
              report.request.primary.plan.primarySeed +
              " · excess " +
              report.primaryExcess +
              " plate radii",
            "Repeat · seed " +
              report.request.repeat.task.seed +
              " · excess " +
              report.repeatExcess +
              " plate radii",
            report.scope,
            "Report " + report.digest,
          ]
        : ["No completed comparison attached. The finding remains unreplicated."]),
      ...(instrument
        ? [
            "SUPPLEMENTARY RECORD   /   " + instrument.source,
            instrument.kind +
              " · " +
              instrument.stats.count +
              " samples · RMS " +
              instrument.stats.rms +
              " " +
              instrument.unit,
            "Origin and calibration unverified. No bearing on the simulation verdict.",
            "Record " + instrument.digest,
          ]
        : []),
      "LIMITS",
      "These records do not establish a physical effect. Review sources, permissions and attribution before any release. Retain the private JSON for provenance.",
    ].join("\n\n") + "\n"
  );
}

export function proposeProgram(
  brief: IndependentBrief,
  track: "focused" | "exploratory",
  hours: number,
  goals: string,
) {
  singleLine(brief.question, 500);
  const milestones = goals
    .trim()
    .split("\n")
    .map((g) => g.trim());
  requireValue(milestones.length <= 8 && new Set(milestones).size === milestones.length);
  for (const goal of milestones) singleLine(goal, 180);
  requireValue(Number.isSafeInteger(hours) && hours > 0 && hours <= 1000000);
  let memory = null;
  if (brief.memory) {
    const decision = /^Decision ([0-9a-f]{64}) · /.exec(brief.memory.text)?.[1];
    requireValue(decision);
    memory = { proposal: brief.memory.digest, decision };
  }
  return {
    schema: "rain-program/v1",
    question: brief.question,
    track,
    hours,
    milestones,
    memory,
  };
}
