import { describe, expect, it } from "vitest";
import { exitRecords, EXIT } from "./echo-exit-figure";
import { guideArchive, uniqueSamples } from "./guide-archive";
import { closeThrough, lookup, project, samplesCsv, trace } from "../src/guide/track";

const record = guideArchive();
const { samples, exit, gap, detail, overview } = record;

describe("ECHO field guide", () => {
  it("keeps exactly the observed ticks through the first new meal, plus the checkpoint", () => {
    const { minutes, fives } = exitRecords();
    const firstMeal = minutes.find((s) => s.meals > minutes[0]!.meals)!;
    const ticks = [
      ...new Set(
        [...minutes, ...fives, EXIT]
          .map((s) => s.tick)
          .filter((t) => t <= firstMeal.tick),
      ),
    ].sort((a, b) => a - b);
    expect(samples.map((s) => s.tick)).toEqual(ticks);
    expect(samples.at(-1)).toMatchObject({ ...firstMeal, source: "journal" });
    expect(samples[exit]).toEqual({
      ...EXIT,
      source: "checkpoint",
      utc: null,
      mode: null,
      meals: null,
    });
    expect(samples).toHaveLength(577);
    for (const s of samples) {
      if (s.source === "checkpoint") continue;
      const source = s.source === "journal" ? minutes : fives;
      expect(s).toMatchObject(source.find((v) => v.tick === s.tick)!);
    }
  });
  it("refuses duplicate ticks with conflicting states", () => {
    const f = exitRecords().fives[0]!;
    expect(() =>
      uniqueSamples({ minutes: [], fives: [f, { ...f, x: f.x + 1 }] }),
    ).toThrow("Conflicting");
  });
  it("breaks the trace and flags the CSV at the exact gap, with unknowns left empty", () => {
    expect(samples[gap - 1]!.utc).toBe("2026-11-04T12:19:29Z");
    expect(samples[gap]!.utc).toBe("2026-11-04T14:30:34Z");
    const path = trace(record, overview);
    expect(path.flatMap((command, i) => (command.startsWith("M") ? [i] : []))).toEqual([
      0,
      gap,
    ]);
    const rows = samplesCsv(record).trim().split("\r\n").slice(1);
    expect(rows).toHaveLength(samples.length);
    expect(rows[exit]).toBe(`${EXIT.tick},checkpoint,,${EXIT.x},${EXIT.z},,,false`);
    expect(rows.filter((r) => r.endsWith(",true"))).toEqual([rows[gap]]);
  });
  it("keeps every marker on the plate and restores only exact links", () => {
    const through = closeThrough(record);
    expect(through).toBeGreaterThanOrEqual(exit);
    expect(through).toBeLessThan(gap);
    samples.forEach((s, i) => {
      const { x, y } = project(i <= through ? detail : overview, s);
      expect(x >= 19 && x <= 581 && y >= 19 && y <= 461).toBe(true);
      expect(lookup(record, s.tick)).toBe(i);
    });
    for (const t of [undefined, Infinity, -1, EXIT.tick + 1, samples[gap]!.tick - 1])
      expect(lookup(record, t)).toBe(samples.length - 1);
  });
});
