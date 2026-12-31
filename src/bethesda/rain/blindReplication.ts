/**
 * A two-custodian, offline comparison of independent seed blocks in one toy.
 * Only the BlindTask crosses to the second operator. The operator holding the
 * original must keep the plan (including its private nonce) and primary run.
 * Seals check consistency, not authorship, independence or time of creation.
 */
import { fields, requireValue } from "../../rain/curiosity/protocol.js";
import { canonicalJson, sha256Json } from "../../rain/sha256.js";
import { CONFIRMATION_LENGTH } from "./authorization";
import { OPERATOR, SHA256 } from "./contracts";
import { compareHistories, initialDesign } from "./palimpsest";

export const replicationTolerance = 0.000001;
export const replicationCriterion =
  "Compare the signs of excess pattern distance at 120 seconds. Matching signs are consistent, opposite signs conflicting. Either absolute excess at or below " +
  replicationTolerance +
  " plate radii makes the comparison inconclusive.";
const protocol =
  "Palimpsest simulation v1. Six consecutive starting seeds, 512 grains each. Compare 220 then 330 Hz with 330 then 220 Hz, five seconds per tone. Hold at 440 Hz for 120 seconds without reset. Subtract within-order distance from across-order distance using eight projections and distinct starting seeds. " +
  replicationCriterion;

export type ReplicationConsent = {
  reviewed: boolean;
  typedPrefix: string;
  operator: string;
};

function seal<T extends object>(value: T) {
  return { ...value, digest: sha256Json(value) };
}

function checked<T>(received: unknown, expected: T): T {
  requireValue(
    canonicalJson(received) === canonicalJson(expected),
    "Unexpected fields, protocol or digest. Use the original export.",
  );
  return expected;
}

function parse(text: string): unknown {
  const limit = 16 * 1024;
  requireValue(
    typeof text === "string" &&
      text.length <= limit &&
      new TextEncoder().encode(text).length <= limit,
    "Replication packets must fit in 16 KiB.",
  );
  const parsed: unknown = JSON.parse(text);
  // Reject duplicate keys, including escaped aliases, and lossy number parses.
  // The wire format is JSON.stringify, optionally indented. Whitespace within
  // strings is still checked against the exact protocol and closed vocabulary.
  requireValue(
    text.replace(/\s/g, "") === JSON.stringify(parsed).replace(/\s/g, ""),
    "Use the exported JSON without duplicate fields or re-encoded values.",
  );
  return parsed;
}

function validSeed(seed: number) {
  requireValue(
    Number.isSafeInteger(seed) && seed >= 1 && seed <= 999999,
    "Choose a starting seed from 1 to 999999.",
  );
}

export function planReplication(
  primarySeed: number,
  repeatSeed: number,
  studyId: string,
  roundDigest: string,
) {
  requireValue(
    typeof roundDigest === "string" && SHA256.test(roundDigest),
    "Use the digest of the completed four-seat reveal.",
  );
  validSeed(primarySeed);
  validSeed(repeatSeed);
  requireValue(
    Math.abs(primarySeed - repeatSeed) >= 6,
    "The two blocks of six seeds must not overlap.",
  );
  requireValue(
    typeof studyId === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(
        studyId,
      ),
    "Start with a fresh private study UUID.",
  );
  return seal({
    schema: "rain-replication-plan/v1" as const,
    studyId,
    roundDigest,
    primarySeed,
    repeatSeed,
    protocol,
  });
}
export type ReplicationPlan = ReturnType<typeof planReplication>;

function validPlan(value: unknown) {
  fields(value, [
    "schema",
    "studyId",
    "roundDigest",
    "primarySeed",
    "repeatSeed",
    "protocol",
    "digest",
  ]);
  const { studyId, roundDigest, primarySeed, repeatSeed } = value;
  requireValue(
    typeof studyId === "string" &&
      typeof roundDigest === "string" &&
      typeof primarySeed === "number" &&
      typeof repeatSeed === "number",
  );
  return checked(value, planReplication(primarySeed, repeatSeed, studyId, roundDigest));
}

// Commit both sets before the first observation. The plan's private random
// UUID hides the first seed from the recipient. No result digest is exported.
function taskFor(studyId: string, seed: number) {
  validSeed(seed);
  requireValue(typeof studyId === "string" && SHA256.test(studyId));
  return seal({ schema: "rain-blind-task/v1" as const, studyId, seed, protocol });
}
export type BlindTask = ReturnType<typeof taskFor>;

function validTask(value: unknown) {
  fields(value, ["schema", "studyId", "seed", "protocol", "digest"]);
  const { studyId, seed } = value;
  requireValue(typeof studyId === "string" && typeof seed === "number");
  return checked(value, taskFor(studyId, seed));
}

export function readBlindTask(text: string) {
  return validTask(parse(text));
}

// The local review is bound to exactly one input and scope. Importing an
// attestation never constitutes consent to run the toy or even its replay.
type Scope = "primary" | "repeat" | "replay";
function attest(scope: Scope, digest: string, operator: string, at: string) {
  requireValue(
    typeof operator === "string" && OPERATOR.test(operator),
    "Use a role label of 1–64 letters, digits, dots, underscores or hyphens.",
  );
  requireValue(
    typeof at === "string" &&
      Number.isFinite(Date.parse(at)) &&
      new Date(at).toISOString() === at,
    "Missing review time.",
  );
  return {
    scope,
    operator,
    at,
    reviewedDigest: digest,
    confirmedPrefix: digest.slice(0, CONFIRMATION_LENGTH),
    identity_verified: false as const,
  };
}

function review(scope: Scope, digest: string, consent: ReplicationConsent) {
  fields(consent, ["reviewed", "typedPrefix", "operator"]);
  requireValue(
    consent.reviewed === true &&
      typeof consent.typedPrefix === "string" &&
      consent.typedPrefix.trim().toLowerCase() === digest.slice(0, CONFIRMATION_LENGTH),
    "Confirm review and type the first eight characters of this digest.",
  );
  return attest(scope, digest, consent.operator, new Date().toISOString());
}

function validReview(value: unknown, scope: Scope, digest: string) {
  fields(value, [
    "scope",
    "operator",
    "at",
    "reviewedDigest",
    "confirmedPrefix",
    "identity_verified",
  ]);
  requireValue(typeof value.operator === "string" && typeof value.at === "string");
  return checked(value, attest(scope, digest, value.operator, value.at));
}

function measure(seed: number) {
  const result = compareHistories({
    ...initialDesign,
    seed,
    other: "B",
    reset: false,
    probe: 220,
  });
  const point = result.points.find((p) => p.seconds === 120);
  requireValue(
    point &&
      result.count === 512 &&
      result.axes === 8 &&
      result.seeds.length === 6 &&
      result.seeds.every((s, i) => s === seed + i) &&
      result.conditioningSecondsPerDrive === 5 &&
      result.schema === "palimpsest-toy/v1" &&
      result.points.length === 6 &&
      point.pattern.pairs.length === 15 &&
      canonicalJson(result.sequences) ===
        canonicalJson({ A: [220, 330, 440], comparison: [330, 220, 440] }),
    "The installed simulation no longer matches this protocol.",
  );
  const { between, within, excess } = point.pattern;
  return { between, within, excess, reportDigest: sha256Json(result) };
}

function validMeasurement(value: Record<string, unknown>) {
  const { between, within, excess, reportDigest } = value;
  requireValue(
    typeof between === "number" &&
      between >= 0 &&
      between <= 2 &&
      typeof within === "number" &&
      within >= 0 &&
      within <= 2 &&
      excess === between - within &&
      typeof reportDigest === "string" &&
      SHA256.test(reportDigest),
    "Invalid Palimpsest distances or report digest.",
  );
  return { between, within, excess, reportDigest };
}

export function runPrimary(input: ReplicationPlan, consent: ReplicationConsent) {
  const plan = validPlan(input);
  const task = taskFor(plan.digest, plan.repeatSeed);
  const approval = review("primary", plan.digest, consent);
  return seal({
    schema: "rain-private-primary/v1" as const,
    plan,
    task,
    approval,
    ...measure(plan.primarySeed),
  });
}
export type PrimaryRun = ReturnType<typeof runPrimary>;

const runFields = [
  "schema",
  "task",
  "approval",
  "between",
  "within",
  "excess",
  "reportDigest",
  "digest",
];

function validPrimary(value: unknown) {
  fields(value, [...runFields, "plan"]);
  const plan = validPlan(value.plan);
  return checked(
    value,
    seal({
      schema: "rain-private-primary/v1" as const,
      plan,
      task: taskFor(plan.digest, plan.repeatSeed),
      approval: validReview(value.approval, "primary", plan.digest),
      ...validMeasurement(value),
    }),
  );
}

export function readPrimary(text: string): PrimaryRun {
  return validPrimary(parse(text));
}

export function runBlind(input: BlindTask, consent: ReplicationConsent) {
  const task = validTask(input);
  const approval = review("repeat", task.digest, consent);
  return seal({
    schema: "rain-blind-receipt/v1" as const,
    task,
    approval,
    ...measure(task.seed),
  });
}
export type BlindReceipt = ReturnType<typeof runBlind>;

function stage(original: unknown, returned: unknown) {
  const primary = validPrimary(original);
  fields(returned, runFields);
  const repeat = checked(
    returned,
    seal({
      schema: "rain-blind-receipt/v1" as const,
      task: primary.task,
      approval: validReview(returned.approval, "repeat", primary.task.digest),
      ...validMeasurement(returned),
    }),
  );
  requireValue(
    primary.approval.operator.toLowerCase() !== repeat.approval.operator.toLowerCase(),
    "The primary and repeat require different operator labels.",
  );
  return seal({ schema: "rain-replay-request/v1" as const, primary, repeat });
}

/** No simulation or classification at import. Keep this request with the custodian. */
export function stageComparison(primary: PrimaryRun, receiptText: string) {
  return stage(primary, parse(receiptText));
}
export type PendingComparison = ReturnType<typeof stageComparison>;

export function classifyReplication(a: number, b: number) {
  requireValue(Number.isFinite(a) && Number.isFinite(b));
  if (Math.abs(a) <= replicationTolerance || Math.abs(b) <= replicationTolerance)
    return "inconclusive";
  return Math.sign(a) === Math.sign(b) ? "consistent" : "conflicting";
}

/** Run exactly the two frozen designs again before reporting their contrast. */
export function unblind(input: PendingComparison, consent: ReplicationConsent) {
  const request = checked(input, stage(input.primary, input.repeat));
  const { primary, repeat } = request;
  const approval = review("replay", request.digest, consent);
  requireValue(
    approval.operator === primary.approval.operator,
    "The original custodian must review the replay.",
  );
  for (const [seed, run] of [
    [primary.plan.primarySeed, primary],
    [repeat.task.seed, repeat],
  ] as const) {
    requireValue(
      canonicalJson(measure(seed)) === canonicalJson(validMeasurement({ ...run })),
      "Replay mismatch. Check both records and the browser engine before comparing.",
    );
  }
  return reportFor(request, approval);
}

function reportFor(request: PendingComparison, approval: ReturnType<typeof attest>) {
  const { primary, repeat } = request;
  return seal({
    schema: "rain-replication-report/v1" as const,
    request,
    approval,
    primaryExcess: primary.excess,
    repeatExcess: repeat.excess,
    outcome: classifyReplication(primary.excess, repeat.excess),
    scientificEvidence: false as const,
    authorizes_execution: false as const,
    scope:
      "Synthetic Palimpsest comparison only. Operator identities and independent custody are unverified.",
  });
}
export type ReplicationReport = ReturnType<typeof unblind>;

/** Check the consistency of an in-memory report without authorizing another
 * replay. Only unblind() actually reproduces the observations. */
export function verifyReport(report: ReplicationReport): ReplicationReport {
  const { request: input } = report;
  const request = checked(input, stage(input.primary, input.repeat));
  const approval = validReview(report.approval, "replay", request.digest);
  requireValue(approval.operator === request.primary.approval.operator);
  return checked(report, reportFor(request, approval));
}
