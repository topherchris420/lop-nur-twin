import { test } from "node:test";
import assert from "node:assert/strict";
import {
  parityTrace,
  parseMaze,
  MAZES,
  bfs,
  wave,
} from "../../public/rain-reasoning/engine.js";
test("all binary strings with lengths 1–10 agree with count parity, every prefix included", () => {
  let count = 0;
  for (let n = 1; n <= 10; n++)
    for (let i = 0; i < 2 ** n; i++) {
      const bits = i.toString(2).padStart(n, "0"),
        p = parityTrace(bits);
      assert(p.matches);
      for (let j = 0; j <= n; j++)
        assert.equal(p.states[j], bits.slice(0, j).replaceAll("0", "").length % 2);
      count++;
    }
  assert.equal(count, 2046);
});
test("parity input is bounded and malformed input fails", () => {
  for (const b of ["", " 01", "10x", "1".repeat(65), null])
    assert.throws(() => parityTrace(b));
  assert.equal(parityTrace("1".repeat(64)).answer, 0);
});
function check(rows) {
  const m = parseMaze(rows),
    a = wave(rows),
    b = bfs(rows);
  assert.equal(a.distance, b.distance);
  assert.notEqual(a.status, "budget-exhausted");
  if (a.status === "solved") {
    assert.equal(a.path.length, b.distance + 1);
    assert.equal(a.path[0], m.start);
    assert.equal(a.path.at(-1), m.goal);
    for (let i = 1; i < a.path.length; i++) {
      const [p, q] = [a.path[i - 1], a.path[i]];
      assert.equal(
        Math.abs((p % m.width) - (q % m.width)) +
          Math.abs(Math.floor(p / m.width) - Math.floor(q / m.width)),
        1,
      );
      assert.notEqual(m.cells[q], "#");
    }
  } else assert.equal(a.path.length, 0);
  for (let k = 1; k < a.frames.length; k++) {
    const prev = a.frames[k - 1],
      now = a.frames[k];
    for (let i = 0; i < now.length; i++) {
      if (prev[i] >= 0) assert.equal(now[i], prev[i]);
      else if (now[i] >= 0) assert.equal(now[i], k);
    }
  }
}
test("all 128 wall configurations on a 3x3 grid", () => {
  for (let mask = 0; mask < 128; mask++) {
    const c = [
      "S",
      ...Array.from({ length: 7 }, (_, i) => (mask & (1 << i) ? "#" : ".")),
      "G",
    ];
    check([c.slice(0, 3).join(""), c.slice(3, 6).join(""), c.slice(6).join("")]);
  }
});
test("512 separately generated synthetic evaluation grids, including disconnected and cyclic", () => {
  let seed = 0x73b9d61f;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let k = 0; k < 512; k++) {
    const w = 2 + (k % 15),
      h = 2 + ((k * 7) % 15);
    const density = (k % 7) / 10;
    const c = Array.from({ length: w * h }, () => (random() < density ? "#" : "."));
    c[0] = "S";
    c[c.length - 1] = "G";
    check(Array.from({ length: h }, (_, i) => c.slice(i * w, (i + 1) * w).join("")));
  }
});
test("examples, unreachable and budget-limited cases remain distinct", () => {
  for (const rows of MAZES) check(rows);
  assert.equal(wave(MAZES[2]).status, "unreachable");
  assert.equal(wave(MAZES[0], 0).status, "budget-exhausted");
  assert.equal(wave(MAZES[0], 1).status, "budget-exhausted");
  assert.equal(wave(["SG", "##"], 1).distance, 1);
});
test("reject bad sizes, missing/duplicate endpoints, invalid symbols and invalid budgets", () => {
  for (const r of [
    [],
    ["S", "G"],
    ["S.", "G"],
    ["S?", "G."],
    ["SS", "G."],
    ["..", "G."],
    ["S.", ".."],
  ])
    assert.throws(() => parseMaze(r));
  for (const cap of [-1, 50, 1.5, NaN]) assert.throws(() => wave(MAZES[0], cap));
});
