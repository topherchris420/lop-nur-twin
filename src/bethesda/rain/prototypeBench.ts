/** A small closed signal-processing language. No user-defined code. */
import { parseIndependentJson } from "../../rain/curiosity/independent";
import { fields, integer, prose, requireValue } from "../../rain/curiosity/protocol";
import { isPerspective, type Perspective } from "../../rain/meeting/perspectives";
import { sha256Json } from "../../rain/sha256";
import type { History } from "../../rain/curiosity/lineage";

export const transforms = [
  "Level",
  "Change from previous sample",
  "Departure from trailing mean",
] as const;
export type Detector = {
  seat: Perspective;
  reply: string;
  hypothesis: string;
  transform: (typeof transforms)[number];
  span: number;
  threshold: number;
  persistence: number;
};
const bound = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e9 && !Object.is(v, -0);

export function design(input: Detector) {
  fields(input, [
    "seat",
    "reply",
    "hypothesis",
    "transform",
    "span",
    "threshold",
    "persistence",
  ]);
  const { seat, reply, hypothesis, transform, span, threshold, persistence } = input;
  requireValue(
    isPerspective(seat) && typeof reply === "string" && /^[a-f0-9]{64}$/.test(reply),
  );
  prose(hypothesis, 300);
  requireValue(transforms.includes(transform) && bound(threshold) && threshold > 0);
  integer(span, 32, 1);
  integer(persistence, 16, 1);
  requireValue(transform === transforms[2] || span === 1);
  const body = {
    schema: "rain-detector/v1",
    seat,
    reply,
    hypothesis,
    transform,
    span,
    threshold,
    persistence,
    authorizes_execution: false,
  };
  return { ...body, digest: sha256Json(body) };
}
export type Design = ReturnType<typeof design>;
export function readDesign(text: string): Design {
  const o = parseIndependentJson(text);
  fields(o, [
    "schema",
    "seat",
    "reply",
    "hypothesis",
    "transform",
    "span",
    "threshold",
    "persistence",
    "authorizes_execution",
    "digest",
  ]);
  const { seat, reply, hypothesis, transform, span, threshold, persistence } = o;
  const d = design({
    seat,
    reply,
    hypothesis,
    transform,
    span,
    threshold,
    persistence,
  } as Detector);
  requireValue(sha256Json(d) === sha256Json(o));
  return d;
}
export function linkDesign(book: History, d: Design) {
  const item = book.entries.find((e) => e.reply === d.reply);
  requireValue(d.seat === book.seat && item && item.position !== "withdrawn");
  requireValue(
    book.entries
      .filter((e) => e.topic.toLowerCase() === item.topic.toLowerCase())
      .at(-1) === item,
  );
  return item;
}
export function proposeTest(
  input: Design,
  source: "synthetic" | "recorded",
  units: string,
  reference: string,
  samples: number[],
) {
  const recipe = readDesign(JSON.stringify(input));
  requireValue(source === "synthetic" || source === "recorded");
  prose(units, 40);
  prose(reference, 120);
  const warmup = recipe.transform === transforms[0] ? 0 : recipe.span;
  requireValue(
    Array.isArray(samples) &&
      samples.length >= Math.max(6, warmup + recipe.persistence) &&
      samples.length <= 512 &&
      Array.from(samples).every(bound),
  );
  const body = {
    schema: "rain-detector-test/v1",
    recipe,
    source,
    reference,
    units,
    samples: [...samples],
    authorizes_execution: false,
  };
  return { ...body, digest: sha256Json(body) };
}
export type TestPlan = ReturnType<typeof proposeTest>;
export function testDetector(plan: TestPlan, prefix: string, reviewed: boolean) {
  const { recipe, source, units, reference, samples } = plan;
  const checked = proposeTest(recipe, source, units, reference, samples);
  requireValue(
    sha256Json(checked) === sha256Json(plan) &&
      reviewed === true &&
      prefix === checked.digest.slice(0, 8),
  );
  const trace: { sample: number; value: number | null; active: boolean }[] = [];
  const onsets: number[] = [];
  let count = 0;
  for (const [i, reading] of samples.entries()) {
    let value: number | null = reading;
    if (recipe.transform !== transforms[0]) {
      const prior = samples.slice(Math.max(0, i - recipe.span), i);
      value =
        prior.length === recipe.span
          ? reading - prior.reduce((sum, v) => sum + v, 0) / recipe.span
          : null;
    }
    count = value !== null && Math.abs(value) >= recipe.threshold ? count + 1 : 0;
    if (count === recipe.persistence) onsets.push(i + 1);
    trace.push({ sample: i + 1, value, active: count >= recipe.persistence });
  }
  const body = {
    schema: "rain-prototype-trace/v1",
    plan: checked,
    approval: {
      reviewedDigest: checked.digest,
      role: "operator",
      identity_verified: false,
    },
    trace,
    onsets,
    authorizes_execution: false,
    scientificEvidence: false,
  };
  return { ...body, digest: sha256Json(body) };
}
