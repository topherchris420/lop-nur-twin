/** Offline comparison only. No acquisition, simulator execution or evidence admission. */
import { fields, requireValue } from "../../rain/curiosity/protocol";
import { canonicalJson, sha256Json } from "../../rain/sha256";
import { CONFIRMATION_LENGTH } from "./authorization";
import { OPERATOR, SHA256 } from "./contracts";
import {
  verifyReport,
  type ReplicationReport,
  type ReplicationConsent,
} from "./blindReplication";
import { compareClouds, project } from "./palimpsest";

export const captureLimit = 1024 * 1024;
const scale = 1_000_000;
const slots = ["A", "B", "C", "D"].flatMap((arm) =>
  Array.from({ length: 6 }, (_, i) => arm + (i + 1)),
);
const method =
  "Compare six matched A/B blocks and six separate C/D control blocks. A, C and D use 220 then 330 Hz. B reverses that order. Use five seconds per tone, then 120 seconds at 440 Hz without resetting. Register 512 grain centers at each endpoint in the same plate frame. Use distinct recordings and initial preparations for all 24 slots.";
const criterion =
  "Compute across minus within distance in plate radii on eight projections, excluding same-block pairs. Include each leave-one-block-out contrast. Expand their range by four times the position error on each side. Require consistent simulations, a range excluding zero and every same-order control contrast within four position errors of zero. Agreement requires matching direction and the entire range inside both model tolerances. Opposite direction or a range beyond both tolerances on one side conflicts. Otherwise report inconclusive.";

function seal<T extends object>(body: T) {
  return { ...body, digest: sha256Json(body) };
}
function match<T>(actual: unknown, expected: T) {
  requireValue(
    canonicalJson(actual) === canonicalJson(expected),
    "Packet does not match the approved plan.",
  );
  return expected;
}
function parse(text: string, limit = 32768): unknown {
  requireValue(
    typeof text === "string" &&
      text.length <= limit &&
      new TextEncoder().encode(text).length <= limit,
  );
  const data: unknown = JSON.parse(text);
  // Use plain JSON exports. Refuse duplicate keys and numbers that lose precision.
  requireValue(text.replace(/\s/g, "") === JSON.stringify(data).replace(/\s/g, ""));
  return data;
}
function pinned<T extends { digest: string }>(value: T, pin: string) {
  requireValue(
    value.digest === pin,
    "Check the digest against the separately retained copy.",
  );
  return value;
}
function hash(value: unknown): asserts value is string {
  requireValue(typeof value === "string" && SHA256.test(value));
}
function time(value: unknown): asserts value is string {
  requireValue(
    typeof value === "string" &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString() === value,
  );
}

type Scope = "register" | "capture" | "compare";
function attestation(scope: Scope, digest: string, operator: string, at: string) {
  time(at);
  requireValue(typeof operator === "string" && OPERATOR.test(operator));
  return {
    scope,
    operator,
    at,
    reviewedDigest: digest,
    identity_verified: false as const,
  };
}
function approve(scope: Scope, digest: string, consent: ReplicationConsent) {
  fields(consent, ["operator", "typedPrefix", "reviewed"]);
  requireValue(
    consent.reviewed === true &&
      consent.typedPrefix === digest.slice(0, CONFIRMATION_LENGTH),
  );
  return attestation(scope, digest, consent.operator, new Date().toISOString());
}
function checkedApproval(value: unknown, scope: Scope, digest: string) {
  fields(value, ["scope", "operator", "at", "reviewedDigest", "identity_verified"]);
  requireValue(typeof value.operator === "string" && typeof value.at === "string");
  return match(value, attestation(scope, digest, value.operator, value.at));
}

export function readSimulation(text: string, pin: string) {
  // verifyReport reconstructs both nested records, approvals, criterion and verdict.
  // This checks the export against the operator's trusted digest without a new run.
  return pinned(verifyReport(parse(text) as ReplicationReport), pin);
}

export type PhysicalSetup = {
  source: "recorded" | "synthetic";
  calibrationDigest: string;
  error: number;
  tolerance: number;
};
function setupFor(value: unknown) {
  fields(value, ["source", "calibrationDigest", "error", "tolerance"]);
  const { source, calibrationDigest, error, tolerance } = value;
  hash(calibrationDigest);
  requireValue(source === "recorded" || source === "synthetic");
  requireValue(
    typeof error === "number" &&
      error >= 1 / scale &&
      typeof tolerance === "number" &&
      tolerance > 4 * error &&
      tolerance <= 2,
  );
  return { source, calibrationDigest, error, tolerance } as const;
}

export function planPhysical(
  report: ReplicationReport,
  setup: PhysicalSetup,
  nonce: string,
) {
  requireValue(
    typeof nonce === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(nonce),
  );
  const simulation = verifyReport(report);
  requireValue(nonce !== simulation.request.primary.plan.studyId);
  return seal({
    schema: "rain-physical-plan/v1",
    simulation,
    setup: setupFor(setup),
    nonce,
    method,
    criterion,
  } as const);
}
export type PhysicalPlan = ReturnType<typeof planPhysical>;
function verifiedPlan(input: PhysicalPlan) {
  return match(input, planPhysical(input.simulation, input.setup, input.nonce));
}

// The private random nonce hides the original study and its measurements. Only
// an opaque assignment handle, setup and fixed measurement protocol cross over.
function taskFor(handle: string, setup: PhysicalSetup) {
  hash(handle);
  return seal({
    schema: "rain-physical-task/v1",
    handle,
    setup: setupFor(setup),
    method,
    criterion,
    authorizes_execution: false,
  } as const);
}
export type PhysicalTask = ReturnType<typeof taskFor>;
function checkedTask(task: PhysicalTask) {
  return match(task, taskFor(task.handle, task.setup));
}
export function readPhysicalTask(text: string, pin: string) {
  return pinned(checkedTask(parse(text) as PhysicalTask), pin);
}
function registrationFor(plan: PhysicalPlan, approval: ReturnType<typeof attestation>) {
  requireValue(approval.operator === plan.simulation.approval.operator);
  const task = taskFor(sha256Json([plan.digest, approval]), plan.setup);
  return seal({ schema: "rain-physical-registration/v1", plan, approval, task } as const);
}
export function registerPhysical(input: PhysicalPlan, consent: ReplicationConsent) {
  const plan = verifiedPlan(input);
  return registrationFor(plan, approve("register", plan.digest, consent));
}
export type PhysicalRegistration = ReturnType<typeof registerPhysical>;
function checkedRegistration(value: PhysicalRegistration) {
  const plan = verifiedPlan(value.plan);
  return match(
    value,
    registrationFor(plan, checkedApproval(value.approval, "register", plan.digest)),
  );
}
export function readPhysicalRegistration(text: string, pin: string) {
  return pinned(checkedRegistration(parse(text) as PhysicalRegistration), pin);
}

function assignmentFor(task: PhysicalTask, approval: ReturnType<typeof attestation>) {
  return seal({ schema: "rain-capture-assignment/v1", task, approval } as const);
}
export function approveCapture(input: PhysicalTask, consent: ReplicationConsent) {
  const task = checkedTask(input);
  return assignmentFor(task, approve("capture", task.digest, consent));
}
export type CaptureAssignment = ReturnType<typeof approveCapture>;
function checkedAssignment(value: CaptureAssignment) {
  const task = checkedTask(value.task);
  return match(
    value,
    assignmentFor(task, checkedApproval(value.approval, "capture", task.digest)),
  );
}
export function readCaptureAssignment(text: string, pin: string) {
  return pinned(checkedAssignment(parse(text) as CaptureAssignment), pin);
}
function header(assignment: CaptureAssignment) {
  const { source, calibrationDigest } = assignment.task.setup;
  return {
    schema: "rain-grain-centers/v1",
    assignmentDigest: assignment.digest,
    source,
    calibrationDigest,
    unit: "millionths of plate radius",
  } as const;
}

export function captureTemplate(input: CaptureAssignment) {
  const assignment = checkedAssignment(input);
  return {
    ...header(assignment),
    captures: slots.map((slot) => ({
      slot,
      capturedAt: "",
      captureDigest: "",
      xy: [] as number[],
    })),
  };
}
function observations(assignment: CaptureAssignment, input: unknown) {
  fields(input, [
    "schema",
    "assignmentDigest",
    "source",
    "calibrationDigest",
    "unit",
    "captures",
  ]);
  const { captures } = input;
  requireValue(Array.isArray(captures) && captures.length === slots.length);
  const sources = new Set<string>([assignment.task.setup.calibrationDigest]),
    clouds = new Set<string>();
  const rows = captures.map((value: unknown, index) => {
    fields(value, ["slot", "capturedAt", "captureDigest", "xy"]);
    const { slot, capturedAt, captureDigest, xy } = value;
    hash(captureDigest);
    time(capturedAt);
    requireValue(
      slot === slots[index] &&
        typeof slot === "string" &&
        Date.parse(capturedAt) >= Date.parse(assignment.approval.at) &&
        !sources.has(captureDigest) &&
        Array.isArray(xy) &&
        xy.length === 1024,
    );
    sources.add(captureDigest);
    const positions = new Set<number>();
    const coords: number[] = [];
    for (let i = 0; i < xy.length; i += 2) {
      const x: unknown = xy[i],
        y: unknown = xy[i + 1];
      requireValue(
        typeof x === "number" &&
          typeof y === "number" &&
          Number.isSafeInteger(x) &&
          Number.isSafeInteger(y) &&
          x * x + y * y <= scale * scale,
      );
      positions.add((x + scale) * (2 * scale + 1) + (y + scale));
      coords.push(x, y);
    }
    // Distinct centers and no reused endpoints, even after reordering grains.
    const cloud = sha256Json([...positions].sort((a, b) => a - b));
    requireValue(positions.size === 512 && !clouds.has(cloud));
    clouds.add(cloud);
    return { slot, capturedAt, captureDigest, xy: coords };
  });
  return match(input, { ...header(assignment), captures: rows });
}

function receiptFor(assignment: CaptureAssignment, input: unknown, at: string) {
  time(at);
  const data = observations(assignment, input);
  requireValue(
    data.captures.every((row) => Date.parse(row.capturedAt) <= Date.parse(at)),
  );
  return seal({
    schema: "rain-physical-return/v1",
    assignment,
    data,
    at,
    source_verified: false,
    authorizes_execution: false,
  } as const);
}
/** Bind provenance and samples without computing or revealing the contrast. */
export function sealCaptures(input: CaptureAssignment, text: string) {
  const assignment = checkedAssignment(input);
  return receiptFor(assignment, parse(text, captureLimit), new Date().toISOString());
}
export type PhysicalReceipt = ReturnType<typeof sealCaptures>;

function stage(input: PhysicalRegistration, returned: PhysicalReceipt) {
  const registration = checkedRegistration(input);
  const assignment = checkedAssignment(returned.assignment);
  match(assignment.task, registration.task);
  requireValue(
    Date.parse(assignment.approval.at) >= Date.parse(registration.approval.at),
    "Capture approval predates the registration. Check custody and clock settings.",
  );
  const { primary, repeat } = registration.plan.simulation.request;
  requireValue(
    [primary, repeat].every(
      (run) =>
        run.approval.operator.toLowerCase() !==
        assignment.approval.operator.toLowerCase(),
    ),
    "The capture operator must be independent of both simulation operators.",
  );
  const receipt = match(returned, receiptFor(assignment, returned.data, returned.at));
  return seal({ schema: "rain-physical-review/v1", registration, receipt } as const);
}
export function preparePhysicalComparison(
  input: PhysicalRegistration,
  text: string,
  pin: string,
) {
  return stage(input, pinned(parse(text, captureLimit) as PhysicalReceipt, pin));
}
export type PhysicalReview = ReturnType<typeof preparePhysicalComparison>;

// Use the simulator's endpoint statistic, without invoking its dynamics.
// Deleting one preparation removes every pair touching that block. The 15
// contrasts share endpoints, so they are not 15 independent observations.
function summarize(a: Float64Array[], b: Float64Array[]) {
  const { between, within, excess, pairs } = compareClouds(a, b);
  const omitted = a.map((_row, index) => {
    const remaining = pairs.filter((p) => p.i !== index && p.j !== index);
    const reduced =
      remaining.reduce((sum, p) => sum + (p.ab + p.ba - p.aa - p.bb) / 2, 0) /
      remaining.length;
    return { block: index + 1, excess: reduced, shift: reduced - excess };
  });
  const largest = omitted.reduce((x, y) =>
    Math.abs(y.shift) > Math.abs(x.shift) ? y : x,
  );
  const values = [excess, ...omitted.map((row) => row.excess)];
  return {
    between,
    within,
    excess,
    omitted,
    largest,
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

type Endpoint = ReturnType<typeof summarize>;
function diagnostics(
  report: ReplicationReport,
  observed: Endpoint,
  control: Endpoint,
  setup: PhysicalSetup,
) {
  const { primary, repeat } = report.request;
  // Moving each registered center by at most e changes each projected W1 by
  // at most 2e, and the difference of two such distances by at most 4e.
  const allowance = 4 * setup.error;
  const low = observed.min - allowance,
    high = observed.max + allowance;
  const direction = low > 0 ? "positive" : high < 0 ? "negative" : "unresolved";
  const controlPeak = Math.max(Math.abs(control.min), Math.abs(control.max));
  const residuals = [primary, repeat].map((run) => ({
    between: observed.between - run.between,
    within: observed.within - run.within,
    excess: observed.excess - run.excess,
    low: low - run.excess,
    high: high - run.excess,
  }));
  const limit = setup.tolerance;
  let outcome: ReplicationReport["outcome"] = "inconclusive";
  let reason: string;
  if (controlPeak > allowance)
    reason =
      "Same-order controls exceed the error bound. Inspect preparation and plate registration for the most influential control block.";
  else if (report.outcome !== "consistent")
    reason =
      "The simulations lack a common resolved direction. Review the original comparison before interpreting a physical match.";
  else if (direction === "unresolved")
    reason =
      "The observation range includes zero. Review localization error and the most influential block.";
  else if ((direction === "positive") !== primary.excess > 0) {
    outcome = "conflicting";
    reason =
      "The observed direction opposes both simulations. Check the A/B labels, timing and initial preparation.";
  } else if (residuals.every((r) => r.low >= -limit && r.high <= limit)) {
    outcome = "consistent";
    reason =
      "Both model tolerances contain the full observation range in the same direction.";
  } else if (
    residuals.every((r) => r.low > limit) ||
    residuals.every((r) => r.high < -limit)
  ) {
    outcome = "conflicting";
    reason =
      "The direction matches but the range lies beyond both tolerances. Check scale calibration and the larger distance residual.";
  } else
    reason =
      "The range only partly matches the two tolerances. Review block sensitivity and calibration without changing the registered limits.";
  return { outcome, reason, direction, allowance, low, high, controlPeak, residuals };
}

export function comparePhysical(input: PhysicalReview, consent: ReplicationConsent) {
  const request = match(input, stage(input.registration, input.receipt));
  const { registration, receipt } = request;
  const approval = approve("compare", request.digest, consent);
  requireValue(approval.operator === registration.approval.operator);
  const { simulation, setup } = registration.plan;
  const clouds = receipt.data.captures.map((c) =>
    project(Float64Array.from(c.xy, (n) => n / scale)),
  );
  const observed = summarize(clouds.slice(0, 6), clouds.slice(6, 12));
  const control = summarize(clouds.slice(12, 18), clouds.slice(18));
  return seal({
    schema: "rain-physical-comparison/v1",
    registrationDigest: registration.digest,
    simulationDigest: simulation.digest,
    roundDigest: simulation.request.primary.plan.roundDigest,
    receiptDigest: receipt.digest,
    setup,
    approval,
    method,
    criterion,
    unit: "plate radii",
    observed,
    control,
    simulation: [simulation.primaryExcess, simulation.repeatExcess],
    ...diagnostics(simulation, observed, control, setup),
    scope:
      setup.source === "synthetic"
        ? "Synthetic rehearsal only. No physical observations."
        : "Operator-declared recordings. Provenance, calibration and independent custody remain unverified.",
    source_verified: false,
    scientificEvidence: false,
    authorizes_execution: false,
  } as const);
}
export type PhysicalComparison = ReturnType<typeof comparePhysical>;
