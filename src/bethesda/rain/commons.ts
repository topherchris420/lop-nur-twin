/** The companion is a new reading of a sealed demonstration. It is never
 * appended to the historical journal or admitted as an observation. */
import episode from "../../../docs/benchmarks/rain-collaboration/episode-assumption-v1.json" with { type: "json" };
import evidence from "../../../docs/benchmarks/rain-collaboration/evidence-E-assumption-v1.json" with { type: "json" };
import { sha256Json } from "../../rain/sha256.js";
import { verifyChain, type Snapshot, type Turn } from "./studioProtocol";
import type { Perspective } from "../../rain/meeting/perspectives";

export { episode, evidence };
type Systems = typeof episode.held_out;
const { sha256, ...body } = evidence;
// The evidence seal covers the run digests. Pin the displayed inputs and grid
// winners as well, including fields outside the journal in Demonstration B.
export function archiveIntact(record: typeof episode) {
  return (
    // Pin the entire public exhibit including speaker mappings and provenance.
    sha256Json(record) ===
      "30e36bc34f3152e53df563a24514a0b8ee9def055f01d0211c1f5ea8e47a01ea" &&
    sha256 === record.evidence_sha256 &&
    sha256Json(body) === sha256 &&
    verifyChain(record.journal, evidence.provenance.journal_head_sha256) &&
    sha256Json(record.held_out) ===
      "81805cb234306c630b2700c12dcf47232266e37aa3a37d8f512d315442ba2a44" &&
    sha256Json(record.held_out.map((h) => h.run_digests)) ===
      evidence.runs.find((r) => r.measurements.corrected_within_step !== undefined)
        ?.record_sha256
  );
}
export const intact = archiveIntact(episode);
export const registered = 0.0201;
export function inspectPeaks(rows: Systems, tolerance: number) {
  const cases = rows.map(({ oscillator, u_template, u_long, u_corrected }) => {
    const { damping: b, mass: m, stiffness: k } = oscillator;
    // Independent algebraic check, not another integrator or a new experiment.
    const predicted = Math.sqrt(Math.max(0, 1 - (b * b) / (2 * m * k)));
    return {
      predicted,
      short: u_template,
      long: u_long,
      matches: Math.abs(predicted - u_corrected) < 1e-12,
      // Grid winners are hundredths, the slider resolves ten-thousandths.
      // Avoid rounding a one-step tie up to a miss in binary floating point.
      miss:
        Math.round(10000 * Math.abs(u_template - u_long)) > Math.round(10000 * tolerance),
      within: Math.abs(predicted - u_long) <= tolerance,
    };
  });
  return {
    cases,
    misses: cases.filter((c) => c.miss).length,
    hits: cases.filter((c) => c.within).length,
  };
}
export const drives = evidence.runs.filter((r) => r.measurements.duration_s === 40);
export const fast = drives[0]!.measurements.omega_rad_s!;
export const slow = drives[1]!.measurements.omega_rad_s!;

/** Equal-radius vectors from the archived angular frequencies. The radius
 * has no displacement units. Nothing in this drawing is a measured trajectory. */
export function exposure(seconds: number, a = fast, b = slow, xy = false) {
  const points = Math.ceil(seconds * 14);
  const path = Array.from({ length: points + 1 }, (_, i) => {
    const t = (seconds * i) / points;
    const x =
      200 + (xy ? 145 * Math.cos(a * t) : 86 * (Math.cos(a * t) + Math.cos(b * t)));
    const y =
      190 - (xy ? 145 * Math.cos(b * t) : 86 * (Math.sin(a * t) + Math.sin(b * t)));
    return (i ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
  }).join("");
  return { path, phase: (a - b) * seconds };
}

function entry(
  turn: number,
  name: Perspective,
  post: Partial<Turn["post"]> & { text: string },
): Turn {
  return {
    turn,
    name,
    post: {
      move: "note",
      reply: null,
      cite: "long",
      decision: "inconclusive",
      credit: null,
      artifact: null,
      ...post,
    },
  };
}
export const companion: Turn[] = [
  entry(1, "James", {
    move: "question",
    cite: "short",
    text: "A microphone opens as the note begins. Ten seconds later it closes. Did it measure the note, or the way it arrived?",
    salon: {
      question: "Can a short exposure move the apparent peak?",
      invite: "Luca",
      response: null,
      experiment: null,
    },
  }),
  entry(2, "Luca", {
    reply: 1,
    text: "Give each drive a pen. Let the pens turn at their own rates, add their positions and keep the paper still. The gap between the rates will draw itself.",
    salon: {
      question: null,
      invite: "Jasmine",
      response: { turn: 1, choice: "accept" },
      experiment: null,
    },
    artifact: { kind: "sketch", text: "Two pens, one trace", ratio: null },
  }),
  entry(3, "Jasmine", {
    move: "disagree",
    reply: 2,
    credit: 2,
    text: "Those pens have no mass and no drag. The drawing hides exactly what could make the first ten seconds misleading. Hold the drive frequencies fixed and change the window.",
    salon: {
      question: "What changes if we throw away the attack?",
      invite: "Elena",
      response: { turn: 2, choice: "decline" },
      experiment: {
        test: "Compare equal-length windows at start-up and after eight decay times on the same drive grid.",
        falsifier:
          "If every peak stays on the same grid point, the delay did not shift a peak at this resolution.",
      },
    },
  }),
  entry(4, "Elena", {
    reply: 3,
    text: "Both windows start with the attack. They differ in length and sampling. The twelve peak predictions can be checked, but these records can’t isolate the attack.",
    salon: {
      question: "How fine must the grid be to distinguish two explanations?",
      invite: null,
      response: { turn: 3, choice: "accept" },
      experiment: null,
    },
    artifact: {
      kind: "poem",
      text: "A ruler laid across a wave\nkeeps only the marks\nthat happen to touch it.",
      ratio: null,
    },
  }),
];
export type Note = {
  seat: Perspective;
  source: string;
  text: string;
  citation?: { seq: number; sha256: string };
};
export const sourceOf = (s?: Snapshot) =>
  !s
    ? "Scripted companion"
    : /fixture|test-local/i.test(s.model)
      ? "Transport fixture"
      : "Live model";
export const material = (turn: Turn, s?: Snapshot) =>
  s
    ? s.readings.find((r) => r.window === turn.post.cite)
    : turn.turn === 1
      ? evidence.runs.filter((r) => r.measurements.duration_s === 10)
      : turn.turn === 4
        ? evidence.runs.filter((r) => r.measurements.corrected_within_step !== undefined)
        : drives;
export function invitation(board: Turn[], turn: Turn) {
  const answer = board.find((t) => t.post.salon?.response?.turn === turn.turn);
  return answer
    ? answer.post.salon?.response?.choice === "accept"
      ? "accepted"
      : "declined"
    : "unanswered";
}
