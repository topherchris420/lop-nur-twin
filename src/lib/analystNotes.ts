import { getEvidenceForSubject } from "@/lib/evidence";

/**
 * The analyst notes behind a set of subjects, each written once and numbered.
 *
 * A note describes a method, so many subjects share one: the 45 structures
 * have six between them, and a subject with two records often carries the same
 * note on both. Printed in full on every row they were most of the table's
 * height, and a screen reader read one paragraph 23 times. The table refers to
 * them by number instead, as a printed table does with footnotes.
 */
export interface AnalystNote {
  /** Counted from 1, in the order the subjects first need them. */
  number: number;
  /** What the note says, then its `Method:` and `Uncertainty:` parts if it has them. */
  parts: readonly string[];
  /** Every subject the note is about, in the order given. */
  subjectIds: readonly string[];
}

export function numberAnalystNotes(subjectIds: readonly string[]): AnalystNote[] {
  const subjectsByNote = new Map<string, string[]>();
  for (const subjectId of subjectIds) {
    const notes = getEvidenceForSubject(subjectId).flatMap(
      (record) => record.analystNotes ?? [],
    );
    for (const note of new Set(notes)) {
      const subjects = subjectsByNote.get(note);
      if (subjects === undefined) subjectsByNote.set(note, [subjectId]);
      else subjects.push(subjectId);
    }
  }
  return [...subjectsByNote].map(([note, subjects], index) => ({
    number: index + 1,
    parts: note.split(/\s+(?=(?:Method|Uncertainty): )/),
    subjectIds: subjects,
  }));
}
