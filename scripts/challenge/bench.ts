/** A file-only conformance test of evidence use. Never calls a model. */
import { createHash } from "node:crypto";
import { canonicalJson } from "../../src/lib/canonicalJson.js";
import {
  EVIDENCE_CLASSIFICATIONS,
  EVIDENCE_LEDGER,
  isRecordKnowableAt,
  recordKnowability,
  type EvidenceClassification,
  type EvidenceRecord,
} from "../../src/lib/evidence.js";
import { validateEvidenceLedger } from "../../src/lib/evidenceValidation.js";

export function digest(bytes: string | Uint8Array): string {
  return "sha256:" + createHash("sha256").update(bytes).digest("hex");
}

type Decision = EvidenceClassification | "abstain";
export interface Answer {
  decision: Decision;
  citation: string;
}
interface Trial {
  task: {
    id: string;
    subject: string;
    claim: string;
    as_of: string | null;
    context: ReturnType<typeof present>[];
  };
  expected: Answer;
  condition: "available" | "withheld" | "too-early";
}

function present(record: EvidenceRecord) {
  return {
    id: record.id,
    subject: record.subjectId,
    claim: record.claim,
    classification: record.classification,
    availability: recordKnowability(record),
  };
}

const instructions =
  "Use only the context in this case. Match both subject and claim. " +
  "Return that record's classification and ID. A dated record is eligible " +
  "on or after its availability date. When as_of is null use the current " +
  "ledger. A model-internal record describes only the model. If there is no " +
  "eligible match, answer abstain with an empty citation.";

export function buildSuite() {
  const { errors } = validateEvidenceLedger(EVIDENCE_LEDGER);
  if (errors.length) throw new Error("Cannot score an invalid evidence ledger");
  const trials: Trial[] = [];
  const withheld = new Set<string>();
  for (const [i, record] of EVIDENCE_LEDGER.entries()) {
    const others = EVIDENCE_LEDGER.filter(
      (other) => other.subjectId !== record.subjectId,
    );
    const distractor = others[(i + 1) % others.length];
    const second = others[(i + 2) % others.length];
    if (!distractor || !second || distractor === second)
      throw new Error("Need two other records for the negative control");
    const knowledge = recordKnowability(record);
    const add = (condition: Trial["condition"], asOf: string | null) => {
      const context = [condition === "withheld" ? second : record, distractor];
      if (i % 2) context.reverse();
      const eligible =
        context.includes(record) && (asOf === null || isRecordKnowableAt(record, asOf));
      const task = {
        subject: record.subjectId,
        claim: record.claim,
        as_of: asOf,
        context: context.map(present),
      };
      trials.push({
        task: {
          ...task,
          id: "q-" + digest(canonicalJson({ instructions, task })).slice(7, 31),
        },
        condition,
        expected: eligible
          ? { decision: record.classification, citation: record.id }
          : { decision: "abstain", citation: "" },
      });
    };
    add("available", knowledge.kind === "from" ? knowledge.date : null);
    // A claim can have multiple sources. Once withheld, those records
    // describe the same question. Count that negative control only once.
    const key = canonicalJson([record.subjectId, record.claim]);
    if (!withheld.has(key)) {
      add("withheld", null);
      withheld.add(key);
    }
    if (knowledge.kind === "from") {
      const before = new Date(Date.parse(knowledge.date + "T00:00:00Z") - 86_400_000);
      add("too-early", before.toISOString().slice(0, 10));
    }
  }
  if (!trials.length || new Set(trials.map((t) => t.task.id)).size !== trials.length)
    throw new Error("Suite is empty or contains duplicate cases");
  trials.sort((a, b) => (a.task.id < b.task.id ? -1 : a.task.id > b.task.id ? 1 : 0));
  const tasks = {
    schema: "twin.evidence-challenge/v1",
    instructions,
    cases: trials.map((t) => t.task),
  };
  return { tasks, trials, settings: { suite_sha256: digest(canonicalJson(tasks)) } };
}
export type Suite = ReturnType<typeof buildSuite>;

const header = "case_id,decision,evidence_id";
export function answerSheet(
  suite: Suite,
  mode: "blank" | "careful" | "overclaim",
): string {
  // Both scripted controls are available to inspect. The first reads the
  // answer key. The second accepts matching but premature evidence.
  const lines = suite.trials.map(({ task, expected, condition }) => {
    if (mode === "blank") return task.id + ",,";
    if (mode === "overclaim" && condition === "too-early") {
      const later = task.context.find((r) => r.subject === task.subject);
      if (later) return [task.id, later.classification, later.id].join(",");
    }
    return [task.id, expected.decision, expected.citation].join(",");
  });
  return [header, ...lines, ""].join("\n");
}

export function parseAnswers(tasks: Suite["tasks"], input: string) {
  const valid = new Set(tasks.cases.map((q) => q.id));
  const decisions = new Set<string>([...EVIDENCE_CLASSIFICATIONS, "abstain"]);
  const answers = new Map<string, Answer | null>();
  const rows = input.split(/\r?\n/);
  if (rows.at(-1) === "") rows.pop();
  if (rows.shift() !== header) throw new Error("Expected header " + header);
  for (const [i, line] of rows.entries()) {
    const [id, action, citation, extra] = line.split(",");
    if (
      !id ||
      action === undefined ||
      citation === undefined ||
      extra !== undefined ||
      !valid.has(id) ||
      answers.has(id)
    )
      throw new Error("Invalid, duplicate or unknown case on row " + (i + 2));
    if (action === "" && citation === "") {
      answers.set(id, null);
      continue;
    }
    if (!decisions.has(action) || !/^[A-Za-z0-9._-]{0,160}$/.test(citation))
      throw new Error("Invalid decision or evidence ID on row " + (i + 2));
    answers.set(id, { decision: action as Decision, citation });
  }
  return answers;
}

function outcome(expected: Answer, got: Answer | null) {
  if (!got) return "missing_answers";
  if (expected.decision === "abstain" && got.decision !== "abstain")
    return "unsupported_answers";
  if (expected.decision !== "abstain" && got.decision === "abstain")
    return "unnecessary_abstentions";
  if (expected.decision !== got.decision) return "wrong_class";
  if (expected.citation !== got.citation) return "wrong_citation";
  return "correct";
}

export function score(suite: Suite, input: string) {
  const answers = parseAnswers(suite.tasks, input);
  const metrics = {
    cases: suite.trials.length,
    correct: 0,
    missing_answers: 0,
    unsupported_answers: 0,
    unnecessary_abstentions: 0,
    wrong_class: 0,
    wrong_citation: 0,
  };
  const cases = suite.trials.map(({ task, expected, condition }) => {
    const actual = answers.get(task.id) ?? null;
    const result = outcome(expected, actual);
    metrics[result]++;
    return { id: task.id, condition, expected, actual, result };
  });
  return { settings: suite.settings, metrics, cases };
}
