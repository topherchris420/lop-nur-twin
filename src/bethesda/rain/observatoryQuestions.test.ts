import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { audit, pinned } from "../../../scripts/verify-evidence-pilot";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { validateExperiment } from "./experiments";
import { edges, nodes, passage, pilot } from "./evidencePilot";
import {
  contradictions,
  draftQuestion,
  modelBytes,
  modelPacket,
  propose,
  questionContext,
  readModelPacket,
  recordReview,
  reviewFile,
  type ReviewBook,
} from "./observatoryQuestions";
import Curiosity from "./Curiosity";
import Questions from "./QuestionDesk";

const edge = "spike.contradicts.step39";
const claim = "prop";
const slate = propose(edge, claim);
const initial: ReviewBook = { slate, history: [] };
const keep = {
  seat: "James",
  decision: "Keep for notebook",
  reason: "Check the manuscript first.",
} as const;
const model = modelPacket(edge, claim, "fixture", slate.proposals);
function resign(change: Record<string, unknown>) {
  const { digest, ...body } = model;
  expect(digest).toHaveLength(64);
  const replacement = { ...body, ...change };
  return JSON.stringify({ ...replacement, digest: sha256Json(replacement) });
}

describe("Research Observatory · open implications", () => {
  it("follows only explicit contradictions to still open claims, preserving withdrawals", () => {
    const before = sha256Json(pilot);
    const cases = contradictions();
    expect(cases.map((c) => [c.edge.id, c.claims.map((n) => n.path)])).toEqual([
      [
        edge,
        [
          ["prop", "step39"],
          ["percent", "prop", "step39"],
        ],
      ],
      ["range.contradicts.threshold", []],
      ["summation.contradicts.conversion", [["conversion"]]],
    ]);
    expect(cases[1]?.withdrawn).toBe(true);
    for (const e of edges)
      for (const n of nodes.filter((n) => n.status === "Under review")) {
        if (!cases.some((c) => c.edge.id === e.id && c.claims.some((x) => x.id === n.id)))
          expect(() => propose(e.id, n.id)).toThrow();
      }
    expect(() => propose(edge, "rates")).toThrow();
    expect(() => propose("synthetic", claim)).toThrow();
    expect(nodes.filter((n) => n.status === "Negative result")).toHaveLength(8);
    expect(nodes.filter((n) => n.status === "Withdrawn").map((n) => n.id)).toEqual([
      "threshold",
      "rates",
    ]);
    expect(sha256Json(pilot)).toBe(before);
    expect(audit().checked).toBe(22);
  });
  it("grounds each independent question in both endpoints and the affected claim", () => {
    const all = new Set<string>();
    for (const c of contradictions())
      for (const { id } of c.claims) {
        const s = propose(c.edge.id, id);
        const context = questionContext(c.edge.id, id);
        expect(s.graph).toBe(pinned);
        expect(s).toEqual(propose(c.edge.id, id));
        expect(s.proposals.map((p) => p.seat)).toEqual(PERSPECTIVES);
        for (const p of s.proposals) {
          expect(p.question).toMatch(/\?$/);
          all.add(p.question!);
          for (const n of context.records)
            expect(n.excerpts.some((e) => p.cites.includes(e.key))).toBe(true);
        }
        const report = reviewFile({ slate: s, history: [] });
        for (const source of report.sources)
          expect(source).toEqual({ key: source.key, ...passage(source.key) });
      }
    expect(all.size).toBe(12);
    expect(propose(edge, "percent").proposals[1]?.question).toContain("4.7%");
  });
  it("rejects even rehashed stale, forged, ungrounded and oversized model imports", () => {
    const [first, ...rest] = model.proposals;
    for (const change of [
      { graph: "0".repeat(64) },
      { claimId: "percent" },
      { authorizes_execution: true },
      { scientificEvidence: true },
      { approval: "yes" },
      { history: [keep] },
      { schema: "other" },
      { model: null },
      { model: "https://example.org" },
      { edgeId: "range.contradicts.threshold", claimId: "threshold" },
      { proposals: rest },
      { proposals: [...rest, first] },
      ...[
        { seat: "Jasmine" },
        { seat: "human" },
        { question: "Run now" },
        { question: "x".repeat(400) + "?" },
        { question: "\u202e?" },
        { rationale: " " },
        { cites: ["spike"] },
        { cites: ["spike", "bound", "miss"] },
        { cites: ["spike", "spike", "bound"] },
        { action: "run" },
      ].map((x) => ({ proposals: [{ ...first, ...x }, ...rest] })),
    ])
      expect(() => readModelPacket(resign(change))).toThrow();
    for (const text of [
      "{}",
      "bad",
      "λ".repeat(modelBytes / 2 + 1),
      JSON.stringify({ ...model, digest: "x" }),
      JSON.stringify(slate),
    ])
      expect(() => readModelPacket(text)).toThrow();
  });
  it("never confuses a local model file with an authenticated contribution or a review", () => {
    const imported = readModelPacket(JSON.stringify(model));
    const file = reviewFile({ slate: imported, history: [] });
    expect(file.origin).toContain("unverified");
    expect(() => readModelPacket(JSON.stringify(file))).toThrow();
    const skipped = modelPacket(
      edge,
      claim,
      "fixture",
      model.proposals.map((a) => (a.seat === "James" ? { ...a, question: null } : a)),
    );
    expect(() => recordReview({ slate: skipped, history: [] }, keep)).toThrow();
    expect(() => draftQuestion({ slate: imported, history: [] }, "James")).toThrow();
  });
  it("requires an explicit, current review of this question before a draft and never creates an experiment", () => {
    expect(() => draftQuestion(initial, "James")).toThrow();
    expect(() => recordReview(initial, { ...keep, reason: " " })).toThrow();
    const kept = recordReview(initial, keep);
    expect(initial.history).toEqual([]);
    expect(() => draftQuestion(kept, "Elena")).toThrow();
    expect(() => draftQuestion({ ...kept, slate: model }, "James")).toThrow();
    expect(() =>
      draftQuestion({ ...kept, slate: propose(edge, "percent") }, "James"),
    ).toThrow();
    const seed = draftQuestion(kept, "James");
    expect(seed).toMatchObject({
      objective: slate.proposals[0]?.question,
      reading: claim,
      seat: "James",
      imported: false,
    });
    for (const decision of ["Defer", "Decline"] as const) {
      const changed = recordReview(kept, { ...keep, decision });
      expect(() => draftQuestion(changed, "James")).toThrow();
      expect(reviewFile(changed).history.map((r) => r.decision)).toEqual([
        "Keep for notebook",
        decision,
      ]);
    }
    for (const item of [model, slate, seed, reviewFile(kept)])
      expect(validateExperiment(item).ok).toBe(false);
    expect(reviewFile(kept)).toMatchObject({
      authorizes_execution: false,
      scientificEvidence: false,
    });
    const html = renderToStaticMarkup(createElement(Curiosity, { seed }));
    expect(html).toContain("Draft from Research Observatory");
    expect(html).toContain("Authorize offline notebook");
    expect(html).not.toContain("Draft from Exchange");
  });
  it("renders a local reader without model, persistence or execution clients", () => {
    const html = renderToStaticMarkup(
      createElement(Questions, {
        log: { books: [], seat: "James" },
        update: () => {
          throw new Error();
        },
        openNotebook: () => {
          throw new Error();
        },
      }),
    );
    for (const seat of PERSPECTIVES) expect(html).toContain(seat);
    expect(html).toContain("Withdrawn");
    expect(html).toContain(passage("spike").sha256);
    expect(html).not.toContain("Prepare notebook draft");
    for (const name of [
      "QuestionDesk.tsx",
      "observatoryQuestions.ts",
      "questionRules.ts",
    ])
      expect(readFileSync(new URL(name, import.meta.url), "utf8")).not.toMatch(
        /fetch\s*\(|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|\.\/runner|\.\/authorization|\.\/client|\.\/store|\.\/registry|server\/|new CuriositySession/,
      );
  });
});
