// Original host-written teaching instruments. No neural weights or model calls.
export const BOUNDS = Object.freeze({ bits: 64, side: 16, cells: 256 });

export function parityTrace(bits) {
  if (typeof bits !== "string" || !/^[01]{1,64}$/.test(bits))
    throw new Error("Enter 1–64 binary digits.");
  const states = [0];
  for (const bit of bits) states.push(states.at(-1) ^ Number(bit));
  const exact = [...bits].filter((b) => b === "1").length % 2;
  return { bits, states, answer: states.at(-1), exact, matches: states.at(-1) === exact };
}

export function parseMaze(rows) {
  if (
    !Array.isArray(rows) ||
    rows.length < 2 ||
    rows.length > BOUNDS.side ||
    typeof rows[0] !== "string" ||
    rows[0].length < 2 ||
    rows[0].length > BOUNDS.side ||
    rows.some(
      (r) => typeof r !== "string" || r.length !== rows[0].length || /[^.#SG]/.test(r),
    )
  )
    throw new Error("Use a rectangular 2–16 cell grid of ., #, S and G.");
  const cells = rows.join("");
  const start = cells.indexOf("S");
  const goal = cells.indexOf("G");
  if (
    start < 0 ||
    goal < 0 ||
    cells.lastIndexOf("S") !== start ||
    cells.lastIndexOf("G") !== goal
  )
    throw new Error("Exactly one start and one goal are required.");
  return {
    rows: [...rows],
    width: rows[0].length,
    height: rows.length,
    cells,
    start,
    goal,
  };
}

function neighbors(i, m) {
  const x = i % m.width,
    y = Math.floor(i / m.width);
  return [
    x > 0 ? i - 1 : -1,
    x < m.width - 1 ? i + 1 : -1,
    y > 0 ? i - m.width : -1,
    y < m.height - 1 ? i + m.width : -1,
  ].filter((j) => j >= 0 && m.cells[j] !== "#");
}

// Queue-based exact baseline, starting at S; counts dequeued vertices and inspected edges.
export function bfs(rows) {
  const m = parseMaze(rows);
  const dist = Array(m.cells.length).fill(-1);
  dist[m.start] = 0;
  const queue = [m.start];
  let visits = 0,
    edges = 0;
  for (let head = 0; head < queue.length; head++) {
    const i = queue[head];
    visits++;
    if (i === m.goal) return { distance: dist[i], visits, edges };
    for (const j of neighbors(i, m)) {
      edges++;
      if (dist[j] < 0) {
        dist[j] = dist[i] + 1;
        queue.push(j);
      }
    }
  }
  return { distance: null, visits, edges };
}

// A synchronous goal-outward wave, not a transformer. Each pass reads only the old layer.
export function wave(rows, budget) {
  const m = parseMaze(rows);
  const cap = budget ?? m.cells.length;
  if (!Number.isInteger(cap) || cap < 0 || cap > m.cells.length)
    throw new Error("Pass budget must be an integer from zero to the number of cells.");
  let state = Array(m.cells.length).fill(-1);
  state[m.goal] = 0;
  const frames = [state.slice()];
  let scans = 0,
    edges = 0,
    status = "budget-exhausted";
  for (let pass = 1; pass <= cap; pass++) {
    const next = state.slice();
    let changed = false;
    for (let i = 0; i < m.cells.length; i++) {
      if (m.cells[i] === "#" || state[i] >= 0) continue;
      scans++;
      const adjacent = neighbors(i, m);
      edges += adjacent.length;
      let best = Infinity;
      for (const j of adjacent) if (state[j] >= 0) best = Math.min(best, state[j] + 1);
      if (best < Infinity) {
        next[i] = best;
        changed = true;
      }
    }
    state = next;
    frames.push(state.slice());
    if (state[m.start] >= 0) {
      status = "solved";
      break;
    }
    if (!changed) {
      status = "unreachable";
      break;
    }
  }
  const distance = status === "solved" ? state[m.start] : null;
  const path = [];
  if (status === "solved") {
    let i = m.start;
    path.push(i);
    while (i !== m.goal) {
      const next = neighbors(i, m).find((j) => state[j] === state[i] - 1);
      if (next === undefined) throw new Error("Invalid wave reconstruction.");
      i = next;
      path.push(i);
    }
  }
  return {
    rows: m.rows,
    frames,
    status,
    distance,
    path,
    scans,
    edges,
    passes: frames.length - 1,
    cap,
  };
}

export const MAZES = Object.freeze([
  Object.freeze([
    "S..#...",
    "##.#.#.",
    "...#.#.",
    ".###.#.",
    ".....#.",
    ".#####.",
    "......G",
  ]),
  Object.freeze([
    "S...#..",
    ".#..#..",
    ".#.....",
    "...###.",
    "#......",
    "##.#.#.",
    "......G",
  ]),
  Object.freeze([
    "S..#...",
    "...#...",
    "...#...",
    "...#...",
    "...#...",
    "...#...",
    "...#..G",
  ]),
]);
