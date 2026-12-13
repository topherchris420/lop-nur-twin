// SPDX-License-Identifier: Apache-2.0

const mechanisms = new Set(["idle", "flatline", "debt"]);
const fields = ["schema", "id", "mechanism", "patience", "minGain"];
const exact = (value, names) =>
  value !== null &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === names.length &&
  names.every((name) => Object.hasOwn(value, name));
const unit = (value) => Number.isFinite(value) && value >= 0 && value <= 1;

export function parseProposal(p) {
  if (
    !exact(p, fields) ||
    p.schema !== 1 ||
    typeof p.id !== "string" ||
    !/^[a-z][a-z0-9-]{0,39}$/.test(p.id) ||
    !mechanisms.has(p.mechanism) ||
    !Number.isInteger(p.patience) ||
    p.patience < 2 ||
    p.patience > 32 ||
    !Number.isFinite(p.minGain) ||
    p.minGain < 0.01 ||
    p.minGain > 0.2
  ) {
    throw new TypeError("Expected a bounded, declarative instrument proposal");
  }
  return Object.freeze(Object.fromEntries(fields.map((name) => [name, p[name]])));
}

// Reads the same two normalized numbers per observed tick for all instruments.
// A trusted task controller declares work/wait, not the observed actor.
export function buildInstrument(proposal) {
  const p = parseProposal(proposal);
  let previous = null;
  let high = null;
  let score = 0;
  return (frame) => {
    if (
      !exact(frame, ["mode", "activity", "progress"]) ||
      !["work", "wait"].includes(frame.mode) ||
      !unit(frame.activity) ||
      !unit(frame.progress)
    ) {
      throw new TypeError("Expected work/wait and two finite measurements in [0,1]");
    }
    const { mode, activity, progress } = frame;
    if (mode === "wait" || previous === null) {
      score = 0;
      high = progress;
    } else if (p.mechanism === "idle") {
      score = activity < 0.15 ? score + 1 : 0;
    } else if (p.mechanism === "flatline") {
      score = progress - previous < p.minGain ? score + 1 : 0;
    } else {
      const frontierGain = Math.max(0, progress - high);
      high = Math.max(high, progress);
      score = Math.max(0, score + 1 - Math.min(p.patience, frontierGain / p.minGain));
    }
    // A wait resets the scoring state and seeds a fresh frontier; first
    // work after a wait still has a previous progress frame to compare with.
    previous = progress;
    return { alert: score >= p.patience, score: Math.round(score * 1000) / 1000 };
  };
}

export function replay(proposal, frames) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 4096) {
    throw new RangeError("Replay needs 2–4096 ordered, equally spaced frames");
  }
  const step = buildInstrument(proposal);
  return frames.map((frame, tick) => ({ tick, ...step(frame) }));
}
