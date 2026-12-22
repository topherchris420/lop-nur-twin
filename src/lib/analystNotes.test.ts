import { describe, expect, it } from "vitest";
import { getEvidenceForSubject } from "./evidence";
import { STRUCTURES } from "./layout";
import { numberAnalystNotes } from "./analystNotes";

const IDS = STRUCTURES.map((structure) => structure.id);
const NOTES = numberAnalystNotes(IDS);

describe("numberAnalystNotes", () => {
  it("loses no note the ledger holds, and says none twice", () => {
    const inLedger = new Set(
      IDS.flatMap((id) =>
        getEvidenceForSubject(id).flatMap((record) => record.analystNotes ?? []),
      ),
    );
    const numbered = NOTES.map((note) => note.parts.join(" "));
    expect(new Set(numbered)).toEqual(inLedger);
    expect(numbered).toHaveLength(inLedger.size);
  });

  it("numbers from one, in the order the subjects first need them", () => {
    expect(NOTES.map((note) => note.number)).toEqual(NOTES.map((_, index) => index + 1));
    const firstUse = NOTES.map((note) => IDS.indexOf(note.subjectIds[0] ?? ""));
    expect(firstUse).toEqual([...firstUse].sort((a, b) => a - b));
  });

  it("lists a subject once for a note that two of its records share", () => {
    const shared = IDS.find((id) => {
      const notes = getEvidenceForSubject(id).map((record) => record.analystNotes);
      return notes.length === 2 && notes[0] !== undefined && notes[0] === notes[1];
    });
    // If this stops holding, the ledger changed and the case needs another example.
    expect(shared).toBeDefined();
    const uses = NOTES.flatMap((note) => note.subjectIds).filter((id) => id === shared);
    expect(uses).toHaveLength(1);
  });

  it("sets a note's method and uncertainty apart from what it says", () => {
    for (const note of NOTES) {
      expect(note.parts[0]).not.toMatch(/^(Method|Uncertainty):/);
      expect(note.parts.slice(1).map((part) => part.split(":")[0])).toEqual([
        "Method",
        "Uncertainty",
      ]);
    }
  });

  it("has nothing to say about a subject with no records", () => {
    expect(numberAnalystNotes(["no-such-subject"])).toEqual([]);
  });
});
