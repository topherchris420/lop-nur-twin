import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CuriosityArtifact } from "../../bethesda/rain/CuriosityArtifact";
import { parseArtifact } from "./artifact";

const note = { kind: "text", title: "Example", method: "Verse", text: "A\n  B" };
const stroke = [
  [0, 0],
  [100, 100],
];
const sketch = { kind: "sketch", title: "Trace", strokes: [stroke] };
const diagram = { ...sketch, kind: "diagram", labels: [[30, 30, "x = y"]] };
const sound = {
  kind: "sound",
  title: "Pulse",
  tones: [
    [80, 50],
    [1200, 500],
  ],
};

function render(raw: unknown) {
  return renderToStaticMarkup(
    createElement(CuriosityArtifact, { artifact: parseArtifact(raw) }),
  );
}
function refuse(...inputs: unknown[]) {
  for (const input of inputs) expect(() => parseArtifact(input)).toThrow(/artifact/);
}

describe("Curiosity workbench", () => {
  it("keeps an independent copy of every nested row and preserves whitespace", () => {
    for (const example of [note, sketch, diagram, sound]) {
      const copy = parseArtifact(example);
      expect(copy).toEqual(example);
      expect(parseArtifact(JSON.parse(JSON.stringify(copy)))).toEqual(example);
    }
    const raw = {
      ...diagram,
      strokes: [
        [
          [10, 20],
          [90, 80],
        ],
      ],
      labels: [[30, 20, "A"]],
    };
    const copy = parseArtifact(raw);
    raw.strokes[0]![1]![1] = 0;
    raw.labels[0]![2] = "B";
    expect(copy).toMatchObject({
      strokes: [
        [
          [10, 20],
          [90, 80],
        ],
      ],
      labels: [[30, 20, "A"]],
    });
    expect(render(note)).toContain("A\n  B");
    expect(render({ ...note, method: "Construction notes" })).toContain(
      "Construction notes",
    );
  });
  it("refuses unrecognized forms, extra capabilities, sparse lists and accessors", () => {
    let touched = false;
    const getter = {
      ...sound,
      get tones() {
        touched = true;
        return sound.tones;
      },
    };
    refuse(
      null,
      [],
      {},
      { ...note, kind: "script" },
      { ...note, target: "file" },
      JSON.parse('{"kind":"sound","title":"X","tones":[[100,100]],"__proto__":null}'),
      { ...sketch, labels: [] },
      { ...sound, tones: new Array(2) },
      getter,
    );
    expect(touched).toBe(false);
  });
  it("limits every string and refuses control characters", () => {
    refuse(
      { ...note, title: "x".repeat(81) },
      { ...note, title: " " },
      { ...note, text: "x".repeat(1201) },
      { ...note, method: "x".repeat(49) },
      { ...note, text: "hidden\u202e" },
      { ...note, text: "\ud800" },
      { ...note, method: "A\nB" },
      { ...diagram, labels: [[20, 10, "x".repeat(17)]] },
      { ...diagram, labels: [[20, 10, "\u0000"]] },
    );
  });
  it("caps every drawable dimension and rejects invalid points and labels", () => {
    const strokes = Array(8).fill(Array(24).fill([0, 100]));
    expect(parseArtifact({ ...diagram, strokes })).toMatchObject({ strokes });
    for (const bad of [
      [],
      [...strokes, stroke],
      [Array(25).fill([0, 0])],
      [[[0, 1]]],
      [
        [
          [1, 1],
          [1, 2, 3],
        ],
      ],
      [
        [
          [1, 2],
          ["3", 2],
        ],
      ],
      [
        [
          [1, 2],
          [2, -1],
        ],
      ],
      [
        [
          [1, 1],
          [1, 101],
        ],
      ],
    ])
      refuse({ ...sketch, strokes: bad });
    for (const labels of [
      [],
      [[1, 2]],
      [[1, NaN, "x"]],
      [[1, 2.2, "x"]],
      Array(9).fill([3, 4, "x"]),
    ])
      refuse({ ...diagram, labels });
    const markup = render(diagram);
    expect(markup).toContain('points="0,100 100,0"');
    expect(markup).toContain("x = y");
    expect(markup).toContain("Inspect coordinates");
  });
  it("bounds preview time to six seconds and leaves all tones inspectable without audio", () => {
    const tones = Array(12).fill([1200, 500]);
    expect(parseArtifact({ ...sound, tones })).toEqual({ ...sound, tones });
    for (const bad of [
      [],
      [...tones, [80, 50]],
      [[80, 50, 1]],
      [[79, 50]],
      [[1201, 500]],
      [[440, 49]],
      [[440, 501]],
      [[440, 50.5]],
      [[Infinity, 50]],
      [["80", 50]],
    ])
      refuse({ ...sound, tones: bad });
    const markup = render(sound);
    expect(markup).toContain("Play tones");
    expect(markup).toContain("1200 Hz · 500 ms");
    expect(markup).not.toContain("<audio");
  });
  it("renders markup and links as plain text throughout", () => {
    const text = "<img src=x>";
    for (const raw of [
      { ...note, title: text, method: text, text: text + " https://example.invalid" },
      { ...diagram, labels: [[2, 3, text]] },
    ]) {
      const markup = render(raw);
      expect(markup).toContain("&lt;img src=x&gt;");
      expect(markup).not.toMatch(/<img|<a |<script/);
    }
  });
});
