/** Editorial implications of explicit contradictions. Never mutate the pinned graph. */
import { fields, prose, requireValue } from "../../rain/curiosity/protocol.js";
import {
  PERSPECTIVES,
  isPerspective,
  type Perspective,
} from "../../rain/meeting/perspectives.js";
import { MODEL_ID } from "../../rain/protocol.js";
import { canonicalJson, sha256Json } from "../../rain/sha256.js";
import {
  digest,
  edges,
  entry,
  nodes,
  passage,
  trace,
  type Citation,
} from "./evidencePilot.js";
import { ruleQuestion } from "./questionRules.js";

// A counterexample may be settled while the fate of a downstream claim is open.
// Neither an ordinary negative result nor a "challenges" edge creates a case.
export function contradictions() {
  return edges
    .filter((e) => e.relation === "contradicts")
    .map((edge) => {
      const withdrawn = [edge.from, edge.to].some(
        (id) => entry(id).status === "Withdrawn",
      );
      const claims = withdrawn
        ? []
        : trace(edge.to, "dependents", nodes.length, edge.to)
            .reached.filter((n) => entry(n.id).status === "Under review")
            .flatMap(({ id }) => {
              const { path } = trace(id, "inputs", nodes.length, edge.to);
              if (!path || path.some((e) => entry(e.to).status === "Withdrawn"))
                return [];
              return [{ id, path: [id, ...path.map((e) => e.to)] }];
            });
      return { edge, claims, withdrawn };
    });
}

export function questionContext(edgeId: string, claimId: string) {
  const item = contradictions().find((c) => c.edge.id === edgeId);
  const claim = item?.claims.find((c) => c.id === claimId);
  requireValue(item && claim, "No open implication for this contradiction");
  const { edge } = item;
  const records = [...new Set([edge.from, edge.to, ...claim.path])].map((id) => {
    const { label, status, note, citations } = entry(id);
    return {
      id,
      label,
      status,
      note,
      excerpts: citations.map((key) => ({ key, quote: passage(key).quote })),
    };
  });
  return {
    graph: digest,
    edgeId,
    claimId,
    reason: edge.reason,
    path: claim.path,
    records,
  };
}
export type QuestionContext = ReturnType<typeof questionContext>;

export function validateAnswer(context: QuestionContext, value: unknown) {
  fields(value, ["seat", "question", "rationale", "cites"]);
  const { seat, question, rationale, cites } = value;
  requireValue(isPerspective(seat));
  if (question !== null) {
    prose(question, 400);
    requireValue(question.endsWith("?"), "Expected a question");
  }
  prose(rationale, 400);
  const keys = new Set<string>(
    context.records.flatMap((n) => n.excerpts.map((e) => e.key)),
  );
  requireValue(
    Array.isArray(cites) &&
      cites.length <= keys.size &&
      new Set(cites).size === cites.length,
  );
  requireValue(
    cites.every((k) => typeof k === "string" && keys.has(k)) &&
      context.records
        .filter((r, i) => i < 2 || r.id === context.claimId)
        .every((n) => cites.includes(n.excerpts[0]!.key)),
    "Cite the primary passages of the objection, target and affected claim",
  );
  return { seat, question, rationale, cites: [...cites] as Citation[] };
}

function slate(context: QuestionContext, model: string | null, answers: unknown) {
  requireValue(Array.isArray(answers) && answers.length === PERSPECTIVES.length);
  const proposals = PERSPECTIVES.map((seat, i) => {
    const answer = validateAnswer(context, answers[i]);
    requireValue(answer.seat === seat);
    return answer;
  });
  const body = {
    schema: "rain-observatory-questions/v1",
    graph: context.graph,
    edgeId: context.edgeId,
    claimId: context.claimId,
    model,
    proposals,
    authorizes_execution: false,
    scientificEvidence: false,
  } as const;
  return { ...body, digest: sha256Json(body) };
}
export type Slate = ReturnType<typeof slate>;

export function propose(edgeId: string, claimId: string) {
  const context = questionContext(edgeId, claimId);
  return slate(
    context,
    null,
    PERSPECTIVES.map((seat) => ruleQuestion(context, seat)),
  );
}

export function modelPacket(
  edgeId: string,
  claimId: string,
  model: string,
  answers: unknown,
) {
  requireValue(typeof model === "string" && MODEL_ID.test(model));
  return slate(questionContext(edgeId, claimId), model, answers);
}

export const modelBytes = 32768;
/** Import only model prose. Never read a verdict, graph, or authority from a file. */
export function readModelPacket(text: string) {
  requireValue(
    text.length <= modelBytes && new TextEncoder().encode(text).length <= modelBytes,
  );
  const value: unknown = JSON.parse(text);
  fields(value, [
    "schema",
    "graph",
    "edgeId",
    "claimId",
    "model",
    "proposals",
    "authorizes_execution",
    "scientificEvidence",
    "digest",
  ]);
  const { edgeId, claimId, model, proposals } = value;
  requireValue(
    typeof edgeId === "string" &&
      typeof claimId === "string" &&
      typeof model === "string",
  );
  const expected = modelPacket(edgeId, claimId, model, proposals);
  requireValue(
    canonicalJson(value) === canonicalJson(expected),
    "Stale or altered questions",
  );
  return expected;
}

export const decisions = ["Keep for notebook", "Defer", "Decline"] as const;
type Decision = (typeof decisions)[number];
type Review = { seat: Perspective; decision: Decision; reason: string };
type RecordedReview = Review & { setDigest: string };
export type ReviewBook = { slate: Slate; history: RecordedReview[] };

function validateReview(s: Slate, r: Review) {
  prose(r.reason, 400);
  requireValue(
    decisions.includes(r.decision) &&
      s.proposals.some((p) => p.seat === r.seat && p.question !== null),
  );
}

export function recordReview(book: ReviewBook, r: Review): ReviewBook {
  requireValue(book.history.length < 64);
  fields(r, ["seat", "decision", "reason"]);
  validateReview(book.slate, r);
  return { ...book, history: [...book.history, { ...r, setDigest: book.slate.digest }] };
}

export function reviewFile(book: ReviewBook) {
  const { slate: s, history } = book;
  const context = questionContext(s.edgeId, s.claimId);
  const expected =
    s.model === null
      ? propose(s.edgeId, s.claimId)
      : modelPacket(s.edgeId, s.claimId, s.model, s.proposals);
  requireValue(canonicalJson(s) === canonicalJson(expected));
  requireValue(history.length <= 64);
  for (const r of history) {
    fields(r, ["seat", "decision", "reason", "setDigest"]);
    requireValue(r.setDigest === s.digest, "Review refers to different questions");
    validateReview(s, r);
  }
  const keys = new Set(context.records.flatMap((n) => n.excerpts.map((e) => e.key)));
  const body = {
    schema: "rain-observatory-review/v1",
    origin: s.model === null ? "Offline rules" : "Imported model questions · unverified",
    slate: expected,
    history,
    context,
    sources: [...keys].map((key) => ({ key, ...passage(key) })),
    authorizes_execution: false,
    scientificEvidence: false,
  };
  return { ...body, digest: sha256Json(body) };
}

/** A review permits only an editable draft. The notebook has its own human gate. */
export function draftQuestion(book: ReviewBook, seat: Perspective) {
  const record = reviewFile(book);
  const decision = record.history
    .slice()
    .reverse()
    .find((r) => r.seat === seat);
  const p = record.slate.proposals.find((a) => a.seat === seat);
  requireValue(
    p?.question && decision?.decision === "Keep for notebook",
    "Review this question first",
  );
  return {
    objective: p.question,
    reading: record.slate.claimId,
    digest: sha256Json({ review: record.digest, seat }),
    origin: "Observatory" as const,
    seat,
    imported: record.slate.model !== null,
  };
}
