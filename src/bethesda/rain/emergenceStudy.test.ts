import { describe, expect, it } from "vitest";
import {
  IndependentRound,
  reviewIndependent,
  type IndependentBrief,
} from "../../rain/curiosity/independent";
import { PERSPECTIVES } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import { EmergenceStudy, registerEmergence } from "./emergenceStudy";

// Synthetic fixtures exercise the real Studio envelope validators. No study runs.
function item(id: number, answer = "A") {
  return {
    id: "case-" + id,
    question: "Synthetic case " + id + " · A or B?",
    source: sha256Json(["synthetic source", id]),
    answer,
  };
}

const period = { start: "2001-01-01", end: "2001-01-03", cases: [item(1), item(2, "B")] };
const key = {
  schema: "rain-emergence-key/v1",
  study: "fixture",
  salt: sha256Json("fixture only"),
  allowModel: false,
  periods: [
    period,
    {
      start: "2001-01-04",
      end: "2001-01-05",
      cases: [item(3), item(4), item(5, "B"), item(6, "B")],
    },
  ],
};
const json = JSON.stringify(key);
const plan = registerEmergence(json);
const coordinator = () => new EmergenceStudy(JSON.stringify(plan));

function reveal(id: number, labels = "ABBa", changes: Partial<IndependentBrief> = {}) {
  const brief = {
    id: "synthetic-" + id,
    question: item(id).question,
    reading: null,
    memory: null,
    allowModel: false,
    ...changes,
  };
  const session = new IndependentRound(brief, {
    operator: "human",
    confirmed: true,
    digest: reviewIndependent(brief).digest,
  });
  for (const [i, seat] of PERSPECTIVES.entries()) {
    session.submit(seat, {
      conclusion: labels[i] === "a" ? "abstain" : labels[i]!,
      falsifier: "Synthetic private falsifier",
      attribution: "human",
      model: null,
    });
  }
  return session.reveal();
}

function ready() {
  const study = coordinator();
  for (const [i, labels] of ["ABBa", "BABB", "BBAA", "ABAB", "BBAB"].entries()) {
    const round = reveal(i + 1, labels);
    study.readRound(JSON.stringify(round), round.digest);
    study.record(
      item(i + 1).id,
      round.digest,
      i === 3 ? "abstain" : i === 4 ? null : "A",
    );
  }
  study.record("case-6", null, null);
  study.lock();
  return study;
}

function consent(study: EmergenceStudy) {
  const digest = study.status().receipt!.digest;
  return {
    operator: "human" as const,
    digest,
    typedPrefix: digest.slice(0, 8),
    reviewed: true,
  };
}

describe("Project Emergence · synthetic blinded records", () => {
  it("keeps the key and sources private, binds the plan and refuses substituted protocol", () => {
    const text = JSON.stringify(plan);
    for (const hidden of [key.salt, item(1).source, '"answer"', '"salt"'])
      expect(text).not.toContain(hidden);
    expect(plan.keyCommitment).toBe(sha256Json(key));
    expect(registerEmergence(json)).toEqual(plan);
    expect(() => new EmergenceStudy(json)).toThrow();
    for (const changes of [
      { protocol: "Select best seat" },
      { periods: [plan.periods[0]] },
      { allowModel: true },
      { authorizes_execution: true },
      { salt: key.salt },
    ])
      expect(() => new EmergenceStudy(JSON.stringify({ ...plan, ...changes }))).toThrow();
  });

  it("rejects duplicate fields, reused cases, ambiguous keys, limits and overlapping periods", () => {
    for (const cases of [
      [],
      [item(1), { ...item(1), question: "Other" }],
      [item(1), { ...item(2), question: item(1).question.toUpperCase() }],
      [item(1, "abstain")],
      [{ ...item(1), source: "missing" }],
      [{ ...item(1), extra: true }],
      [{ ...item(1), question: "line\nbreak" }],
      Array.from({ length: 25 }, (_, i) => item(i)),
    ]) {
      expect(() =>
        registerEmergence(JSON.stringify({ ...key, periods: [{ ...period, cases }] })),
      ).toThrow();
    }
    for (const changes of [
      { periods: [] },
      { salt: "short" },
      { allowModel: "yes" },
      { periods: [{ ...period, start: "2001-02-29", end: "2001-03-01" }] },
      { periods: [{ ...period, end: "2001-01-04" }, key.periods[1]] },
      { periods: [...key.periods].reverse() },
    ])
      expect(() => registerEmergence(JSON.stringify({ ...key, ...changes }))).toThrow();
    expect(() => registerEmergence('{"study":"shadow",' + json.slice(1))).toThrow();
    expect(() => registerEmergence(json + " ".repeat(65536))).toThrow();
  });

  it("pins a full reveal to the current case and prevents a team override or a second attempt", () => {
    const study = coordinator(),
      first = reveal(1);
    const altered = structuredClone(first);
    altered.replies[0]!.conclusion = "B";
    for (const bad of [
      altered,
      reveal(2),
      reveal(1, "XXXX"),
      reveal(1, "ABBa", { allowModel: true }),
      reveal(1, "ABBa", { memory: { digest: sha256Json("memo"), text: "leak" } }),
    ])
      expect(() => study.readRound(JSON.stringify(bad), bad.digest)).toThrow();
    expect(() => study.readRound(JSON.stringify(first), first.round)).toThrow();
    expect(() => study.record("case-1", null, "A")).toThrow();
    expect(() => study.record("case-2", null, null)).toThrow();
    study.readRound(JSON.stringify(first), first.digest);
    expect(() => study.readRound(JSON.stringify(first), first.digest)).toThrow();
    expect(() => study.record("case-1", first.round, "A")).toThrow();
    expect(() => study.record("case-1", null, null)).toThrow();
    study.record("case-1", first.digest, "B");
    const reused = reveal(2, "ABBA", { id: first.brief.id });
    expect(() => study.readRound(JSON.stringify(reused), reused.digest)).toThrow();
    expect(() => study.record("case-1", first.digest, "A")).toThrow();
    expect(() => study.lock()).toThrow();
    expect(() => study.receiveKey(json)).toThrow();
  });

  it("checks every locked field against the independently retained key and consumes a fresh approval once", () => {
    const study = ready(),
      grant = consent(study);
    expect(() => study.score(grant)).toThrow();
    expect(() => study.record("case-7", null, null)).toThrow();
    const changed = structuredClone(key);
    changed.periods[0]!.cases[0]!.answer = "B";
    for (const bad of [changed, { ...key, salt: sha256Json("replacement") }])
      expect(() => study.receiveKey(JSON.stringify(bad))).toThrow();
    study.receiveKey(json);
    expect(() => study.receiveKey(json)).toThrow();
    expect(JSON.stringify(study.status())).not.toContain(item(1).source);
    for (const changes of [
      { typedPrefix: "" },
      { digest: plan.digest },
      { reviewed: false },
      { extra: true },
    ])
      expect(() => study.score({ ...grant, ...changes })).toThrow();
    const state = study.status();
    state.decisions[0]!.team = "B";
    study.plan.periods.length = 0;
    const report = study.score(grant);
    expect(report.rows[0]!.team).toBe("A");
    expect(report.rows[0]!.reading?.round).toBe(reveal(1).digest);
    expect(report.rows[0]!.source).toBe(item(1).source);
    expect(JSON.stringify(report)).not.toContain("private falsifier");
    expect(report.scientificEvidence || report.authorizes_execution).toBe(false);
    expect(() => study.score(grant)).toThrow();
  });

  it("retains losses and missing records in the fixed denominator and reports both paired directions", () => {
    const study = ready();
    study.receiveKey(json);
    const { overall, periods } = study.score(consent(study));
    expect(overall).toMatchObject({
      registered: 6,
      differencePoints: -12.5,
      first: { correct: 11, wrong: 8, abstained: 1, missing: 4 },
      team: { correct: 2, wrong: 1, abstained: 1, missing: 2 },
      pairs: {
        improved: 4,
        regressed: 3,
        stableCorrect: 3,
        stableWrong: 1,
        unavailable: 13,
      },
      compared: 11,
    });
    expect(overall.pairedDifferencePoints).toBeCloseTo(100 / 11);
    expect(overall.missingRangePoints.low).toBeCloseTo(-700 / 24);
    expect(overall.missingRangePoints.high).toBeCloseTo(500 / 24);
    expect(overall.seats.map((s) => s.seat)).toEqual(PERSPECTIVES);
    expect(periods.map((p) => p.changePoints)).toEqual([null, -18.75]);
  });

  it("does not invent paired scores or trends from absent rounds", () => {
    const study = coordinator();
    for (let i = 1; i <= 6; i++) study.record(item(i).id, null, null);
    study.lock();
    study.receiveKey(json);
    const report = study.score(consent(study));
    expect(report.overall.pairedDifferencePoints).toBeNull();
    expect(report.overall.missingRangePoints).toEqual({ low: -100, high: 100 });
    expect(report.periods[1]!.changePoints).toBeNull();
  });
});
