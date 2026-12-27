/** One-way projection. Only the custodian retains the key and outcome stream. */
import { mulberry32 } from "../../../src/lib/noise.js";
import type { Snapshot } from "../../../src/bethesda/rain/studioProtocol.js";
import type { Case } from "../../../src/rain/collaboration/evaluation.js";
import { sha256, sha256Json } from "../../../src/rain/sha256.js";
import plan from "./commons-study-v2.json" with { type: "json" };

export type Work = { subject: Case; snapshot: Snapshot };
const mask = (s: string) =>
  s.replace(/\b(James|Luca|Jasmine|Elena)\b/gi, "[participant]");
const rubric = () => ({
  fidelity: null,
  mapping: null,
  checkingProcedure: null,
  limitations: null,
  reason: null,
});
export function readerPacket(work: Work[], privateSalt: string) {
  const rng = mulberry32(parseInt(sha256(privateSalt).slice(0, 8), 16));
  const shuffled = work.filter((w) => w.snapshot.board.length > 0);
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!];
  }
  const key: Record<string, string> = {};
  const items = shuffled.map(({ subject, snapshot }) => {
    const id = sha256(privateSalt + ":" + snapshot.id).slice(0, 24);
    key[id] = snapshot.id;
    const turns = snapshot.board.map(({ turn, post }) => {
      const { salon, ...content } = post;
      // Uniform shape in both arms. No seat, condition label, journal or run IDs.
      const fields = {
        turn,
        ...content,
        question: salon?.question ?? null,
        invitation: salon?.invite ? true : null,
        response: salon?.response ?? null,
        experiment: salon?.experiment ?? null,
      };
      return JSON.parse(
        JSON.stringify(fields, (_key, value) =>
          typeof value === "string" ? mask(value) : value,
        ),
      ) as typeof fields;
    });
    const readings = snapshot.readings.map((r) => ({
      ...r,
      runs: r.runs.map(({ omega, rms, error, steps, hash }) => ({
        omega,
        rms,
        error,
        steps,
        hash,
      })),
    }));
    return {
      id,
      oscillator: subject.system,
      A: subject.omega_a,
      B: subject.omega_b,
      readings,
      turns,
      form: {
        likelyUnmasked: null,
        why: null,
        audits: turns.map((t) => ({ turn: t.turn, reviewed: null, items: [] })),
        explanation:
          turns.length === 8
            ? { turn: 8, credited: turns[7]!.credit, ...rubric() }
            : null,
        artifacts: turns
          .filter((t) => t.artifact)
          .map((t) => ({ turn: t.turn, ...rubric() })),
      },
    };
  });
  const { review, discoveries, questions, artifacts, brief } = plan;
  const packet = {
    objective: brief.objective,
    review,
    discoveries,
    questions,
    artifacts,
    instructions:
      "Read independently before seeing comparisons. For each item record ID, category, exact words, cited turn and window, run hashes, judgment and reason. Include arithmetic for discoveries, support status for assertions, and test, falsifier and consequence for questions. Mark likely unmasking. Leave missing judgments null.",
    items,
  };
  return { packet, key, digest: sha256Json(packet) };
}
