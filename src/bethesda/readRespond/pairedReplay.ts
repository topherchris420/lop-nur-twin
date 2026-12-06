import { MODEL, predict, readWindow, replay, TEST_SEEDS } from "./model";

export const REPLAY_SCHEMA = "read-respond/paired-replay-v1";
export type PulseRule = "pulse" | "feedback";

export function makePairedReplay(seed: number, rule: PulseRule, threshold: number) {
  if (!TEST_SEEDS.includes(seed)) throw new RangeError("Unknown held-out seed");
  if (rule !== "pulse" && rule !== "feedback") throw new RangeError("Unknown pulse rule");
  const { frames, checkpoint } = readWindow(seed);
  const predictsEscape = predict(frames, threshold);
  return {
    schema: REPLAY_SCHEMA,
    model: MODEL,
    seed,
    rule,
    decoder: { threshold, predictsEscape },
    preResponse: frames,
    sham: replay(checkpoint, "sham"),
    selected: replay(checkpoint, rule, predictsEscape),
  };
}
