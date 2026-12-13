// SPDX-License-Identifier: Apache-2.0

export const exact = (x, names) =>
  x !== null &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  Object.keys(x).length === names.length &&
  names.every((key) => Object.hasOwn(x, key));
const inRange = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;

export function compile(card) {
  if (
    !exact(card, ["schema", "id", "sensor", "memory", "alarm"]) ||
    card.schema !== 1 ||
    typeof card.id !== "string" ||
    !/^[a-z0-9-]{1,36}$/.test(card.id) ||
    card.sensor !== "committed-sequence" ||
    !exact(card.memory, ["kind", "floor", "ceiling"]) ||
    !["fixed", "recent-cadence"].includes(card.memory.kind) ||
    !inRange(card.memory.floor, 2, 64) ||
    !inRange(card.memory.ceiling, card.memory.floor, 64) ||
    (card.memory.kind === "fixed" && card.memory.floor !== card.memory.ceiling) ||
    !exact(card.alarm, ["kind", "grace"]) ||
    card.alarm.kind !== "inspect-after-silence" ||
    !inRange(card.alarm.grace, 0, 16)
  ) {
    throw new TypeError("Expected an allowlisted sensor, memory, and alarm card");
  }
  const { kind, floor, ceiling } = card.memory;
  const { grace } = card.alarm;
  let time = -1;
  let high = null;
  let anchor = null;
  let lastFresh = null;
  let gaps = [];
  return (frame) => {
    if (
      !exact(frame, ["mode", "activity", "receipt"]) ||
      !["work", "wait"].includes(frame.mode) ||
      !Number.isFinite(frame.activity) ||
      frame.activity < 0 ||
      frame.activity > 1 ||
      !(frame.receipt === null || inRange(frame.receipt, 0, 2147483647))
    ) {
      throw new TypeError(
        "Invalid sample: expected mode, unit activity, and sequence or null",
      );
    }
    time++;
    const { mode, receipt } = frame;
    const fresh = high !== null && receipt !== null && receipt > high;
    if (receipt !== null) high = high === null ? receipt : Math.max(high, receipt);
    if (mode === "wait" || receipt === null) {
      anchor = lastFresh = null;
      gaps = [];
      return {
        state: "unresolved",
        reason: mode === "wait" ? "declared-wait" : "missing-receipt",
      };
    }
    if (fresh) {
      if (lastFresh !== null) gaps = [...gaps.slice(-2), time - lastFresh];
      lastFresh = anchor = time;
      return { state: "receipt-observed", reason: "new-high-water" };
    }
    // The first existing receipt is only an anchor, not a newly observed completion.
    if (anchor === null) anchor = time;
    const due =
      kind === "recent-cadence" && gaps.length >= 2
        ? Math.min(ceiling, Math.max(floor, ...gaps))
        : floor;
    return time - anchor >= due + grace
      ? { state: "inspect", reason: "receipt-silence" }
      : { state: "unresolved", reason: "not-enough-evidence" };
  };
}

export function replay(card, frames) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > 4096) {
    throw new RangeError("Use 2–4096 equally spaced frames per run");
  }
  const step = compile(card);
  return frames.map((frame, tick) => ({ tick, ...step(frame) }));
}
