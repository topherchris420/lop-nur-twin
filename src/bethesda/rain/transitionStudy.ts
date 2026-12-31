/** Paired scoring of externally produced forecasts. No DRR implementation or data acquisition. */
import { parseIndependentJson } from "../../rain/curiosity/independent";
import { fields, integer, prose, requireValue } from "../../rain/curiosity/protocol";
import { canonicalJson, sha256Json } from "../../rain/sha256";
import { SHA256 } from "./contracts";

const rule = {
  event: "First future sample at or above eventLevel within the horizon.",
  drr: "Alert when the supplied DRR probability is at least alertLevel.",
  baseline:
    "Extend the change from first to last history sample at a constant rate. Alert if it reaches eventLevel by the horizon.",
  paired:
    "One alert decision per method and system. Correct alone wins. Equal decisions tie, including two errors.",
} as const;
const blankSource = () => ({ label: "", sha256: "" });
export function transitionTemplate() {
  return {
    schema: "rain-transition-design/v1",
    study: "",
    signal: "",
    cadence: "",
    drrMethod: blankSource(),
    historySource: blankSource(),
    trainingIds: [] as string[],
    heldOut: false,
    horizon: null,
    eventLevel: null,
    alertLevel: null,
    systems: Array.from({ length: 2 }, () => ({
      id: "",
      cutoff: null,
      history: [] as number[],
    })),
  };
}

function parse(text: string) {
  const input = parseIndependentJson(text);
  // Reject exponent notation and excess precision before JS rounding can hide them.
  const tokens =
    text.replace(/"(?:[^"\\]|\\.)*"/g, "").match(/-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g) ??
    [];
  requireValue(
    tokens.every((token) => /^\d{1,10}(?:\.\d{1,6})?$/.test(token)),
    "Use ordinary nonnegative decimals with at most six fractional digits.",
  );
  return input;
}

function id(value: unknown) {
  requireValue(
    typeof value === "string" && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,47}$/.test(value),
    "Use short system and role IDs.",
  );
  return value;
}
function label(value: unknown) {
  prose(value, 120);
  requireValue(value === value.trim() && !/[\p{C}\p{Zl}\p{Zp}]/u.test(value));
  return value;
}
function source(input: unknown) {
  fields(input, ["label", "sha256"]);
  requireValue(
    typeof input.sha256 === "string" && SHA256.test(input.sha256),
    "Supply each artifact's SHA-256.",
  );
  return { label: label(input.label), sha256: input.sha256 };
}
function unit(value: unknown) {
  requireValue(
    typeof value === "number" && value >= 0 && value <= 1,
    "Use a value from 0 to 1.",
  );
  return value;
}
function seal<T extends object>(body: T) {
  return { ...body, digest: sha256Json(body) };
}

function plan(input: unknown) {
  fields(input, Object.keys(transitionTemplate()));
  const {
    schema,
    study,
    signal,
    cadence,
    drrMethod,
    historySource,
    trainingIds,
    heldOut,
    horizon,
    systems,
  } = input;
  requireValue(
    schema === "rain-transition-design/v1" && heldOut === true,
    "Declare that the test systems are unfamiliar.",
  );
  integer(horizon, 24, 1);
  const eventLevel = unit(input.eventLevel),
    alertLevel = unit(input.alertLevel);
  requireValue(eventLevel > 0 && alertLevel > 0);
  requireValue(Array.isArray(systems) && systems.length >= 2 && systems.length <= 24);
  requireValue(Array.isArray(trainingIds) && trainingIds.length <= 64);
  const training = trainingIds.map(id);
  const cases = systems.map((v: unknown) => {
    fields(v, ["id", "cutoff", "history"]);
    const { cutoff, history } = v;
    requireValue(Array.isArray(history) && history.length >= 2 && history.length <= 24);
    integer(cutoff, 1_000_000_000, history.length);
    const samples = history.map(unit);
    requireValue(
      samples.every((n) => n < eventLevel),
      "Use only histories below the transition level.",
    );
    return { id: id(v.id), cutoff, history: samples };
  });
  const ids = [...training, ...cases.map((row) => row.id)].map((s) => s.toLowerCase());
  requireValue(
    new Set(ids).size === ids.length,
    "Remove duplicate or previously seen system IDs.",
  );
  requireValue(
    cases.every((c) => c.history.length === cases[0]!.history.length),
    "Use equal history lengths.",
  );
  const design = {
    schema,
    study: id(study),
    signal: label(signal),
    cadence: label(cadence),
    drrMethod: source(drrMethod),
    historySource: source(historySource),
    trainingIds: training,
    heldOut,
    horizon,
    eventLevel,
    alertLevel,
    systems: cases,
  };
  return seal({
    schema: "rain-transition-plan/v1",
    design,
    rule: { ...rule },
    authorizes_execution: false,
  } as const);
}
export type TransitionPlan = ReturnType<typeof plan>;

function commit(plan: TransitionPlan, input: unknown) {
  fields(input, [
    "schema",
    "planDigest",
    "operator",
    "source",
    "onlyFrozenHistory",
    "outcomesUnseen",
    "forecasts",
  ]);
  const { schema, planDigest, onlyFrozenHistory, outcomesUnseen, forecasts } = input;
  requireValue(
    schema === "rain-transition-forecasts/v1" &&
      planDigest === plan.digest &&
      onlyFrozenHistory === true &&
      outcomesUnseen === true,
    "Check the plan and declare the forecast conditions.",
  );
  requireValue(
    Array.isArray(forecasts) && forecasts.length === plan.design.systems.length,
  );
  const rows = forecasts.map((v: unknown, i) => {
    fields(v, ["id", "probability"]);
    const { id } = plan.design.systems[i]!;
    requireValue(v.id === id, "Keep the exact system IDs in plan order.");
    return { id, probability: unit(v.probability) };
  });
  const submission = {
    schema,
    planDigest,
    operator: id(input.operator),
    source: source(input.source),
    onlyFrozenHistory,
    outcomesUnseen,
    forecasts: rows,
  };
  return seal({
    schema: "rain-transition-commit/v1",
    plan,
    submission,
    authorizes_execution: false,
  } as const);
}
export type TransitionCommit = ReturnType<typeof commit>;

function review(frozen: TransitionCommit, input: unknown, nonce: string) {
  requireValue(
    typeof nonce === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(nonce),
  );
  fields(input, [
    "schema",
    "study",
    "commitDigest",
    "signal",
    "cadence",
    "horizon",
    "operator",
    "source",
    "forecastsUnseen",
    "observations",
  ]);
  const { study, signal, cadence, horizon, systems } = frozen.plan.design;
  const { schema, commitDigest, observations, forecastsUnseen } = input;
  const operator = id(input.operator);
  requireValue(
    schema === "rain-transition-outcomes/v1" &&
      commitDigest === frozen.digest &&
      input.study === study &&
      input.signal === signal &&
      input.cadence === cadence &&
      input.horizon === horizon,
    "Use the matching outcome template.",
  );
  requireValue(
    forecastsUnseen === true &&
      operator.toLowerCase() !== frozen.submission.operator.toLowerCase(),
    "A separate custodian must supply outcomes without seeing forecasts.",
  );
  requireValue(Array.isArray(observations) && observations.length === systems.length);
  const rows = observations.map((v: unknown, i) => {
    fields(v, ["id", "cutoff", "future"]);
    const { id, cutoff } = systems[i]!;
    requireValue(
      v.id === id &&
        v.cutoff === cutoff &&
        Array.isArray(v.future) &&
        v.future.length === horizon,
      "Match every system, cutoff and horizon in order.",
    );
    return { id, cutoff, future: v.future.map(unit) };
  });
  const outcomes = {
    schema,
    study,
    commitDigest,
    signal,
    cadence,
    horizon,
    operator,
    source: source(input.source),
    forecastsUnseen,
    observations: rows,
  };
  return seal({
    schema: "rain-transition-review/v1",
    nonce,
    frozen,
    outcomes,
    authorizes_execution: false,
  } as const);
}
export type TransitionRequest = ReturnType<typeof review>;

function disposition(alert: boolean, event: boolean) {
  return event ? (alert ? "hit" : "miss") : alert ? "false alarm" : "correct rejection";
}
const micros = (n: number) => Math.round(n * 1_000_000);

function compare(request: TransitionRequest) {
  const { frozen, outcomes } = request;
  const { systems, eventLevel, alertLevel, horizon } = frozen.plan.design;
  const pairs = systems.map(({ id, history, cutoff }, i) => {
    const probability = frozen.submission.forecasts[i]!.probability;
    const eventIndex = outcomes.observations[i]!.future.findIndex((n) => n >= eventLevel);
    const event = eventIndex >= 0;
    const drrAlert = probability >= alertLevel;
    // Cross multiply in integer millionths to preserve an exact threshold tie.
    const last = micros(history[history.length - 1]!);
    const trendAlert =
      (last - micros(history[0]!)) * horizon >=
      (micros(eventLevel) - last) * (history.length - 1);
    return {
      id,
      cutoff,
      probability,
      drrAlert,
      trendAlert,
      firstCrossingStep: event ? eventIndex + 1 : null,
      drr: disposition(drrAlert, event),
      trend: disposition(trendAlert, event),
      winner: drrAlert === trendAlert ? "tie" : drrAlert === event ? "DRR" : "trend",
    };
  });
  const events = pairs.filter((p) => p.firstCrossingStep !== null).length;
  const counts = (method: "drr" | "trend") => {
    const count = (result: string) => pairs.filter((p) => p[method] === result).length;
    return {
      hits: count("hit"),
      misses: count("miss"),
      falseAlarms: count("false alarm"),
      correctRejections: count("correct rejection"),
    };
  };
  const wins = (method: string) => pairs.filter((p) => p.winner === method).length;
  return {
    events,
    nonEvents: pairs.length - events,
    drr: counts("drr"),
    trend: counts("trend"),
    drrWins: wins("DRR"),
    trendWins: wins("trend"),
    ties: wins("tie"),
    pairs,
  };
}

export const transitionLimits =
  "Descriptive paired counts only. External method identity, source hashes, timing, training exclusions and independent custody are operator declarations. This sample cannot establish general superiority or causality.";
export type TransitionConsent = {
  operator: "human";
  reviewed: boolean;
  digest: string;
  typedPrefix: string;
};

/** Private state enforces the local sequence. Only the pre-outcome commitment
 * can be restored. Digest checks cannot prove when external records were made. */
export class TransitionStudy {
  readonly #plan: TransitionPlan;
  #frozen?: TransitionCommit;
  #request?: TransitionRequest;
  #scored = false;

  constructor(designText: string) {
    this.#plan = plan(parse(designText));
  }

  get plan() {
    return structuredClone(this.#plan);
  }
  get commitment() {
    return structuredClone(this.#frozen);
  }

  forecastTemplate() {
    return {
      schema: "rain-transition-forecasts/v1",
      planDigest: this.#plan.digest,
      operator: "",
      source: blankSource(),
      onlyFrozenHistory: false,
      outcomesUnseen: false,
      forecasts: this.#plan.design.systems.map(({ id }) => ({ id, probability: null })),
    };
  }

  commitForecasts(text: string) {
    requireValue(!this.#frozen, "Forecasts already committed.");
    this.#frozen = commit(this.#plan, parse(text));
    return structuredClone(this.#frozen);
  }

  static restore(text: string, expectedDigest: string) {
    const value = parse(text);
    fields(value, ["schema", "plan", "submission", "authorizes_execution", "digest"]);
    fields(value.plan, ["schema", "design", "rule", "authorizes_execution", "digest"]);
    const study = new TransitionStudy(JSON.stringify(value.plan.design));
    const original = study.commitForecasts(JSON.stringify(value.submission));
    requireValue(
      original.digest === expectedDigest &&
        canonicalJson(value) === canonicalJson(original),
      "Check the commitment and its separately recorded digest.",
    );
    return study;
  }

  outcomeTemplate() {
    requireValue(this.#frozen, "Commit forecasts first.");
    const { study, signal, cadence, horizon, systems } = this.#plan.design;
    return {
      schema: "rain-transition-outcomes/v1",
      study,
      commitDigest: this.#frozen.digest,
      signal,
      cadence,
      horizon,
      operator: "",
      source: blankSource(),
      forecastsUnseen: false,
      observations: systems.map(({ id, cutoff }) => ({
        id,
        cutoff,
        future: Array.from({ length: horizon }, () => null),
      })),
    };
  }

  stageOutcomes(text: string, nonce: string) {
    requireValue(
      this.#frozen && !this.#request,
      "Commit forecasts first and import outcomes once.",
    );
    this.#request = review(this.#frozen, parse(text), nonce);
    return structuredClone(this.#request);
  }

  score(consent: TransitionConsent) {
    const request = this.#request;
    requireValue(request && !this.#scored, "A fresh scoring request is required.");
    fields(consent, ["operator", "reviewed", "digest", "typedPrefix"]);
    requireValue(
      consent.operator === "human" &&
        consent.reviewed === true &&
        consent.digest === request.digest &&
        consent.typedPrefix === request.digest.slice(0, 8),
      "Review and approve the exact comparison.",
    );
    this.#scored = true;
    return structuredClone(
      seal({
        schema: "rain-transition-report/v1",
        request,
        approval: { ...consent, identity_verified: false },
        comparison: compare(request),
        limitations: transitionLimits,
        scientificEvidence: false,
        authorizes_execution: false,
      } as const),
    );
  }
}
export type TransitionReport = ReturnType<TransitionStudy["score"]>;
