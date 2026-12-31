import { describe, expect, it } from "vitest";
import {
  reviewIndependent,
  IndependentRound,
  sealSeat,
  type IndependentReply,
} from "../../rain/curiosity/independent";
import {
  readHistory,
  personalReading,
  recordPosition,
  type History,
} from "../../rain/curiosity/lineage";
import {
  design,
  linkDesign,
  proposeTest,
  readDesign,
  testDetector,
  transforms,
} from "./prototypeBench";
import { comparisonRequest, diagnose, inspectCapture } from "./replayDifferences";

function record(id: string, prior?: History, withdrawn = false) {
  const brief = {
    id,
    question: "Synthetic question",
    reading: null,
    memory: null,
    allowModel: false,
  };
  const round = new IndependentRound(brief, {
    operator: "human",
    confirmed: true,
    digest: reviewIndependent(brief).digest,
  });
  const packet = round.packet("Luca");
  const reply = JSON.parse(
    sealSeat(packet, {
      conclusion: "Fixture " + id,
      falsifier: "Counterexample",
      attribution: "human",
      model: null,
    }),
  ) as IndependentReply;
  const annotation = {
    topic: "One thread",
    position: withdrawn ? ("withdrawn" as const) : ("proposed" as const),
    reason: "Synthetic reason",
    basis: null,
  };
  return {
    packet,
    reply,
    annotation,
    book: recordPosition(packet, reply, annotation, prior),
  };
}

describe("private positions and the prototype bench", () => {
  it("rejects cross-seat, same-round, stale or altered history and carries only the chosen latest entry", () => {
    const one = record("one"),
      two = record("two", one.book, true),
      three = record("three");
    const json = JSON.stringify(two.book);
    expect(readHistory(json, "Luca", two.book.digest)).toEqual(two.book);
    for (const seat of ["James", "Jasmine", "Elena"] as const)
      expect(() => readHistory(json, seat)).toThrow();
    expect(() => readHistory(json, "Luca", one.book.digest)).toThrow();
    expect(() =>
      readHistory(JSON.stringify({ ...two.book, entries: one.book.entries }), "Luca"),
    ).toThrow();
    expect(() => record("two", two.book)).toThrow();
    const extra = { ...one.annotation, question: "changed" };
    expect(() => recordPosition(one.packet, one.reply, extra)).toThrow();
    expect(() => recordPosition(one.packet, two.reply, one.annotation)).toThrow();
    const selection = { json, digest: two.book.digest, reply: two.reply.digest };
    expect(() => personalReading(two.packet, selection)).toThrow();
    expect(() =>
      personalReading(three.packet, { ...selection, reply: one.reply.digest }),
    ).toThrow();
    const chosen = personalReading(three.packet, selection);
    expect(chosen.entry.position).toBe("withdrawn");
    expect(JSON.stringify(chosen)).not.toContain(one.reply.digest);
  });
  it("links a new volume back to its predecessor without truncating old files", () => {
    let book = record("0").book;
    for (let i = 1; i <= 15; i++) book = record(String(i), book).book;
    const next = record("16", book).book;
    expect(next.previous).toBe(book.digest);
    expect(next.entries).toHaveLength(1);
    expect(readHistory(JSON.stringify(book), "Luca").entries).toHaveLength(16);
  });
  it("runs a causal trailing detector only for the reviewed plan and preserves warmup", () => {
    const one = record("one"),
      two = record("two", one.book, true);
    const settings = {
      seat: "Luca" as const,
      reply: one.reply.digest,
      hypothesis: "Synthetic crossing",
      transform: transforms[2],
      span: 2,
      threshold: 1,
      persistence: 2,
    };
    const recipe = design(settings);
    expect(readDesign(JSON.stringify(recipe))).toEqual(recipe);
    expect(() => readDesign(JSON.stringify({ ...recipe, threshold: 2 }))).toThrow();
    expect(linkDesign(one.book, recipe)).toEqual(one.book.entries[0]);
    expect(() => linkDesign(two.book, recipe)).toThrow();
    expect(() =>
      linkDesign(two.book, design({ ...settings, reply: two.reply.digest })),
    ).toThrow();
    const plan = proposeTest(
      recipe,
      "synthetic",
      "example",
      "fixture",
      [0, 0, 2, 4, 3, 3],
    );
    const prefix = plan.digest.slice(0, 8);
    expect(() => testDetector(plan, prefix, false)).toThrow();
    expect(() => testDetector(plan, "bad", true)).toThrow();
    expect(() =>
      testDetector({ ...plan, samples: [1, 1, 1, 1, 1, 1] }, prefix, true),
    ).toThrow();
    expect(() =>
      proposeTest(recipe, "synthetic", "example", "fixture", [0, 0, 2, 4, 3, Infinity]),
    ).toThrow();
    const t = testDetector(plan, prefix, true);
    expect(t.trace.map((d) => d.value)).toEqual([null, null, 2, 3, 0, -0.5]);
    expect(t.onsets).toEqual([4]);
    expect(t.authorizes_execution || t.scientificEvidence).toBe(false);
  });
});

describe("retained run comparison", () => {
  const lines = (s: string) => inspectCapture(s, "jsonl");
  function diff(x: string, y: string) {
    const a = lines(x),
      b = lines(y);
    return diagnose(a, b, comparisonRequest(a, b).digest.slice(0, 8), true);
  }
  it("distinguishes missing, added, shifted and changed measurements by ID, including awkward property names", () => {
    const a = '{"id":"a","f/g":{"~":2}}\n{"id":"b"}\n{"id":"c"}';
    const b = '{"id":"c"}\n{"id":"a","f/g":{"~":5}}\n{"id":"d"}';
    const result = diff(a, b);
    expect(result).toMatchObject({
      added: 1,
      missing: 1,
      reordered: 2,
      changed: 1,
      fields: 3,
      identical: false,
      largest: { record: "a", field: "/f~1g/~0", change: 3 },
    });
    expect(diff(a, a).identical).toBe(true);
    expect(diff(a, a + "\n")).toMatchObject({ identical: false, fields: 0 });
    expect(diff('{"id":"a","__proto__":1}', '{"id":"a"}').fields).toBe(1);
  });
  it("rejects ambiguous or unapproved comparisons, including duplicate escaped names", () => {
    const x = '{"id":"abc"}';
    for (const bad of [
      x + "\n" + x,
      '{"id":"a","\\u0069d":"b"}',
      '{"id":"a","v":1e400}',
      "{}",
      "null",
    ])
      expect(() => diff(x, bad)).toThrow();
    const a = lines(x),
      b = lines('{"id":"c"}'),
      prefix = comparisonRequest(a, b).digest.slice(0, 8);
    expect(() => diagnose(a, b, prefix, false)).toThrow();
    expect(() => diagnose(a, { ...b, text: x }, prefix, true)).toThrow();
    expect(() => diagnose(a, b, "invalid", true)).toThrow();
    expect(() => comparisonRequest(a, inspectCapture(x, "json"))).toThrow();
  });
  it("bounds summaries without hiding additional differences", () => {
    const a = inspectCapture(JSON.stringify(Array(90).fill(false)), "json"),
      b = inspectCapture(JSON.stringify(Array(90).fill(null)), "json");
    const result = diagnose(a, b, comparisonRequest(a, b).digest.slice(0, 8), true);
    expect(result.fields).toBe(90);
    expect(result.examples).toHaveLength(16);
  });
});
