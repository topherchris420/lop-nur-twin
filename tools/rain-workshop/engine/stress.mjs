// SPDX-License-Identifier: Apache-2.0
//
// Stress outside the world contract. The search bred its inventions inside
// the genome's bounds; a person deploying one would meet a worker that breaks
// them. Each stress rewrites the held-out episodes after the search is sealed
// — noisier or slower progress, missing samples, waits nobody declared — and
// applies the same rewrite, with the same random draws, to each fault's healthy
// twin, so "could any sensor see it?" is asked again of the stressed world.
//
// Brief 001 listed these as its unfinished next step: "vary progress scales,
// inject measurement dropout and wrong work states".

import { CHANNELS } from "./language.mjs";
import { episode, observableOn, rng, subsets, twinOf } from "./world.mjs";

const clamp = (x) => Math.max(0, Math.min(1, x));
const round = (x) => Math.round(x * 1e6) / 1e6;

export const STRESSES = Object.freeze({
  "progress noise ×4": {
    note: "progress sensor noise up to ±0.012 on top of the episode's own",
    apply(frames, seed) {
      const next = rng((seed ^ 0x5eed0001) >>> 0);
      return frames.map((f) => {
        const jolt = (next() - 0.5) * 0.024;
        return f.progress === null
          ? f
          : { ...f, progress: round(clamp(f.progress + jolt)) };
      });
    },
  },
  "progress at half scale": {
    note: "every progress movement halved: slower healthy work and shallower faults",
    apply(frames) {
      return frames.map((f) =>
        f.progress === null
          ? f
          : { ...f, progress: round(0.02 + (f.progress - 0.02) * 0.5) },
      );
    },
  },
  "progress dropout 15%": {
    note: "about one progress sample in seven is missing",
    apply(frames, seed) {
      const next = rng((seed ^ 0x5eed0002) >>> 0);
      return frames.map((f) => (next() < 0.15 ? { ...f, progress: null } : f));
    },
  },
  "undeclared waits": {
    note: "the controller fails to report a wait: the idle stretch is labelled work",
    apply(frames) {
      return frames.map((f) => (f.mode === "wait" ? { ...f, mode: "work" } : f));
    },
  },
});
export const STRESS_NAMES = Object.freeze(Object.keys(STRESSES));

const SETS = subsets(CHANNELS);

// The held-out genomes under one stress, scored the way the engine scores:
// faults carry which sensor sets could see them, and a fault no channel can
// see in the stressed world is set aside and counted.
export function stressedSet(genomes, name) {
  const { apply } = STRESSES[name];
  const episodes = [];
  let unobservable = 0;
  for (const g of genomes) {
    const ep = episode(g);
    const frames = apply(ep.frames, g.seed);
    if (ep.onset === null) {
      episodes.push({ ...ep, frames, visible: null });
      continue;
    }
    const twin = { ...episode(twinOf(g)) };
    twin.frames = apply(twin.frames, g.seed);
    const stressed = { ...ep, frames };
    if (!observableOn(stressed, twin, CHANNELS)) {
      unobservable++;
      continue;
    }
    const visible = Object.fromEntries(
      SETS.map((set) => [set.join("+"), observableOn(stressed, twin, set)]),
    );
    episodes.push({ ...stressed, visible });
  }
  return { episodes, unobservable };
}
