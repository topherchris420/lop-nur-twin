import { describe, expect, it } from "vitest";
import {
  benchmark,
  fitDecoder,
  predict,
  READ_STEPS,
  readWindow,
  replay,
  TEST_SEEDS,
} from "./model";

describe("Read & Respond synthetic lesson", () => {
  it("reveals only stationary, pre-response traces to the decoder", () => {
    const { frames } = readWindow(TEST_SEEDS[0]!);
    expect(frames).toHaveLength(READ_STEPS);
    expect(frames.every(({ distance }) => distance === 0)).toBe(true);
    const { threshold } = fitDecoder();
    expect(predict(frames, threshold)).toBe(
      predict(
        frames.map((f) => ({ ...f, distance: 100, sensory: -100 })),
        threshold,
      ),
    );
  });

  it("restores the same saved checkpoint twice without modifying it", () => {
    const { checkpoint } = readWindow(1001);
    const saved = JSON.stringify(checkpoint);
    expect(replay(Object.freeze(checkpoint), "sham")).toEqual(
      replay(JSON.parse(saved), "sham"),
    );
    expect(JSON.stringify(checkpoint)).toBe(saved);
    expect(readWindow(1001).checkpoint).toEqual(JSON.parse(saved));
  });

  it("uses sham when feedback is withheld and the same pulse branch when triggered", () => {
    for (const seed of TEST_SEEDS) {
      const { checkpoint } = readWindow(seed);
      expect(replay(checkpoint, "feedback", false)).toEqual(replay(checkpoint, "sham"));
      expect(replay(checkpoint, "feedback", true)).toEqual(replay(checkpoint, "pulse"));
    }
  });

  it("changes a synthetic escape in some trials without making all outcomes different", () => {
    const pairs = TEST_SEEDS.map((seed) => {
      const { checkpoint } = readWindow(seed);
      return [
        replay(checkpoint, "sham").firstEscape,
        replay(checkpoint, "pulse").firstEscape,
      ];
    });
    expect(pairs.some(([sham, pulse]) => sham !== pulse)).toBe(true);
    expect(pairs.some(([sham, pulse]) => sham === pulse)).toBe(true);
  });

  it("reports complete and reproducible held-out counts, including errors", () => {
    const result = benchmark();
    expect(result).toEqual(benchmark());
    expect(new Set(TEST_SEEDS).size).toBe(result.total);
    expect(TEST_SEEDS.every((seed) => seed > result.trainingSize)).toBe(true);
    expect(result.tp + result.tn + result.fp + result.fn).toBe(result.total);
    expect(result.fp + result.fn).toBeGreaterThan(0);
    expect(result.tp + result.tn).toBeGreaterThan(result.baseline);
  });
});
