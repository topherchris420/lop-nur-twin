import { describe, it, expect } from "vitest";
import { sha256Json } from "../../rain/sha256";
import {
  TransitionStudy,
  transitionTemplate,
  type TransitionConsent,
} from "./transitionStudy";

// Hand-built arithmetic fixtures only. No model or experiment runs here.
const encode = (obj: unknown) => JSON.stringify(obj, null, 2);
const nonce = "065dda75-591b-4f96-ad9b-29b66a685ccd";
const source = (label: string) => ({ label, sha256: sha256Json(label) });
function design() {
  return {
    ...transitionTemplate(),
    study: "fixture-one",
    signal: "Synthetic index",
    cadence: "One step",
    historySource: source("Fixture input"),
    drrMethod: source("Fixture metadata"),
    trainingIds: ["old"],
    heldOut: true,
    horizon: 2,
    eventLevel: 0.6,
    alertLevel: 0.5,
    systems: [
      [0.2, 0.25],
      [0.2, 0.4],
      [0.3, 0.4],
      [0.4, 0.1],
    ].map((history, i) => ({ id: "test-" + i, cutoff: 100 + i, history })),
  };
}
function begin() {
  const study = new TransitionStudy(encode(design()));
  const template = study.forecastTemplate();
  const forecasts = {
    ...template,
    operator: "Forecaster",
    source: source("Synthetic predictions"),
    onlyFrozenHistory: true,
    outcomesUnseen: true,
    forecasts: template.forecasts.map(({ id }, i) => ({
      id,
      probability: [0.5, 0.2, 0.999999, 0][i]!,
    })),
  };
  return { study, forecasts };
}
function committed() {
  const { study, forecasts } = begin();
  const record = study.commitForecasts(encode(forecasts));
  const template = study.outcomeTemplate();
  const outcomes = {
    ...template,
    operator: "Custodian",
    source: source("Synthetic followup"),
    forecastsUnseen: true,
    observations: template.observations.map((v, i) => ({
      ...v,
      future: [
        [0.42, 0.6],
        [0.7, 0.3],
        [0.5, 0.599999],
        [0.1, 0.5],
      ][i]!,
    })),
  };
  return { study, record, outcomes, forecasts };
}
function confirm(digest: string): TransitionConsent {
  return { operator: "human", reviewed: true, digest, typedPrefix: digest.slice(0, 8) };
}

describe("Project Resonance · external paired comparison", () => {
  it("binds methods, disjoint IDs, pre-cutoff samples, horizon and thresholds", () => {
    const d = design(),
      plan = new TransitionStudy(encode(d)).plan;
    const { digest, ...body } = plan;
    expect(digest).toBe(sha256Json(body));
    expect(plan.authorizes_execution).toBe(false);
    for (const patch of [
      { horizon: 3 },
      { eventLevel: 0.7 },
      { alertLevel: 0.25 },
      { trainingIds: [] },
      { drrMethod: source("other revision") },
      { historySource: source("another") },
      { systems: d.systems.slice(1) },
    ])
      expect(new TransitionStudy(encode({ ...d, ...patch })).plan.digest).not.toBe(
        digest,
      );
    for (const changes of [
      { heldOut: false },
      { trainingIds: ["TEST-0"] },
      { trainingIds: ["a", "A"] },
      { systems: d.systems.slice(0, 1) },
      { systems: [...d.systems, d.systems[0]] },
      { systems: Array(25).fill(d.systems[0]) },
      { horizon: 0 },
      { horizon: 25 },
      { horizon: 1.5 },
      { alertLevel: 0 },
      { eventLevel: 1.01 },
      { drrMethod: { label: "", sha256: "abc" } },
      { historySource: { ...d.historySource, run: true } },
      { run: true },
    ])
      expect(() => new TransitionStudy(encode({ ...d, ...changes }))).toThrow();
    for (const change of [
      { cutoff: 1 },
      { history: [0, 0.6] },
      { history: [0, 0.3, 0.1] },
      { id: "test-1" },
      { id: "a\n" },
      { future: [0, 1] },
    ])
      expect(
        () =>
          new TransitionStudy(
            encode({
              ...d,
              systems: [{ ...d.systems[0], ...change }, ...d.systems.slice(1)],
            }),
          ),
      ).toThrow();
    // The escaped key and literal "study" decode to the same field.
    // Ordinary JSON parsing masks the first value. The importer must reject it.
    const duplicate = '{"st\\u0075dy":"shadow",' + encode(d).slice(1);
    expect(JSON.parse(duplicate)).toEqual(d);
    for (const bad of [
      encode(transitionTemplate()),
      duplicate,
      encode(d).replace("0.5", "0.50000000000000001"),
      encode(d).replace("0.5", "5e-1"),
      " ".repeat(65537),
    ])
      expect(() => new TransitionStudy(bad)).toThrow();
  });

  it("requires one complete commitment before releasing the independent template", () => {
    const { study, forecasts } = begin();
    expect(() => study.outcomeTemplate()).toThrow();
    expect(() => study.stageOutcomes("{}", nonce)).toThrow();
    expect(() => study.score(confirm(study.plan.digest))).toThrow();
    expect(() => study.commitForecasts(encode(study.forecastTemplate()))).toThrow();
    const rows = forecasts.forecasts;
    for (const patch of [
      { planDigest: "a".repeat(64) },
      { outcomesUnseen: false },
      { onlyFrozenHistory: false },
      { operator: "" },
      { source: null },
      { forecasts: rows.slice(1) },
      { forecasts: [...rows].reverse() },
      { forecasts: [rows[0], ...rows.slice(0, -1)] },
      ...[null, "0.12", -1, 1.000001].map((probability) => ({
        forecasts: [{ ...rows[0], probability }, ...rows.slice(1)],
      })),
      { future: [] },
      { approval: true },
    ])
      expect(() => study.commitForecasts(encode({ ...forecasts, ...patch }))).toThrow();
    const c = study.commitForecasts(encode(forecasts));
    expect(() => study.commitForecasts(encode(forecasts))).toThrow();
    const template = study.outcomeTemplate();
    expect(template.commitDigest).toBe(c.digest);
    expect(template.observations[0]).toEqual({
      id: "test-0",
      cutoff: 100,
      future: [null, null],
    });
    expect(encode(template)).not.toMatch(
      /probability|history|drrMethod|Forecaster|trainingIds|eventLevel|alertLevel|Synthetic predictions/,
    );
    expect(() => study.stageOutcomes(encode(template), nonce)).toThrow();
  });

  it("only restores an exact commitment pinned separately, without importing prior approval", () => {
    const { record, outcomes } = committed();
    const copy = TransitionStudy.restore(encode(record), record.digest);
    expect(copy.commitment).toEqual(record);
    expect(() => copy.score(confirm(record.digest))).toThrow();
    expect(() => TransitionStudy.restore(encode(record), "")).toThrow();
    for (const changed of [
      { ...record, authorizes_execution: true },
      { ...record, approval: true },
      { ...record, plan: { ...record.plan, rule: {} } },
      { ...record, submission: { ...record.submission, operator: "Replaced" } },
      outcomes,
    ])
      expect(() => TransitionStudy.restore(encode(changed), record.digest)).toThrow();
  });

  it("rejects mismatched panel, provenance, custody, future length and scoring permissions", () => {
    const { study, outcomes } = committed();
    const rows = outcomes.observations;
    for (const patch of [
      { study: "different" },
      { operator: "FORECASTER" },
      { source: null },
      { forecastsUnseen: false },
      { commitDigest: "bad" },
      { horizon: 1 },
      { cadence: "other" },
      { signal: "changed" },
      { approved: true },
      { observations: rows.slice(1) },
      { observations: [...rows].reverse() },
      ...[
        { cutoff: 99 },
        { id: "test-1" },
        { future: [0.42] },
        { future: [0.42, 0.6, 0.3] },
        { future: [0.42, 1.2] },
        { future: [0.42, null] },
      ].map((change) => ({
        observations: [{ ...rows[0], ...change }, ...rows.slice(1)],
      })),
    ])
      expect(() =>
        study.stageOutcomes(encode({ ...outcomes, ...patch }), nonce),
      ).toThrow();
    expect(() => study.stageOutcomes(encode(outcomes), "")).toThrow();
    expect(() => study.score(confirm(study.plan.digest))).toThrow();
  });

  it("requires a fresh, exact, single-use human decision and never scores on import", () => {
    const { study, record, outcomes } = committed();
    const review = study.stageOutcomes(encode(outcomes), nonce);
    expect(review).not.toHaveProperty("comparison");
    expect(() => study.stageOutcomes(encode(outcomes), nonce)).toThrow();
    const consent = confirm(review.digest);
    for (const patch of [
      { reviewed: false },
      { operator: "model" },
      { typedPrefix: "" },
      { digest: record.digest },
      { run: true },
    ])
      expect(() => study.score({ ...consent, ...patch } as never)).toThrow();
    const other = TransitionStudy.restore(encode(record), record.digest);
    const second = other.stageOutcomes(encode(outcomes), nonce.replace("065", "365"));
    expect(second.digest).not.toBe(review.digest);
    expect(() => other.score(consent)).toThrow();
    const altered = TransitionStudy.restore(encode(record), record.digest);
    const edited = altered.stageOutcomes(
      encode({ ...outcomes, source: source("changed") }),
      nonce,
    );
    expect(edited.digest).not.toBe(review.digest);
    expect(() => altered.score(consent)).toThrow();
    study.score(consent);
    expect(() => study.score(consent)).toThrow();
  });

  it("retains threshold equality, early crossings, false alarms, misses and both kinds of tie", () => {
    const { study, record, outcomes } = committed();
    const pending = study.stageOutcomes(encode(outcomes), nonce);
    pending.outcomes.observations[0]!.future[1] = 0;
    record.submission.forecasts[0]!.probability = 0;
    study.plan.design.horizon = 20;
    const { digest, ...report } = study.score(confirm(pending.digest));
    expect(digest).toBe(sha256Json(report));
    expect(report.request.outcomes).toEqual(outcomes);
    expect(report).toMatchObject({
      scientificEvidence: false,
      authorizes_execution: false,
      approval: { identity_verified: false },
    });
    expect(report.comparison).toMatchObject({
      events: 2,
      nonEvents: 2,
      drrWins: 1,
      trendWins: 1,
      ties: 2,
      drr: { hits: 1, misses: 1, falseAlarms: 1, correctRejections: 1 },
      trend: { hits: 1, misses: 1, falseAlarms: 1, correctRejections: 1 },
      pairs: [
        { firstCrossingStep: 2, drr: "hit", trend: "miss", winner: "DRR" },
        { firstCrossingStep: 1, drr: "miss", trend: "hit", winner: "trend" },
        {
          firstCrossingStep: null,
          drr: "false alarm",
          trend: "false alarm",
          winner: "tie",
        },
        {
          firstCrossingStep: null,
          drr: "correct rejection",
          trend: "correct rejection",
          winner: "tie",
        },
      ],
    });
  });
});
