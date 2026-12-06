import { mulberry32, seekStream, streamPosition } from "../../lib/noise";

export const MODEL = "read-respond/synthetic-v1";
export const READ_STEPS = 24;
const RESPONSE_STEPS = 32;
const TRAIN_SEEDS = Array.from({ length: 128 }, (_, i) => i + 1);
export const TEST_SEEDS = Array.from({ length: 96 }, (_, i) => i + 1001);
export type Frame = { sensory: number; motor: number; distance: number };
export type Checkpoint = Frame & { rng: number; cue: number; velocity: number };
export type Input = "sham" | "pulse" | "feedback";

function evolve(state: Checkpoint, sensoryInput: number, motorNoise: number): Checkpoint {
  const sensory = 0.74 * state.sensory + sensoryInput;
  const motor = 0.62 * state.motor + 0.24 * sensory + motorNoise;
  return { ...state, sensory, motor };
}

export function readWindow(seed: number): { frames: Frame[]; checkpoint: Checkpoint } {
  const rng = mulberry32(seed);
  const cue = 0.04 + rng() * 0.5;
  let state: Checkpoint = {
    cue,
    sensory: 0,
    motor: 0,
    distance: 0,
    velocity: 0,
    rng: seed,
  };
  const frames = Array.from({ length: READ_STEPS }, (_, i) => {
    state = evolve(
      state,
      cue * (i / READ_STEPS) + (rng() - 0.5) * 0.66,
      (rng() - 0.5) * 0.45,
    );
    return frame(state);
  });
  return { frames, checkpoint: { ...state, rng: streamPosition(rng) ?? seed } };
}

function frame({ sensory, motor, distance }: Frame): Frame {
  return { sensory, motor, distance };
}

/** Both branches start with the same state and draw noise in the same order. */
export function replay(checkpoint: Checkpoint, input: Input, predictsEscape = false) {
  const rng = mulberry32(0);
  seekStream(rng, checkpoint.rng);
  const pulse = input === "pulse" || (input === "feedback" && predictsEscape);
  let state = { ...checkpoint };
  let firstEscape: number | null = null;
  const frames = Array.from({ length: RESPONSE_STEPS }, (_, i) => {
    state = evolve(
      state,
      state.cue + (rng() - 0.5) * 0.66 + (pulse && i === 0 ? 0.85 : 0),
      (rng() - 0.5) * 0.45,
    );
    state.velocity = 0.7 * state.velocity + Math.max(0, state.motor - 0.93);
    state.distance += state.velocity;
    if (firstEscape === null && state.distance >= 1.2) firstEscape = i + 1;
    return frame(state);
  });
  return { frames, firstEscape, pulse };
}

export function feature(frames: readonly Frame[]): number {
  const tail = frames.slice(-8);
  return tail.reduce((mean, value) => mean + value.motor / tail.length, 0);
}

function observe(seed: number) {
  const { frames, checkpoint } = readWindow(seed);
  return {
    signal: feature(frames),
    escape: replay(checkpoint, "sham").firstEscape !== null,
  };
}

export function predict(frames: readonly Frame[], threshold: number): boolean {
  return feature(frames) >= threshold;
}

export function fitDecoder() {
  const training = TRAIN_SEEDS.map(observe);
  const points = training.map(({ signal }) => signal).sort((a, b) => a - b);
  const candidates = [
    points[0]! - 1,
    ...points.slice(1).map((value, i) => (value + points[i]!) / 2),
    points[points.length - 1]! + 1,
  ];
  const correct = (threshold: number) =>
    training.filter(({ signal, escape }) => signal >= threshold === escape).length;
  let threshold = candidates[0]!;
  let best = -1;
  for (const candidate of candidates) {
    const score = correct(candidate);
    if (score > best) {
      threshold = candidate;
      best = score;
    }
  }
  return {
    threshold,
    trainingSize: training.length,
    majorityEscape: training.filter(({ escape }) => escape).length > training.length / 2,
  };
}

export function benchmark() {
  const { threshold, majorityEscape, trainingSize } = fitDecoder();
  let tp = 0;
  let tn = 0;
  let fp = 0;
  let fn = 0;
  let baseline = 0;
  for (const seed of TEST_SEEDS) {
    const { signal, escape } = observe(seed);
    const guess = signal >= threshold;
    if (guess && escape) tp++;
    else if (!guess && !escape) tn++;
    else if (guess) fp++;
    else fn++;
    if (escape === majorityEscape) baseline++;
  }
  return {
    threshold,
    trainingSize,
    majorityEscape,
    tp,
    tn,
    fp,
    fn,
    baseline,
    total: TEST_SEEDS.length,
  };
}
