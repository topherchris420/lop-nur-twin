/** Closed, offline checkpoints for one fixed study. Deserialization never runs the plate. */
import { mulberry32 } from "../../lib/noise";
import { isPerspective, type Perspective } from "../../rain/meeting/perspectives";
import { fields, requireValue } from "../../rain/curiosity/protocol";
import { parseIndependentJson } from "../../rain/curiosity/independent";
import { canonicalJson, sha256Json } from "../../rain/sha256";
import { OPERATOR, SHA256 } from "./contracts";
import { questions, designOrigin, designBrief, toneScope } from "./toneQuestions";
import { methods } from "./toneSources";
import { measureRotation, assessRotation } from "./rotationTrial";
import { measureSpacing, assessSpacing } from "./spacingTrial";
import { measureImprint, assessImprint } from "./imprintTrial";
import { measureDecoding, assessDecoding } from "./decoderTrial";

function sealed<T extends object>(body: T) {
  return { ...body, digest: sha256Json(body) };
}
function same<T>(data: unknown, expected: T) {
  requireValue(
    canonicalJson(data) === canonicalJson(expected),
    "Record or method has changed.",
  );
  return expected;
}
function parse(json: string) {
  const data = parseIndependentJson(json);
  requireValue(
    json.replace(/\s/g, "") === JSON.stringify(data).replace(/\s/g, ""),
    "Use the original JSON export.",
  );
  return data;
}
export const proposalBook = sealed({
  schema: "rain-tone-proposals/v1",
  origin: designOrigin,
  brief: designBrief,
  lead: "Elena",
  proposals: questions,
  scope: toneScope,
  authorizes_execution: false,
});

type Stage = "primary" | "repeat";
function block(seat: Perspective, stage: Stage, id: string) {
  requireValue(isPerspective(seat) && typeof id === "string" && SHA256.test(id));
  const q = questions[seat];
  const first = stage === "primary" ? q.first : q.repeat;
  const { title, ask, prediction, method, control, rule } = q;
  return sealed({
    schema: "rain-tone-plan/v1",
    stage,
    id,
    seat,
    title,
    ask,
    prediction,
    method,
    control,
    rule,
    proposalDigest: proposalBook.digest,
    sources: methods,
    firstSeed: first,
    trainingCount: q.training,
    testCount: q.tests,
    lastSeed: first + q.training + q.tests - 1,
    scope: toneScope,
    authorizes_execution: false,
  } as const);
}
export type TonePlan = ReturnType<typeof block>;
export function registerTrial(seat: Perspective, uuid: string) {
  requireValue(
    typeof uuid === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(uuid),
  );
  return block(seat, "primary", sha256Json({ seat, uuid }));
}
function checkedPlan(value: unknown) {
  requireValue(
    value &&
      typeof value === "object" &&
      "seat" in value &&
      isPerspective(value.seat) &&
      "stage" in value &&
      (value.stage === "primary" || value.stage === "repeat") &&
      "id" in value &&
      typeof value.id === "string",
  );
  return same(value, block(value.seat, value.stage, value.id));
}
export function readPlan(json: string, pin: string) {
  const plan = checkedPlan(parse(json));
  requireValue(
    plan.digest === pin,
    "The plan digest must match the separately retained value.",
  );
  return plan;
}
export function repeatPlan(input: TonePlan) {
  const plan = checkedPlan(input);
  requireValue(plan.stage === "primary");
  return block(
    plan.seat,
    "repeat",
    sha256Json({ protocol: plan.digest, stage: "repeat" }),
  );
}

type Operation = Stage | "replay";
function request(stage: Operation, digest: string, operator: string) {
  requireValue(typeof operator === "string" && OPERATOR.test(operator));
  return sealed({ stage, subject: digest, operator });
}
export function runRequest(plan: TonePlan, operator: string) {
  const valid = checkedPlan(plan);
  return request(valid.stage, valid.digest, operator);
}
type Request = ReturnType<typeof request>;
type Consent = { reviewed: boolean; typedPrefix: string; operator: string };
function priorReview(req: Request, at: unknown) {
  requireValue(
    typeof at === "string" &&
      Number.isFinite(Date.parse(at)) &&
      new Date(at).toISOString() === at,
  );
  return { ...req, at, identity_verified: false };
}
function approve(req: Request, consent: Consent) {
  fields(consent, ["operator", "reviewed", "typedPrefix"]);
  requireValue(
    consent.reviewed === true &&
      consent.typedPrefix === req.digest.slice(0, 8) &&
      consent.operator === req.operator,
    "Review and confirm this exact request.",
  );
  return priorReview(req, new Date().toISOString());
}

const columns = {
  James: ["seed", "aligned", "half", "full", "quietAligned", "quietHalf", "quietFull"],
  Jasmine: ["seed", "moved", "middleErrors", "edgeErrors"],
  Luca: ["seed", "x", "y", "controlX", "controlY"],
  Elena: ["seed", "correctCost", "swappedCost", "controlGap"],
} as const;
type Row = Record<string, number>;
type Score = { valid: boolean; passes: boolean; metrics: Record<string, number> };
function assess(plan: TonePlan, raw: unknown): { rows: Row[]; score: Score } {
  requireValue(Array.isArray(raw) && raw.length === plan.testCount);
  const rows = raw.map((v: unknown, i) => {
    fields(v, [...columns[plan.seat]]);
    requireValue(
      v.seed === plan.firstSeed + plan.trainingCount + i &&
        Object.values(v).every((x) => typeof x === "number" && Number.isFinite(x)),
    );
    return v as Row;
  });
  // Narrow only after checking the exact row keys, numeric types and complete seed sequence.
  switch (plan.seat) {
    case "James":
      return {
        rows,
        score: assessRotation(rows as ReturnType<typeof measureRotation>[]),
      };
    case "Jasmine":
      return { rows, score: assessSpacing(rows as ReturnType<typeof measureSpacing>[]) };
    case "Luca":
      return { rows, score: assessImprint(rows as ReturnType<typeof measureImprint>[]) };
    case "Elena":
      requireValue(
        rows.every((r) =>
          [r.correctCost, r.swappedCost, r.controlGap].every(
            (x) => x !== undefined && x >= 0 && x <= 4,
          ),
        ),
      );
      return { rows, score: assessDecoding(rows as ReturnType<typeof measureDecoding>) };
  }
}

function measure(plan: TonePlan) {
  const seeds = Array.from({ length: plan.testCount }, (_, i) => plan.firstSeed + i);
  switch (plan.seat) {
    case "James":
      return seeds.map(measureRotation);
    case "Jasmine":
      return seeds.map(measureSpacing);
    case "Luca":
      return seeds.map(measureImprint);
    case "Elena": {
      const draw = mulberry32(0x7a31bc19 ^ plan.firstSeed);
      return measureDecoding(
        plan.firstSeed,
        seeds.map(() => draw() < 0.5),
      );
    }
  }
}
function receipt(plan: TonePlan, approval: ReturnType<typeof priorReview>, raw: unknown) {
  const { rows, score } = assess(plan, raw);
  const verdict = !score.valid
    ? "Control failed"
    : score.passes
      ? "Threshold met"
      : "Threshold missed";
  return sealed({
    schema: "rain-tone-receipt/v1",
    plan,
    approval,
    rows,
    score,
    verdict,
    source: "Palimpsest simulation",
    scientificEvidence: false,
    authorizes_execution: false,
  } as const);
}
export type ToneRun = ReturnType<typeof receipt>;
export function runTrial(input: TonePlan, consent: Consent) {
  const plan = checkedPlan(input);
  const approval = approve(runRequest(plan, consent.operator), consent);
  return receipt(plan, approval, measure(plan));
}
function checkedRun(value: unknown) {
  requireValue(
    value &&
      typeof value === "object" &&
      "plan" in value &&
      "approval" in value &&
      "rows" in value,
  );
  const plan = checkedPlan(value.plan);
  const a = value.approval;
  requireValue(
    a &&
      typeof a === "object" &&
      "operator" in a &&
      typeof a.operator === "string" &&
      "at" in a,
  );
  return same(
    value,
    receipt(plan, priorReview(runRequest(plan, a.operator), a.at), value.rows),
  );
}
export function readRun(json: string, pin: string) {
  const run = checkedRun(parse(json));
  requireValue(
    run.digest === pin,
    "Check the digest against the separately held receipt.",
  );
  return run;
}

export function pairRequest(primary: ToneRun, repeat: ToneRun, operator: string) {
  const a = checkedRun(primary),
    b = checkedRun(repeat);
  same(b.plan, repeatPlan(a.plan));
  requireValue(
    a.approval.operator.toLowerCase() !== b.approval.operator.toLowerCase(),
    "Use different operators for the two blocks.",
  );
  return request("replay", sha256Json([a.digest, b.digest]), operator);
}
export function replayPair(primary: ToneRun, repeat: ToneRun, consent: Consent) {
  const review = approve(pairRequest(primary, repeat, consent.operator), consent);
  const replay = [primary, repeat].map((r) => {
    const rows = measure(r.plan);
    return {
      stored: sha256Json(r.rows),
      replayed: sha256Json(rows),
      matches: canonicalJson(r.rows) === canonicalJson(rows),
    };
  });
  const p = primary.score,
    b = repeat.score;
  const dot =
    primary.plan.seat === "Luca"
      ? p.metrics.x! * b.metrics.x! + p.metrics.y! * b.metrics.y!
      : null;
  const verdict = !replay.every((r) => r.matches)
    ? "Replay mismatch"
    : !p.valid || !b.valid
      ? "Control failed"
      : !p.passes || !b.passes || (dot !== null && dot <= 0)
        ? "Prediction failed"
        : "Both blocks met the rule";
  return sealed({
    schema: "rain-tone-comparison/v1",
    primary,
    repeat,
    review,
    replay,
    dot,
    verdict,
    scope:
      "Repeated with the same code on separate seeds. Identity, custody and independent implementation unverified.",
    authorizes_execution: false,
    scientificEvidence: false,
  });
}
