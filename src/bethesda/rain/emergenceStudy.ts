/** Sealed judgments for Project Emergence. No inference, model or experiment runner. */
import {
  parseIndependentJson,
  readIndependentReveal,
} from "../../rain/curiosity/independent";
import { fields, requireValue } from "../../rain/curiosity/protocol";
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { CONFIRMATION_LENGTH } from "./authorization";
import { SHA256 } from "./contracts";
import { singleLine } from "./reviewDossier";

export type Judgment = "A" | "B" | "abstain";
type Reference = { answer: "A" | "B"; source: string };
type Item = { id: string; question: string };
type Period = { start: string; end: string; cases: Item[] };
type First = { seat: Perspective; answer: Judgment; reply: string };
type Reading = { studyId: string; round: string; first: First[] };
type Decision = { id: string; reading: Reading | null; team: Judgment | null };

const protocol =
  "Team correct per registered case minus the mean of all four first readings, in percentage points. Missing and abstaining judgments earn no credit. Report coverage and both directions of change on answered pairs.";

function seal<T extends object>(body: T) {
  return { ...body, digest: sha256Json(body) };
}

function identifier(value: unknown): asserts value is string {
  requireValue(typeof value === "string" && /^[a-zA-Z0-9_-]{1,32}$/.test(value));
}

function day(value: unknown): asserts value is string {
  requireValue(
    typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      new Date(value).toISOString().slice(0, 10) === value,
  );
}

function choice(value: unknown): asserts value is Judgment {
  requireValue(value === "A" || value === "B" || value === "abstain");
}

// Build the same public registration on both sides of the custody boundary.
// Never copy private answers, their evidence references or salt to the plan.
function decode(json: string, privateKey: boolean) {
  const input = parseIndependentJson(json);
  const common = ["schema", "study", "allowModel", "periods"];
  fields(input, [
    ...common,
    ...(privateKey
      ? ["salt"]
      : ["protocol", "keyCommitment", "digest", "authorizes_execution"]),
  ]);
  const { study, allowModel } = input;
  identifier(study);
  requireValue(typeof allowModel === "boolean");
  if (privateKey) {
    requireValue(
      input.schema === "rain-emergence-key/v1" &&
        typeof input.salt === "string" &&
        SHA256.test(input.salt),
    );
  }
  const ids = new Set<string>(),
    questions = new Set<string>();
  const key: Reference[] = [];
  let previous = "";
  requireValue(
    Array.isArray(input.periods) &&
      input.periods.length >= 1 &&
      input.periods.length <= 6,
  );
  const periods: Period[] = input.periods.map((period: unknown) => {
    fields(period, ["start", "end", "cases"]);
    const { start, end } = period;
    day(start);
    day(end);
    requireValue(start <= end && start > previous);
    previous = end;
    requireValue(Array.isArray(period.cases) && period.cases.length > 0);
    const cases = period.cases.map((item: unknown) => {
      fields(
        item,
        privateKey ? ["id", "question", "answer", "source"] : ["id", "question"],
      );
      const { id, question, answer, source } = item;
      identifier(id);
      singleLine(question, 500);
      const normalized = question.normalize("NFKC").toLowerCase().replace(/ +/g, " ");
      requireValue(ids.size < 24 && !ids.has(id) && !questions.has(normalized));
      ids.add(id);
      questions.add(normalized);
      if (privateKey) {
        requireValue(
          (answer === "A" || answer === "B") &&
            typeof source === "string" &&
            SHA256.test(source),
        );
        key.push({ answer, source });
      }
      return { id, question };
    });
    return { start, end, cases };
  });
  const keyCommitment = privateKey ? sha256Json(input) : input.keyCommitment;
  requireValue(typeof keyCommitment === "string" && SHA256.test(keyCommitment));
  const plan = seal({
    schema: "rain-emergence-plan/v1",
    study,
    allowModel,
    periods,
    keyCommitment,
    protocol,
    authorizes_execution: false,
  });
  if (!privateKey) requireValue(sha256Json(input) === sha256Json(plan));
  return { plan, key };
}

/** Custodian only. Retain the original salted key outside the study workspace. */
export function registerEmergence(json: string) {
  return decode(json, true).plan;
}
export type EmergencePlan = ReturnType<typeof registerEmergence>;

function commit(plan: EmergencePlan, decisions: Decision[]) {
  return seal({
    schema: "rain-emergence-decisions/v1",
    plan: plan.digest,
    decisions,
    authorizes_execution: false,
  });
}

type Scored = Decision & Reference;
function counts() {
  return { correct: 0, wrong: 0, abstained: 0, missing: 0 };
}
function tally(
  count: ReturnType<typeof counts>,
  value: Judgment | null,
  key: Reference["answer"],
) {
  if (value === null) count.missing++;
  else if (value === "abstain") count.abstained++;
  else if (value === key) count.correct++;
  else count.wrong++;
}

function summarize(rows: Scored[]) {
  const first = counts(),
    team = counts();
  const seats = PERSPECTIVES.map((seat) => ({ seat, ...counts() }));
  const pairs = {
    improved: 0,
    regressed: 0,
    stableCorrect: 0,
    stableWrong: 0,
    unavailable: 0,
  };
  for (const row of rows) {
    tally(team, row.team, row.answer);
    for (const [i, seat] of seats.entries()) {
      const vote = row.reading?.first[i]?.answer ?? null;
      tally(first, vote, row.answer);
      tally(seat, vote, row.answer);
      if (!vote || vote === "abstain" || !row.team || row.team === "abstain")
        pairs.unavailable++;
      else if (vote === row.team) {
        if (vote === row.answer) pairs.stableCorrect++;
        else pairs.stableWrong++;
      } else if (row.team === row.answer) pairs.improved++;
      else pairs.regressed++;
    }
  }
  const registered = rows.length;
  const comparisons = registered * seats.length;
  const compared = comparisons - pairs.unavailable;
  const net = team.correct * seats.length - first.correct;
  return {
    registered,
    team,
    first,
    seats,
    pairs,
    compared,
    differencePoints: (100 * net) / comparisons,
    pairedDifferencePoints: compared
      ? (100 * (pairs.improved - pairs.regressed)) / compared
      : null,
    // Extremes for missing judgments only. An explicit abstention stays fixed.
    missingRangePoints: {
      low: (100 * (net - first.missing)) / comparisons,
      high: (100 * (net + team.missing * seats.length)) / comparisons,
    },
  };
}

function evaluate(
  plan: EmergencePlan,
  receipt: ReturnType<typeof commit>,
  key: Reference[],
) {
  const rows = structuredClone(receipt.decisions).map((d, i) => ({ ...d, ...key[i]! }));
  let offset = 0;
  let previous: ReturnType<typeof summarize> | undefined;
  const periods = plan.periods.map(({ start, end, cases }) => {
    const result = summarize(rows.slice(offset, offset + cases.length));
    offset += cases.length;
    const changePoints =
      previous?.compared && result.compared
        ? result.differencePoints - previous.differencePoints
        : null;
    previous = result;
    return { start, end, ...result, changePoints };
  });
  return seal({
    schema: "rain-emergence-report/v1",
    study: plan.study,
    protocol,
    plan: plan.digest,
    decisions: receipt.digest,
    approval: {
      operator: "human",
      scope: "score-once",
      decisionDigest: receipt.digest,
      identity_verified: false,
    },
    authorizes_execution: false,
    scientificEvidence: false,
    overall: summarize(rows),
    periods,
    rows,
  });
}
export type EmergenceReport = ReturnType<typeof evaluate>;

/** No reopen path after locking judgments. The answer key can enter only then. */
export class EmergenceStudy {
  readonly #plan: EmergencePlan;
  readonly #cases: Item[];
  readonly #decisions: Decision[] = [];
  #pending: Reading | null = null;
  #receipt?: ReturnType<typeof commit>;
  #key?: Reference[];
  #scored = false;

  constructor(publicPlan: string) {
    this.#plan = decode(publicPlan, false).plan;
    this.#cases = this.#plan.periods.flatMap((period) => period.cases);
  }

  get plan() {
    return structuredClone(this.#plan);
  }

  status() {
    return structuredClone({
      current: this.#cases[this.#decisions.length],
      total: this.#cases.length,
      decisions: this.#decisions,
      pending: this.#pending,
      receipt: this.#receipt,
      ready: !!this.#key && !this.#scored,
    });
  }

  readRound(json: string, pin: string) {
    const item = this.#cases[this.#decisions.length];
    requireValue(item && !this.#pending && typeof pin === "string" && SHA256.test(pin));
    const round = readIndependentReveal(json, pin);
    const { id, reading, memory, allowModel } = round.brief;
    requireValue(
      round.question === item.question &&
        reading === null &&
        memory === null &&
        allowModel === this.#plan.allowModel &&
        !this.#decisions.some((d) => d.reading?.studyId === id),
    );
    const first = round.replies.map(({ seat, conclusion, digest }) => {
      choice(conclusion);
      return { seat, answer: conclusion, reply: digest };
    });
    this.#pending = { studyId: id, round: round.digest, first };
  }

  record(id: string, round: string | null, team: Judgment | null) {
    const item = this.#cases[this.#decisions.length];
    requireValue(item && item.id === id && (this.#pending?.round ?? null) === round);
    if (team !== null) {
      requireValue(this.#pending);
      choice(team);
    }
    this.#decisions.push({ id, reading: this.#pending, team });
    this.#pending = null;
  }

  lock() {
    requireValue(!this.#receipt && this.#decisions.length === this.#cases.length);
    this.#receipt = commit(this.#plan, this.#decisions);
  }

  receiveKey(json: string) {
    requireValue(this.#receipt && !this.#key && !this.#scored);
    const { plan, key } = decode(json, true);
    requireValue(plan.digest === this.#plan.digest);
    this.#key = key;
  }

  score(consent: {
    operator: "human";
    digest: string;
    reviewed: boolean;
    typedPrefix: string;
  }) {
    fields(consent, ["operator", "digest", "reviewed", "typedPrefix"]);
    requireValue(
      this.#receipt &&
        this.#key &&
        !this.#scored &&
        consent.operator === "human" &&
        consent.reviewed === true &&
        consent.digest === this.#receipt.digest &&
        consent.typedPrefix === this.#receipt.digest.slice(0, CONFIRMATION_LENGTH),
    );
    this.#scored = true;
    return evaluate(this.#plan, this.#receipt, this.#key);
  }
}
