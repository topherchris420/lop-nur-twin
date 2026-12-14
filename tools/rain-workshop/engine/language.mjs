// SPDX-License-Identifier: Apache-2.0
//
// The R.A.I.N. mechanism language.
//
// A closed, bounded vocabulary of reviewed streaming operators. A mechanism card
// is plain JSON data: this file interprets it node by node and never evaluates,
// imports, fetches or runs anything a card says. The invention engine composes
// cards from these operators; a person or a model may propose one the same way.
// What a card cannot do is add an operator: a new primitive is a reviewed change
// to this file, with a test designed to prove it wrong.
//
// Semantics, once:
// - One frame per equally spaced tick: { mode, activity, progress, receipt }.
//   activity and progress are null or in [0, 1]; receipt is null or a run-local,
//   non-negative integer that only a trusted task controller advances.
// - The first frame and every declared wait are "seed" ticks. Every stateful
//   operator restarts its window there (each operator's reviewed seed rule is
//   written beside it) and the alarm is held false.
// - Pointwise operators return null when any input is null (except `else` and
//   `seen`). Stateful operators skip a null sample unless their rule says a
//   missing sample restarts them.
// - The alarm is raised on a work tick when the root value is a number > 0.

import { createHash } from "node:crypto";

export const CHANNELS = Object.freeze(["activity", "progress", "receipt"]);
export const LIMITS = Object.freeze({ nodes: 32, depth: 8, constant: 64, frames: 4096 });

const n = (x) => x === null;
const bool = (x) => (x ? 1 : 0);
const point1 = (fn) => (a) => (n(a) ? null : fn(a));
const point2 = (fn) => (a, b) => (n(a) || n(b) ? null : fn(a, b));

// Pointwise operators: no memory.
const POINT = {
  add: { arity: 2, fn: point2((a, b) => a + b), infix: "+" },
  sub: { arity: 2, fn: point2((a, b) => a - b), infix: "-" },
  mul: { arity: 2, fn: point2((a, b) => a * b), infix: "*" },
  // Division by zero is defined as zero rather than Infinity or NaN.
  div: { arity: 2, fn: point2((a, b) => (b === 0 ? 0 : a / b)), infix: "/" },
  min: { arity: 2, fn: point2((a, b) => Math.min(a, b)) },
  max: { arity: 2, fn: point2((a, b) => Math.max(a, b)) },
  gt: { arity: 2, fn: point2((a, b) => bool(a > b)), infix: ">" },
  ge: { arity: 2, fn: point2((a, b) => bool(a >= b)), infix: ">=" },
  lt: { arity: 2, fn: point2((a, b) => bool(a < b)), infix: "<" },
  and: { arity: 2, fn: point2((a, b) => bool(a > 0 && b > 0)), infix: "and" },
  or: { arity: 2, fn: point2((a, b) => bool(a > 0 || b > 0)), infix: "or" },
  not: { arity: 1, fn: point1((a) => bool(!(a > 0))) },
  abs: { arity: 1, fn: point1((a) => Math.abs(a)) },
  // The two operators that may look at a missing sample.
  else: { arity: 2, fn: (a, b) => (n(a) ? b : a) },
  seen: { arity: 1, fn: (a) => (n(a) ? 0 : 1) },
  ifelse: { arity: 3, fn: (c, a, b) => (n(c) ? null : c > 0 ? a : b) },
};

// Stateful operators. `make(params)` returns { seed(first, ...v), step(...v) }.
// `params` names trailing arguments that must be constant leaves, with bounds.
const STATE = {
  // Change since the previous sample. Seed: remember the sample, report 0.
  delta: {
    arity: 1,
    make() {
      let prev = null;
      return {
        seed(_first, v) {
          prev = v;
          return n(v) ? null : 0;
        },
        step(v) {
          if (n(v)) return null;
          if (n(prev)) {
            prev = v;
            return 0;
          }
          const d = v - prev;
          prev = v;
          return d;
        },
      };
    },
  },
  // Advance beyond the window's high-water mark (never negative).
  // Seed: the sample becomes the new high-water mark.
  gain: {
    arity: 1,
    make() {
      let high = null;
      return {
        seed(_first, v) {
          high = v;
          return n(v) ? null : 0;
        },
        step(v) {
          if (n(v)) return null;
          if (n(high)) {
            high = v;
            return 0;
          }
          const g = Math.max(0, v - high);
          high = Math.max(high, v);
          return g;
        },
      };
    },
  },
  // Consecutive work ticks on which the input was > 0. A missing sample breaks
  // the run. Seed: 0.
  run: {
    arity: 1,
    make() {
      let count = 0;
      return {
        seed() {
          count = 0;
          return 0;
        },
        step(v) {
          if (n(v)) {
            count = 0;
            return null;
          }
          count = v > 0 ? count + 1 : 0;
          return count;
        },
      };
    },
  },
  // A leaky bucket that cannot go below zero: (level + fill) - drain.
  // Seed: empty.
  bucket: {
    arity: 2,
    make() {
      let level = 0;
      return {
        seed() {
          level = 0;
          return 0;
        },
        step(fill, drain) {
          if (n(fill) || n(drain)) return null;
          level = Math.max(0, level + fill - drain);
          return level;
        },
      };
    },
  },
  // Ticks since a sequence last rose above its run-long high-water mark, or since
  // the sequence became visible again. A missing sample restarts the clock (it
  // is not evidence of silence). The high-water mark lasts the whole run: a
  // receipt sequence is run-local and monotone by contract. Seed: the first
  // frame anchors the clock; a declared wait clears it.
  staleness: {
    arity: 1,
    make() {
      let t = -1;
      let high = null;
      let anchor = null;
      const observe = (v) => {
        const fresh = !n(high) && !n(v) && v > high;
        if (!n(v)) high = n(high) ? v : Math.max(high, v);
        return fresh;
      };
      return {
        seed(first, v) {
          t++;
          observe(v);
          anchor = first && !n(v) ? t : null;
          return n(anchor) ? null : 0;
        },
        step(v) {
          t++;
          const fresh = observe(v);
          if (n(v)) {
            anchor = null;
            return null;
          }
          if (fresh || n(anchor)) anchor = t;
          return t - anchor;
        },
      };
    },
  },
  // The longest of the last three gaps between fresh sequence values, once two
  // gaps are known in the current unbroken window; otherwise null. A missing
  // sample or a declared wait forgets the gaps.
  cadence: {
    arity: 1,
    make() {
      let t = -1;
      let high = null;
      let last = null;
      let gaps = [];
      const observe = (v) => {
        const fresh = !n(high) && !n(v) && v > high;
        if (!n(v)) high = n(high) ? v : Math.max(high, v);
        return fresh;
      };
      const report = () => (gaps.length >= 2 ? Math.max(...gaps) : null);
      return {
        seed(_first, v) {
          t++;
          observe(v);
          last = null;
          gaps = [];
          return null;
        },
        step(v) {
          t++;
          const fresh = observe(v);
          if (n(v)) {
            last = null;
            gaps = [];
            return null;
          }
          if (fresh) {
            if (!n(last)) gaps = [...gaps.slice(-2), t - last];
            last = t;
          }
          return report();
        },
      };
    },
  },
  // Exponential moving average with a constant weight in [0.01, 1].
  ema: {
    arity: 2,
    params: { 1: { min: 0.01, max: 1, integer: false } },
    make([, alpha]) {
      let e = null;
      return {
        seed(_first, v) {
          e = v;
          return v;
        },
        step(v) {
          if (n(v)) return null;
          e = n(e) ? v : e + alpha * (v - e);
          return e;
        },
      };
    },
  },
  // Largest / smallest of the last w samples in the window, w a constant 2–32.
  winmax: {
    arity: 2,
    params: { 1: { min: 2, max: 32, integer: true } },
    make: window(Math.max),
  },
  winmin: {
    arity: 2,
    params: { 1: { min: 2, max: 32, integer: true } },
    make: window(Math.min),
  },
  // Language v2. The lower median of the last w samples, w a constant 2–32:
  // always a value that was actually observed, so a lone spike in a window of
  // three or more can never reach the output. The price is lag: a genuine
  // step shows only once it holds the majority of the window. Proposed after
  // round two, where noise spikes broke `staleness(progress)`; self-check.mjs
  // holds the tests written to break it.
  winmed: {
    arity: 2,
    params: { 1: { min: 2, max: 32, integer: true } },
    make: window((...xs) => xs.sort((a, b) => a - b)[Math.floor((xs.length - 1) / 2)]),
  },
};

function window(pick) {
  return ([, w]) => {
    let buffer = [];
    return {
      seed(_first, v) {
        buffer = n(v) ? [] : [v];
        return v;
      },
      step(v) {
        if (n(v)) return null;
        buffer.push(v);
        if (buffer.length > w) buffer.shift();
        return pick(...buffer);
      },
    };
  };
}

export const OPERATORS = Object.freeze(
  Object.fromEntries([
    ...Object.entries(POINT).map(([op, s]) => [
      op,
      { arity: s.arity, stateful: false, params: {} },
    ]),
    ...Object.entries(STATE).map(([op, s]) => [
      op,
      { arity: s.arity, stateful: true, params: s.params ?? {} },
    ]),
  ]),
);

// The vocabulary each round of the engine may draw from, in drawing order.
// Version 1 is the brief as first sealed; version 2 adds one reviewed operator.
// A card may use any operator above; a search only those of its version.
export const LANGUAGE_VERSIONS = Object.freeze({
  1: Object.freeze(Object.keys(OPERATORS).filter((op) => op !== "winmed")),
  2: Object.freeze(Object.keys(OPERATORS)),
});

const exact = (x, names) =>
  x !== null &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  Object.keys(x).length === names.length &&
  names.every((key) => Object.hasOwn(x, key));

function fail(message) {
  throw new TypeError(`Mechanism card refused: ${message}`);
}

// Returns a frozen, canonical copy of an expression, or throws.
export function parseExpr(node, depth = 1, counter = { nodes: 0 }) {
  if (depth > LIMITS.depth) fail(`deeper than ${LIMITS.depth}`);
  if (++counter.nodes > LIMITS.nodes) fail(`more than ${LIMITS.nodes} nodes`);
  if (exact(node, ["ch"])) {
    if (!CHANNELS.includes(node.ch)) fail("unknown channel");
    return Object.freeze({ ch: node.ch });
  }
  if (exact(node, ["k"])) {
    if (
      typeof node.k !== "number" ||
      !Number.isFinite(node.k) ||
      Math.abs(node.k) > LIMITS.constant
    ) {
      fail(`constants are finite numbers within ±${LIMITS.constant}`);
    }
    return Object.freeze({ k: node.k === 0 ? 0 : node.k });
  }
  if (!exact(node, ["op", "args"]) || typeof node.op !== "string") {
    fail("a node is a channel, a constant or an operator with arguments");
  }
  if (!Object.hasOwn(OPERATORS, node.op)) fail("unknown operator");
  const spec = OPERATORS[node.op];
  if (!Array.isArray(node.args) || node.args.length !== spec.arity) {
    fail(`${node.op} takes ${spec.arity} argument(s)`);
  }
  const args = node.args.map((arg, i) => {
    const bound = spec.params[i];
    if (bound) {
      if (!exact(arg, ["k"])) fail(`${node.op} needs a constant argument`);
      if (
        typeof arg.k !== "number" ||
        arg.k < bound.min ||
        arg.k > bound.max ||
        (bound.integer && !Number.isInteger(arg.k))
      ) {
        fail(`${node.op}'s constant must lie in [${bound.min}, ${bound.max}]`);
      }
    }
    return parseExpr(arg, depth + 1, counter);
  });
  return Object.freeze({ op: node.op, args: Object.freeze(args) });
}

export function parseCard(card) {
  if (
    !exact(card, ["schema", "id", "expr"]) ||
    card.schema !== 1 ||
    typeof card.id !== "string" ||
    !/^[a-z][a-z0-9-]{0,47}$/.test(card.id)
  ) {
    fail("expected { schema: 1, id, expr }");
  }
  return Object.freeze({ schema: 1, id: card.id, expr: parseExpr(card.expr) });
}

function build(node) {
  if ("ch" in node) {
    const c = node.ch;
    const read = (frame) => frame[c];
    return { seed: (_first, f) => read(f), step: read };
  }
  if ("k" in node) {
    const k = node.k;
    return { seed: () => k, step: () => k };
  }
  const kids = node.args.map(build);
  if (Object.hasOwn(POINT, node.op)) {
    const fn = POINT[node.op].fn;
    return {
      seed: (first, f) => fn(...kids.map((kid) => kid.seed(first, f))),
      step: (f) => fn(...kids.map((kid) => kid.step(f))),
    };
  }
  const spec = STATE[node.op];
  const constants = node.args.map((arg) => ("k" in arg ? arg.k : null));
  const state = spec.make(constants);
  return {
    seed: (first, f) => state.seed(first, ...kids.map((kid) => kid.seed(first, f))),
    step: (f) => state.step(...kids.map((kid) => kid.step(f))),
  };
}

const unitOrNull = (x) => x === null || (Number.isFinite(x) && x >= 0 && x <= 1);

export function validFrame(frame) {
  return (
    exact(frame, ["mode", "activity", "progress", "receipt"]) &&
    (frame.mode === "work" || frame.mode === "wait") &&
    unitOrNull(frame.activity) &&
    unitOrNull(frame.progress) &&
    (frame.receipt === null ||
      (Number.isInteger(frame.receipt) &&
        frame.receipt >= 0 &&
        frame.receipt <= 2147483647))
  );
}

// A fresh, causal instrument: one per run. Each call consumes one frame.
export function compile(card, { trusted = false } = {}) {
  const { expr } = trusted ? card : parseCard(card);
  const root = build(expr);
  let started = false;
  return (frame) => {
    if (!trusted && !validFrame(frame)) {
      throw new TypeError("Frame refused: expected mode, activity, progress, receipt");
    }
    if (!started || frame.mode === "wait") {
      const value = root.seed(!started, frame);
      started = true;
      return { alarm: false, value };
    }
    const value = root.step(frame);
    return { alarm: value !== null && value > 0, value };
  };
}

export function replay(card, frames) {
  if (!Array.isArray(frames) || frames.length < 2 || frames.length > LIMITS.frames) {
    throw new RangeError(
      `Replay needs 2–${LIMITS.frames} ordered, equally spaced frames`,
    );
  }
  const step = compile(card);
  return frames.map((frame, tick) => ({ tick, ...step(frame) }));
}

// Index of the first alarm, or null. The fast path the engine uses on frames
// it generated and validated itself.
export function firstAlarm(card, frames) {
  const step = compile(card, { trusted: true });
  for (let i = 0; i < frames.length; i++) if (step(frames[i]).alarm) return i;
  return null;
}

export function measure(expr) {
  const channels = new Set();
  let nodes = 0;
  let stateful = 0;
  const walk = (node, depth) => {
    nodes++;
    let deepest = depth;
    if ("ch" in node) channels.add(node.ch);
    if ("op" in node) {
      if (OPERATORS[node.op].stateful) stateful++;
      for (const arg of node.args) deepest = Math.max(deepest, walk(arg, depth + 1));
    }
    return deepest;
  };
  const depth = walk(expr, 1);
  return {
    nodes,
    depth,
    stateful,
    channels: CHANNELS.filter((c) => channels.has(c)),
  };
}

const showNumber = (k) => String(Math.round(k * 1000) / 1000);

// A human-readable formula. Display only: cards are never parsed from this.
export function explain(expr) {
  if ("ch" in expr) return expr.ch;
  if ("k" in expr) return showNumber(expr.k);
  const infix = POINT[expr.op]?.infix;
  const args = expr.args.map(explain);
  if (infix) return `(${args[0]} ${infix} ${args[1]})`;
  return `${expr.op}(${args.join(", ")})`;
}

export const canonical = (value) => JSON.stringify(value);
export const sha256 = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
export const cardFor = (expr, prefix = "inv") =>
  parseCard({ schema: 1, id: `${prefix}-${sha256(expr).slice(0, 12)}`, expr });
