// SPDX-License-Identifier: Apache-2.0
//
// The lab's earlier instruments, transcribed into the mechanism language.
// self-check.mjs replays every transcription against the original instrument
// on that brief's own bench and requires the same alarm on every tick, so the
// engine starts from what R.A.I.N. already built instead of from nothing.

import { parseCard } from "./language.mjs";

const ch = (name) => ({ ch: name });
const k = (value) => ({ k: value });
const op = (name, ...args) => ({ op: name, args });

// Brief 001: idle watch — `activity < 0.15` for `patience` consecutive ticks.
export const idleExpr = (patience) =>
  op("ge", op("run", op("lt", ch("activity"), k(0.15))), k(patience));

// Brief 001: flatline — progress gained less than `gain` for `patience` ticks.
export const flatlineExpr = (patience, gain) =>
  op("ge", op("run", op("lt", op("delta", ch("progress")), k(gain))), k(patience));

// Brief 001: progress debt — each tick adds one; frontier gain pays it back.
export const debtExpr = (patience, gain) =>
  op(
    "ge",
    op(
      "bucket",
      k(1),
      op("min", k(patience), op("div", op("gain", ch("progress")), k(gain))),
    ),
    k(patience),
  );

// Brief 002: fixed receipt timer — silence of at least `floor + grace` ticks.
export const receiptTimerExpr = (floor, grace) =>
  op("ge", op("staleness", ch("receipt")), k(floor + grace));

// Brief 002: adaptive receipt timer — the due time follows the recent cadence.
export const adaptiveReceiptExpr = (floor, ceiling, grace) =>
  op(
    "ge",
    op("staleness", ch("receipt")),
    op(
      "add",
      op(
        "else",
        op("min", k(ceiling), op("max", k(floor), op("cadence", ch("receipt")))),
        k(floor),
      ),
      k(grace),
    ),
  );

const card = (id, expr) => parseCard({ schema: 1, id, expr });

// The instruments each brief published a result for, by their published ids.
export const PRIOR_ART = Object.freeze([
  { brief: "001", source: "idle-5-10", card: card("prior-idle-5", idleExpr(5)) },
  {
    brief: "001",
    source: "flatline-8-10",
    card: card("prior-flatline-8-10", flatlineExpr(8, 0.01)),
  },
  {
    brief: "001",
    source: "debt-8-10",
    card: card("prior-debt-8-10", debtExpr(8, 0.01)),
  },
  {
    brief: "002",
    source: "receipt-fixed",
    card: card("prior-receipt-fixed-9", receiptTimerExpr(9, 0)),
  },
  {
    brief: "002",
    source: "receipt-fixed-long",
    card: card("prior-receipt-fixed-16", receiptTimerExpr(16, 0)),
  },
  {
    brief: "002",
    source: "receipt-cadence",
    card: card("prior-receipt-cadence", adaptiveReceiptExpr(10, 16, 3)),
  },
]);
