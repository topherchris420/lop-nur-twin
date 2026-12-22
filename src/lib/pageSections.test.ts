import { describe, expect, it } from "vitest";
import { currentSection } from "./pageSections";

const at = (...tops: number[]) => tops.map((top, index) => ({ id: `s${index}`, top }));

describe("currentSection", () => {
  it("is the last heading to have passed the reading line", () => {
    expect(currentSection(at(-900, 100, 700), { line: 200, atEnd: false })).toBe("s1");
  });

  it("counts a heading that has just been jumped to", () => {
    expect(currentSection(at(-900, 200, 700), { line: 200, atEnd: false })).toBe("s1");
  });

  it("is nothing while the introduction is on screen", () => {
    expect(currentSection(at(400, 900), { line: 200, atEnd: false })).toBeUndefined();
  });

  it("is the last section at the end of the page, however short", () => {
    expect(currentSection(at(-900, 100, 700), { line: 200, atEnd: true })).toBe("s2");
  });

  it("has no answer for a page with no sections", () => {
    expect(currentSection([], { line: 200, atEnd: true })).toBeUndefined();
  });
});
