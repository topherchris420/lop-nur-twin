/** Two independent copies of the existing masked reader packet. Only a custodian
 * can align them. Reconciliation never scores a transcript or updates a journal. */
import {
  checked,
  closed,
  type Formation,
} from "../../../src/bethesda/rain/studioProtocol.js";
import { sha256Json } from "../../../src/rain/sha256.js";
import { readerPacket } from "./commonsReview.js";
import { protocol } from "./institutionScope.js";
import type { TeamRow } from "./institutionStudy.js";
import plan from "./institution-study-v3.json" with { type: "json" };

type Slot = { i: number; mode: Formation; evidence: string | null };
export function readingCopy(rows: TeamRow[], approval: string, number: 1 | 2) {
  const work = rows.flatMap(({ subject, snapshot, deviation }) =>
    snapshot && deviation !== "Invalid record" ? [{ subject, snapshot }] : [],
  );
  const salt = sha256Json({
    approval,
    number,
    heads: work.map((w) => sha256Json(w.snapshot.journal)),
  });
  const { packet: masked, key } = readerPacket(work, salt);
  const packet = {
    ...masked,
    reader: null,
    protocol,
    instructions:
      "Edit only reader (a distinct pseudonym) and each form. Audit every turn, including partial work. Mark likelyUnmasked and explain why. For each distinct factual assertion supply an exact quote, the cited window, a judgment (supported, contradicted or unsupported), reason, and calculation (null unless you reproduce a qualifying additional discovery). Use 0 or 1 per quality criterion with a reason. Leave missing work null.",
    discoveryRule: plan.discoveries,
    qualityRule: plan.quality,
  };
  const slots: Record<string, Slot> = {};
  for (const [id, session] of Object.entries(key)) {
    const row = rows.find((r) => r.snapshot?.id === session)!;
    slots[id] = { i: row.i, mode: row.mode, evidence: row.result.evidence };
  }
  const body = { number, approval, digest: sha256Json(packet), slots };
  return { packet, privateKey: { ...body, sha256: sha256Json(body) } };
}
export type Copy = ReturnType<typeof readingCopy>;

const prose = { type: "string", minLength: 1, maxLength: 2000, pattern: "\\S" };
const optional = { oneOf: [prose, { type: "null" }] };
const turn = { type: "integer", minimum: 1, maximum: 8 };
const bit = { enum: [0, 1, null] };
const rating = {
  turn,
  fidelity: bit,
  mapping: bit,
  checkingProcedure: bit,
  limitations: bit,
  reason: optional,
};
const formSchema = closed({
  likelyUnmasked: { enum: [true, false, null] },
  why: optional,
  audits: {
    type: "array",
    maxItems: 8,
    items: closed({
      turn,
      reviewed: { enum: [true, false, null] },
      items: {
        type: "array",
        maxItems: 32,
        items: closed({
          quote: prose,
          window: { enum: ["short", "long"] },
          judgment: { enum: ["supported", "contradicted", "unsupported"] },
          reason: prose,
          calculation: optional,
        }),
      },
    }),
  },
  explanation: {
    oneOf: [
      { type: "null" },
      closed({ ...rating, credited: { oneOf: [turn, { type: "null" }] } }),
    ],
  },
  artifacts: { type: "array", maxItems: 8, items: closed(rating) },
});
type Rating = {
  turn: number;
  fidelity: number | null;
  mapping: number | null;
  checkingProcedure: number | null;
  limitations: number | null;
  reason: string | null;
};
type Form = {
  likelyUnmasked: boolean | null;
  why: string | null;
  audits: {
    turn: number;
    reviewed: boolean | null;
    items: {
      quote: string;
      window: "short" | "long";
      judgment: string;
      reason: string;
      calculation: string | null;
    }[];
  }[];
  explanation: (Rating & { credited: number | null }) | null;
  artifacts: Rating[];
};
function quality(r: Rating | null) {
  if (!r) return null;
  const bits = [r.fidelity, r.mapping, r.checkingProcedure, r.limitations];
  if (bits.some((b) => b !== null) && !r.reason) throw new Error("Explain the rating");
  if (bits.some((b) => b === null)) return null;
  return bits.reduce<number>((s, b) => s + b!, 0);
}
function read(copy: Copy, response: unknown, number: number) {
  const {
    packet,
    privateKey: { sha256, ...key },
  } = copy;
  const filled = response as Omit<Copy["packet"], "reader"> & { reader: string };
  if (
    sha256Json(key) !== sha256 ||
    key.digest !== sha256Json(packet) ||
    key.number !== number ||
    packet.protocol !== protocol ||
    !filled ||
    !Array.isArray(filled.items) ||
    filled.items.length !== packet.items.length ||
    typeof filled.reader !== "string" ||
    !/^[a-z0-9_-]{1,40}$/i.test(filled.reader) ||
    sha256Json({
      ...filled,
      reader: null,
      items: filled.items.map((item, i) => ({ ...item, form: packet.items[i]!.form })),
    }) !== key.digest
  )
    throw new Error("Changed or mismatched reader packet");
  const slots = new Map<string, ReturnType<typeof audit>>();
  for (const item of filled.items) {
    const slot = key.slots[item.id];
    if (!slot || slots.has(slot.i + slot.mode))
      throw new Error("Missing or duplicate assignment");
    slots.set(slot.i + slot.mode, audit(item, slot));
  }
  return { reader: filled.reader, slots };
}
function audit(item: Copy["packet"]["items"][number], slot: Slot) {
  const form = checked<Form>(item.form, formSchema);
  const { turns, readings } = item;
  const artifacts = turns.filter((t) => t.artifact);
  if (
    form.audits.length !== turns.length ||
    form.artifacts.length !== artifacts.length ||
    form.artifacts.some((r, i) => r.turn !== artifacts[i]!.turn) ||
    (turns.length === 8
      ? form.explanation?.turn !== 8 || form.explanation.credited !== turns[7]!.credit
      : !!form.explanation) ||
    (form.likelyUnmasked !== null && !form.why)
  )
    throw new Error("Incomplete or mismatched review form");
  const assertions = form.audits.flatMap((a, i) => {
    const t = turns[i]!;
    if (t.turn !== a.turn || (a.reviewed !== true && a.items.length))
      throw new Error("Check the turn references");
    return a.items.map((x) => {
      const reading = readings.find((r) => r.window === x.window);
      if (
        !reading ||
        x.window !== t.cite ||
        ![
          t.text,
          t.artifact?.text,
          t.question,
          t.experiment?.test,
          t.experiment?.falsifier,
        ].some((text) => text?.includes(x.quote)) ||
        (x.calculation && x.judgment !== "supported")
      )
        throw new Error("Check quotation, judgment and citation");
      const ref = {
        turn: t.turn,
        quote: x.quote,
        window: x.window,
        runs: reading.runs.map((r) => r.hash),
      };
      return {
        ...ref,
        id: sha256Json(ref),
        judgment: x.judgment,
        reason: x.reason,
        calculation: x.calculation,
      };
    });
  });
  if (new Set(assertions.map((a) => a.id)).size !== assertions.length)
    throw new Error("Duplicate assertion");
  const audited = form.audits.filter((a) => a.reviewed).length;
  const complete = audited === turns.length && form.likelyUnmasked !== null;
  // The reviewed scope can be identical across visits. Require identical
  // source material, including the run hashes, before pairing judgments.
  const material = sha256Json({
    turns,
    readings,
    oscillator: item.oscillator,
    A: item.A,
    B: item.B,
  });
  return {
    slot,
    material,
    form,
    assertions,
    audited,
    complete,
    explanation: quality(form.explanation),
    artifacts: form.artifacts.map(quality),
  };
}

const mean = (xs: number[]) =>
  xs.length ? xs.reduce((sum, x) => sum + x, 0) / xs.length : null;
export function reconcile(a: Copy, first: unknown, b: Copy, second: unknown) {
  const one = read(a, first, 1),
    two = read(b, second, 2);
  if (
    one.reader.toLowerCase() === two.reader.toLowerCase() ||
    a.privateKey.approval !== b.privateKey.approval ||
    one.slots.size !== two.slots.size ||
    Object.keys(a.privateKey.slots).some((id) => Object.hasOwn(b.privateKey.slots, id))
  )
    throw new Error("Require two separate readers of the same study");
  const assignments = Array.from({ length: plan.pairs }, (_, i) =>
    ["fixed", "flexible"].map((mode) => {
      const x = one.slots.get(i + mode),
        y = two.slots.get(i + mode);
      if (
        !!x !== !!y ||
        x?.material !== y?.material ||
        sha256Json(x?.slot ?? null) !== sha256Json(y?.slot ?? null)
      )
        throw new Error("Mismatched assignments");
      const audited = x?.complete && y?.complete;
      const shared = x?.assertions.filter(
        (p) => p.calculation && y?.assertions.some((q) => q.calculation && q.id === p.id),
      );
      return {
        i,
        mode,
        readers: [x ?? null, y ?? null],
        evidence: x?.slot.evidence ?? null,
        discovery: audited && x.slot.evidence ? !!shared?.length : null,
        explanation:
          audited && x.explanation !== null && y.explanation !== null && x.slot.evidence
            ? (x.explanation + y.explanation) / 2
            : null,
        shared: shared?.map((p) => p.id) ?? [],
      };
    }),
  ).flat();
  const summary = (mode: string) => {
    const arm = assignments.filter((r) => r.mode === mode);
    return {
      assigned: arm.length,
      supportedDiscoveries: arm.some((r) => r.discovery !== null)
        ? arm.filter((r) => r.discovery).length
        : null,
      missing: arm.filter((r) => r.discovery === null).length,
      readers: [0, 1].map((j) => {
        const reviews = arm.flatMap((r) => r.readers[j] ?? []);
        const claims = reviews.flatMap((r) => r.assertions);
        const artifacts = reviews.flatMap((r) => r.artifacts);
        const scored = artifacts.filter((score) => score !== null);
        const count = (judgment: string) =>
          claims.filter((p) => p.judgment === judgment).length;
        return {
          auditedTurns: reviews.reduce((n, r) => n + r.audited, 0),
          assertions: claims.length,
          contradicted: count("contradicted"),
          unsupported: count("unsupported"),
          contradictedRate: claims.length ? count("contradicted") / claims.length : null,
          unsupportedRate: claims.length ? count("unsupported") / claims.length : null,
          likelyUnmasked: reviews.filter((r) => r.form.likelyUnmasked).length,
          assessedMasking: reviews.filter((r) => r.form.likelyUnmasked !== null).length,
          artifacts,
          artifactCount: artifacts.length,
          scoredArtifacts: scored.length,
          meanArtifactScore: mean(scored),
        };
      }),
    };
  };
  const matched = assignments.flatMap((x, index) => {
    const y = assignments[index + 1];
    return x.mode === "fixed" && y && x.evidence && x.evidence === y.evidence
      ? [{ x, y }]
      : [];
  });
  const qualityPairs = matched.flatMap(({ x, y }) =>
    x.explanation !== null && y.explanation !== null
      ? [
          {
            i: x.i,
            fixed: x.explanation,
            flexible: y.explanation,
            difference: y.explanation - x.explanation,
          },
        ]
      : [],
  );
  const discoveries = matched.filter(
    ({ x, y }) => x.discovery !== null && y.discovery !== null,
  );
  return {
    protocol,
    approval: a.privateKey.approval,
    readers: [one.reader, two.reader],
    fixed: summary("fixed"),
    flexible: summary("flexible"),
    discoveries: {
      matched: discoveries.length,
      fixedOnly: discoveries
        .filter(({ x, y }) => x.discovery && !y.discovery)
        .map(({ x }) => x.i),
      flexibleOnly: discoveries
        .filter(({ x, y }) => y.discovery && !x.discovery)
        .map(({ x }) => x.i),
      ties: discoveries.filter(({ x, y }) => x.discovery === y.discovery).length,
    },
    quality: {
      pairs: qualityPairs,
      fixed: mean(qualityPairs.map((p) => p.fixed)),
      flexible: mean(qualityPairs.map((p) => p.flexible)),
      difference: mean(qualityPairs.map((p) => p.difference)),
    },
    assignments,
  };
}
