import { describe, expect, it } from "vitest";
import { fitDecoder, TEST_SEEDS } from "./model";
import { makePairedReplay } from "./pairedReplay";
import { REPLAY_BYTES, verifyReplay } from "./verifyReplay";
import { sweep } from "./sweep";

const { threshold } = fitDecoder();
const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value));

describe("reproducing a paired replay", () => {
  it("recomputes every supported pair, independent of key order", () => {
    for (const seed of TEST_SEEDS) {
      for (const rule of ["pulse", "feedback"] as const) {
        const pair = makePairedReplay(seed, rule, threshold);
        const reordered = Object.fromEntries(Object.entries(pair).reverse());
        expect(verifyReplay(encode(reordered))).toStrictEqual(pair);
      }
    }
  }, 20000);
  it("rejects altered traces, added fields, unsupported inputs and malformed files", () => {
    const pair = makePairedReplay(1010, "pulse", threshold);
    for (const change of [
      { seed: 0 },
      { model: "v0" },
      { rule: "sham" },
      { schema: "v0" },
      { extra: false },
      { decoder: { ...pair.decoder, threshold: 0 } },
      { preResponse: pair.preResponse.slice(1) },
      { sham: { ...pair.sham, pulse: true } },
      { selected: { ...pair.selected, firstEscape: 99 } },
    ]) {
      expect(() => verifyReplay(encode({ ...pair, ...change }))).toThrow();
    }
    expect(() => verifyReplay(new Uint8Array(REPLAY_BYTES + 1))).toThrow("64 KiB");
    expect(() => verifyReplay(new Uint8Array([255]))).toThrow("UTF-8");
    expect(() => verifyReplay(encode(null))).toThrow("object");
    expect(() =>
      verifyReplay(new TextEncoder().encode("[".repeat(20000) + "]".repeat(20000))),
    ).toThrow("object");
  });
  it("accounts for all seeds once per rule and separates withheld pulses", () => {
    const always = sweep("pulse", threshold);
    const gated = sweep("feedback", threshold);
    for (const groups of [always, gated])
      expect(groups.flatMap((g) => g.seeds).sort((a, b) => a - b)).toEqual(TEST_SEEDS);
    expect(always.map((g) => [g.key, g.seeds.length])).toEqual([
      ["added", 9],
      ["earlier", 44],
      ["same", 43],
    ]);
    expect(gated.map((g) => [g.key, g.seeds.length])).toEqual([
      ["added", 4],
      ["earlier", 35],
      ["same", 1],
      ["withheld", 56],
    ]);
    for (const seed of gated.find((g) => g.key === "withheld")!.seeds) {
      const pair = makePairedReplay(seed, "feedback", threshold);
      expect(pair.selected).toStrictEqual(pair.sham);
    }
  });
});
