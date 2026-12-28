/** Editorial comparisons. No dependency, scientific standing or permission follows a link. */
import { fields, prose, readingFor, requireValue } from "../../rain/curiosity/protocol";
import { isPerspective, type Perspective } from "../../rain/meeting/perspectives";
import { canonicalJson, sha256Json } from "../../rain/sha256";
import sources from "./exchangeSources.json" with { type: "json" };

export { sources };
export type SourceId = keyof typeof sources;
export const sourceIds = Object.keys(sources) as SourceId[];
export const projects = [...new Set(sourceIds.map((id) => sources[id].project))].sort();
export type Question = {
  title: string;
  question: string;
  gap: string;
  citations: SourceId[];
  reading: string | null;
};
export const questions: Question[] = [
  {
    title: "A chord in a picture",
    question: "If the picture stays the same, what happens to the music?",
    gap: "Vanta can lose a chord when a file loses its note record. DNA Music can illuminate a word without encoding its spelling. Which parts of the original could a stranger reconstruct from each work?",
    citations: ["vanta-chord", "stitches", "symbols"],
    reading: "profile",
  },
  {
    title: "Whose clock moved?",
    question: "When two signals slip apart, did the system change or did a clock jump?",
    gap: "A clock jump can hide between windows. Even with synchronized clocks, a shared input can trigger a delay alarm. What independent timing record could distinguish these explanations?",
    citations: ["drr-delay", "clock-jumps", "drr-pilot"],
    reading: "delay",
  },
  {
    title: "A simpler flood map",
    question: "When should a simpler map guide the next site visit?",
    gap: "Elevation ranked one storm’s reports better than the routing model. The DRR comparison also changed with the kind of disturbance. Which baseline and local observations would make the map useful on another block?",
    citations: ["flood-holdout", "site-brief", "drr-pilot"],
    reading: "gates",
  },
  {
    title: "The cost of caution",
    question: "Which mistakes disappear when a score stays the same?",
    gap: "A filter can discard a useful answer. A wider interval can hide a poor forecast. What should a reviewer see alongside a total to tell who gains and who loses?",
    citations: ["atlas-pair", "screen", "forecast"],
    reading: "miss",
  },
  {
    title: "A receipt for a failure",
    question: "How much can a reviewer infer from a perfectly reproduced receipt?",
    gap: "A receipt can travel intact while the underlying review still fails. Which original records and decision rules would let another reader explain the failure?",
    citations: ["james-transfer", "james-gaps", "clock-replay", "atlas-hold"],
    reading: "rebuild",
  },
  {
    title: "The same drive twice",
    question:
      "If a replay looks different, did the route change or only the frames we saw?",
    gap: "Vanta shows how identical images can hide different records. Pine Gap separates simulation ticks from rendering. Which timestamps and state samples would distinguish a skipped frame from a changed trajectory?",
    citations: ["joyride-clock", "replay-drift", "clock-jumps", "vanta-chord"],
    reading: null,
  },
];

export const prompts: Record<Perspective, string> = {
  James: "What connection would explain these records?",
  Jasmine: "What measurement or missing file would you need?",
  Luca: "Where would the comparison stop working?",
  Elena: "Could different inputs leave the same trace?",
};
export const moves = [
  "Connection",
  "Objection",
  "Missing evidence",
  "Follow-up",
] as const;
export type Comment = {
  lens: Perspective;
  move: (typeof moves)[number];
  citation: SourceId;
  text: string;
};
export type Discussion = { topic: Question; notes: Comment[] };
export const maxNotes = 24;
export const maxBytes = 131072;
export const maxThreads = 24;
export const projectNames = (q: Question) => [
  ...new Set(q.citations.map((id) => sources[id].project)),
];
export function locationFor(id: SourceId) {
  const s = sources[id];
  return (
    "https://github.com/topherchris420/" +
    s.repo +
    "/blob/" +
    s.commit +
    "/" +
    s.path +
    "#L" +
    s.start +
    "-L" +
    s.end
  );
}
export function related(q: Question, others: Question[]) {
  return others
    .flatMap((other, index) => {
      if (q === other) return [];
      const shared = other.citations.filter((id) => q.citations.includes(id));
      const projects = projectNames(other).filter((name) =>
        projectNames(q).includes(name),
      );
      return projects.length ? [{ index, shared, projects }] : [];
    })
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length || b.projects.length - a.projects.length,
    );
}

function validateTopic(q: Question) {
  fields(q, ["title", "question", "gap", "citations", "reading"]);
  prose(q.title, 72);
  prose(q.question, 480);
  prose(q.gap, 600);
  requireValue(
    Array.isArray(q.citations) &&
      q.citations.length <= 8 &&
      q.citations.every((id) => typeof id === "string" && Object.hasOwn(sources, id)) &&
      new Set(q.citations).size === q.citations.length,
    "Choose up to eight distinct passages.",
  );
  requireValue(
    projectNames(q).length >= 2,
    "Choose passages from at least two projects.",
  );
  requireValue(q.reading === null || typeof q.reading === "string");
  return readingFor(q.reading);
}

/** Rebuild every public passage and graph link locally, never from a reader's attachment. */
export function packet(d: Discussion) {
  fields(d, ["topic", "notes"]);
  const reading = validateTopic(d.topic);
  requireValue(Array.isArray(d.notes) && d.notes.length <= maxNotes);
  for (const note of d.notes) {
    fields(note, ["lens", "move", "citation", "text"]);
    requireValue(
      isPerspective(note.lens) &&
        moves.includes(note.move) &&
        d.topic.citations.includes(note.citation),
    );
    prose(note.text, 800);
  }
  const body = {
    schema: "rain-exchange/v1",
    authorizes_execution: false,
    scientificEvidence: false,
    status: "Open question",
    discussion: d,
    passages: d.topic.citations.map((id) => ({
      id,
      ...sources[id],
      url: locationFor(id),
    })),
    observatory: reading,
  };
  return { ...body, digest: sha256Json(body) };
}
export function readPacket(text: string): Discussion {
  requireValue(
    text.length <= maxBytes && new TextEncoder().encode(text).length <= maxBytes,
    "File exceeds 128 KiB.",
  );
  const input = JSON.parse(text) as unknown;
  fields(input, [
    "schema",
    "authorizes_execution",
    "scientificEvidence",
    "status",
    "discussion",
    "passages",
    "observatory",
    "digest",
  ]);
  // The type assertion crosses only into the closed-field validator above.
  const expected = packet(input.discussion as Discussion);
  requireValue(
    canonicalJson(input) === canonicalJson(expected),
    "This file differs from the local sources or its recorded digest.",
  );
  return expected.discussion;
}
