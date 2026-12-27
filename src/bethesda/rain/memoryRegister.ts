/** Coordinates follow docs/media/rain-lab-creative/decoder.md, panel first.
 * A missing mark is null. Zero is a real symbol (two hollow dots). */
export const poem = [
  "Every mark carries a question into the dark,",
  "and each answer leaves a little light",
  "for another hand to find;",
  "then the silence becomes a different room.",
];
const words = poem.join(" ").match(/[A-Za-z]+/g)!;

export const axes = { Row: 1, Column: 4, Layer: 16 };
export type Axis = keyof typeof axes;
export type Register = readonly (number | null)[];
export const cells = Array.from({ length: 64 }, (_, i) => i);
export const fourth = cells.slice(48);
export const bits = (value: number) => value.toString(2).padStart(2, "0");

export function position(i: number) {
  return { panel: Math.floor(i / 16), row: Math.floor(i / 4) % 4, col: i % 4 };
}

export function seed(i: number) {
  const { panel, row, col } = position(i);
  if (panel === 3 || row === 3 || col === 3) return null;
  const index = panel * 9 + row * 3 + col;
  const word = words[index]!;
  const a = word.match(/a/gi)?.length ?? 0;
  const e = word.match(/e/gi)?.length ?? 0;
  return { index, word, a, e, value: 2 * (a % 2) + (e % 2) };
}

export function peers(i: number, axis: Axis) {
  const step = axes[axis];
  const start = i - (Math.floor(i / step) % 4) * step;
  return [start, start + step, start + 2 * step, start + 3 * step].filter(
    (other) => other !== i,
  );
}

/** Read only the three neighbours. No reference to the poem or original image. */
export function infer(board: Register, i: number, axis: Axis) {
  let result = 0;
  for (const other of peers(i, axis)) {
    const value = board[other];
    if (value == null) return null;
    result ^= value;
  }
  return result;
}

export function encode(): Register {
  const board = cells.map((i) => seed(i)?.value ?? null);
  // Fill right margins first, then bottom margins, then the whole fourth panel.
  for (const axis of ["Row", "Column", "Layer"] as const) {
    for (const i of cells) {
      if (board[i] === null) board[i] = infer(board, i, axis);
    }
  }
  return board;
}

export function reconstruct(board: Register, targets: number[], axis: Axis) {
  const next = board.slice();
  for (const i of targets) {
    if (board[i] !== null) continue;
    const value = infer(board, i, axis);
    if (value === null) return null;
    next[i] = value;
  }
  return next;
}
