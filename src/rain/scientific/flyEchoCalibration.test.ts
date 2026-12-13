import { describe, expect, it } from "vitest";
import { scoreChanges } from "./flyEcho.js";
import {
  summarizeEchoConfidence,
  validateConfidenceObservation,
  type ConfidenceObservation,
} from "./flyEchoCalibration.js";

const observation = (probability: number, correct: boolean): ConfidenceObservation => ({
  condition: "push",
  answered: "external",
  probability,
  correct,
  latencyS: 1,
});

describe("versioned ECHO confidence arithmetic", () => {
  it("has the known-answer endpoints for perfect and confidently wrong predictions", () => {
    const perfect = summarizeEchoConfidence([
      observation(0, false),
      observation(1, true),
    ]);
    expect(perfect.brier_score).toBe(0);
    expect(perfect.expected_calibration_error).toBe(0);
    expect(perfect.signed_confidence_gap).toBe(0);
    const wrong = summarizeEchoConfidence([observation(0, true), observation(1, false)]);
    expect(wrong.brier_score).toBe(1);
    expect(wrong.expected_calibration_error).toBe(1);
  });

  it("scores intermediate probabilities against binary correctness", () => {
    const result = summarizeEchoConfidence([
      observation(0.25, true),
      observation(0.75, false),
    ]);
    expect(result.brier_score).toBe(0.5625);
    expect(result.mean_confidence).toBe(0.5);
    expect(result.eligible_accuracy).toBe(0.5);
    expect(result.signed_confidence_gap).toBe(0);
    expect(result.expected_calibration_error).toBe(0.75);
    expect(result.bins.map((bin) => bin.signed_gap)).toEqual([-0.75, 0.75, null, null]);
  });

  it("preserves a signed distinction between overconfidence and underconfidence", () => {
    expect(summarizeEchoConfidence([observation(0.9, false)]).signed_confidence_gap).toBe(
      0.9,
    );
    expect(
      summarizeEchoConfidence([observation(0.9, true)]).signed_confidence_gap,
    ).toBeCloseTo(-0.1, 14);
  });

  it("assigns exact bin boundaries once and includes a probability of one", () => {
    const result = summarizeEchoConfidence(
      [0, 0.7, 0.9, 0.97, 1].map((p) => observation(p, false)),
    );
    expect(result.bins.map((bin) => bin.n)).toEqual([1, 1, 1, 2]);
    expect(result.bins.map((bin) => bin.upper_inclusive)).toEqual([
      false,
      false,
      false,
      true,
    ]);
    expect(result.bins.reduce((sum, bin) => sum + bin.n, 0)).toBe(5);
  });

  it("does not round bin statistics before calculating ECE", () => {
    const result = summarizeEchoConfidence([
      observation(0.91234567, false),
      observation(0.92345678, true),
      observation(0.93456789, false),
    ]);
    expect(result.bins[2]!.mean_confidence).toBeCloseTo(0.92345678, 14);
    expect(result.expected_calibration_error).toBeCloseTo(0.92345678 - 1 / 3, 14);
    expect(result.expected_calibration_error).not.toBe(0.5902);
  });

  it("exposes missing confidence and exclusions without changing inherited correctness", () => {
    const result = summarizeEchoConfidence([
      observation(1, true),
      { ...observation(0, false), answered: "none", probability: null, latencyS: null },
      {
        condition: "obstacle",
        answered: "missed",
        probability: null,
        correct: true,
        latencyS: null,
      },
      { ...observation(0, false), condition: "misleading_sense" },
    ]);
    expect(result.counts).toEqual({
      total: 4,
      excluded_misleading_sense: 1,
      considered: 3,
      eligible: 1,
      missing_confidence: 2,
      missed: 1,
      unconcluded: 1,
      concluded_no_change: 0,
    });
    expect(result.all_considered_accuracy).toBe(2 / 3);
    expect(result.eligible_accuracy).toBe(1);
    expect(result.mean_confidence).toBe(1);
    expect(result.brier_score).toBe(0);
  });

  it("uses null for an empty eligible population rather than claiming zero error", () => {
    for (const events of [
      [],
      [{ ...observation(0, false), condition: "misleading_sense" }],
      [
        {
          ...observation(0, false),
          answered: "missed" as const,
          probability: null,
          latencyS: null,
        },
      ],
    ]) {
      const result = summarizeEchoConfidence(events);
      expect(result.brier_score).toBeNull();
      expect(result.expected_calibration_error).toBeNull();
      expect(result.signed_confidence_gap).toBeNull();
      expect(result.eligible_accuracy).toBeNull();
      expect(result.bins.every((bin) => bin.n === 0 && bin.signed_gap === null)).toBe(
        true,
      );
    }
  });

  it.each([NaN, Infinity, -Infinity, -0.01, 1.01, undefined, "0.9"])(
    "rejects invalid confidence %s, even in an excluded condition",
    (probability) => {
      expect(() =>
        validateConfidenceObservation({
          ...observation(1, true),
          probability,
          condition: "misleading_sense",
        }),
      ).toThrow(/probability/);
    },
  );

  it("rejects invented confidence for a missing conclusion and nonboolean correctness", () => {
    for (const answered of ["none", "missed"])
      expect(() =>
        validateConfidenceObservation({
          ...observation(1, true),
          answered,
          latencyS: null,
        }),
      ).toThrow(/conclusion/);
    expect(() =>
      validateConfidenceObservation({ ...observation(1, true), correct: 1 }),
    ).toThrow(/boolean/);
  });

  it("accepts an actual completed no-change conclusion from the unchanged scorer", () => {
    const observations = scoreChanges(
      [{ condition: "push", cause: "external", from: 1, until: null, values: {} }],
      [
        { kind: "noticed", t: 1 },
        { kind: "concluded", t: 2, explanation: "none", probability: 0.8 },
      ],
    );
    const result = summarizeEchoConfidence(observations);
    expect(result.counts).toMatchObject({
      eligible: 1,
      missed: 0,
      unconcluded: 0,
      concluded_no_change: 1,
    });
    expect(result.brier_score).toBeCloseTo(0.64, 14);
    expect(result.eligible_accuracy).toBe(0);
  });

  it("rejects protocol-impossible answers and inconsistent conclusion timing", () => {
    expect(() =>
      validateConfidenceObservation({ ...observation(1, true), answered: "environment" }),
    ).toThrow(/invalid answer/);
    expect(() =>
      validateConfidenceObservation({ ...observation(1, true), latencyS: null }),
    ).toThrow(/missing conclusion/);
    expect(() =>
      validateConfidenceObservation({
        ...observation(1, true),
        answered: "missed",
        probability: null,
      }),
    ).toThrow(/missed change/);
  });

  it("leaves the input observations unchanged", () => {
    const events = Object.freeze([Object.freeze(observation(0.9, true))]);
    expect(() => summarizeEchoConfidence(events)).not.toThrow();
    expect(events).toEqual([observation(0.9, true)]);
  });
});
