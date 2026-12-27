import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CreativeExhibition from "./CreativeExhibition";
import {
  bits,
  cells,
  encode,
  fourth,
  infer,
  peers,
  poem,
  reconstruct,
  seed,
} from "./memoryRegister";

const decoder = readFileSync(
  new URL("../../../docs/media/rain-lab-creative/decoder.md", import.meta.url),
  "utf8",
);
const board = encode();

describe("The Memory Register", () => {
  it("reproduces the source poem and all four printed fields in reading order", () => {
    expect(decoder).toContain("\n" + poem.join("\n") + "\n\n");
    const printed = [...decoder.matchAll(/^`{3}text\n([01 \n]+)`{3}/gm)].flatMap(
      (match) => match[1]!.trim().split(/\s+/),
    );
    expect(printed).toHaveLength(64);
    expect(board.map((v) => bits(v!))).toEqual(printed);
    expect(cells.filter((i) => seed(i))).toHaveLength(27);
    expect(cells.flatMap((i) => seed(i)?.word ?? [])).toEqual(
      poem.join(" ").match(/[a-z]+/gi),
    );
    expect(fourth.every((i) => seed(i) === null)).toBe(true);
  });

  it("checks 48 unique lines and all 192 one-mark recoveries", () => {
    const lines = new Set<string>();
    for (const axis of ["Row", "Column", "Layer"] as const) {
      for (const i of cells) {
        const line = [...peers(i, axis), i].sort((a, b) => a - b);
        expect(new Set(line).size).toBe(4);
        expect(line.reduce((xor, j) => xor ^ board[j]!, 0)).toBe(0);
        lines.add(line.join());
        const masked = board.slice();
        masked[i] = null;
        expect(reconstruct(masked, [i], axis)).toEqual(board);
        expect(masked[i]).toBeNull();
      }
    }
    expect(lines.size).toBe(48);
  });

  it("requires three neighbours on the chosen line and never looks up a missing answer", () => {
    const masked = board.slice();
    masked[0] = masked[1] = null;
    expect(reconstruct(masked, [0], "Row")).toBeNull();
    expect(infer(masked, 0, "Column")).toBe(0);
    masked[4] = masked[4]! ^ 1;
    expect(infer(masked, 0, "Column")).toBe(1);
  });

  it("restores the fourth field atomically, including zeros", () => {
    const masked = board.map((v, i) => (i >= 48 ? null : v));
    expect(reconstruct(masked, fourth, "Layer")).toEqual(board);
    masked[31] = null;
    expect(reconstruct(masked, fourth, "Layer")).toBeNull();
    expect(masked.slice(48)).toEqual(Array(16).fill(null));
  });

  it("credits the external collaboration and keeps the exhibit independent of session data", () => {
    const html = renderToStaticMarkup(createElement(CreativeExhibition));
    expect(html).toContain("External exhibition");
    expect(html).toContain("Christopher Woodyard");
    expect(html).toContain("docs/media/rain-lab-creative/README.md");
    expect(html).toContain("verify-memory-register.py");
    expect(html).toContain("Neither work is a live model output or scientific evidence");
    for (const name of ["CreativeExhibition.tsx", "memoryRegister.ts"]) {
      const code = readFileSync(new URL(name, import.meta.url), "utf8");
      expect(code).not.toMatch(
        /studioProtocol|localStorage|sessionStorage|indexedDB|sendBeacon|fetch\(|\/api\/rain/,
      );
    }
  });
});
