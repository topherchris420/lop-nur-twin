import { MAZES, parityTrace, wave, bfs, parseMaze } from "./engine.js";
const $ = (id) => document.getElementById(id);
let parity,
  p = 0,
  maze,
  baseline,
  m = 0;
function controls(prefix, step, end) {
  $(prefix + "-prev").disabled = step === 0;
  $(prefix + "-next").disabled = step === end;
  $(prefix + "-end").disabled = step === end;
}
function drawParity() {
  const root = $("parity-symbols");
  root.replaceChildren(
    ...Array.from(parity.bits, (bit, i) => {
      const cell = document.createElement("span");
      cell.className = "bit" + (i < p ? " read" : "");
      cell.textContent = bit;
      return cell;
    }),
  );
  const end = parity.bits.length;
  const result =
    p === end
      ? ` · Exact count parity: ${parity.exact} · ${parity.matches ? "MATCH" : "DISAGREEMENT"}`
      : "";
  $("parity-status").textContent =
    `Prepared sequence: ${parity.bits} · Pass ${p}/${end} · Running XOR: ${parity.states[p]}${result}`;
  controls("parity", p, end);
}
function loadParity(event) {
  event?.preventDefault();
  try {
    parity = parityTrace($("bits").value);
    p = 0;
    $("parity-error").textContent = "";
    drawParity();
  } catch (e) {
    $("parity-error").textContent = e.message + " Previous prepared trace retained.";
  }
}
function drawMaze() {
  const spec = parseMaze(maze.rows),
    frame = maze.frames[m],
    end = maze.passes;
  const path = m === end ? new Set(maze.path) : new Set();
  $("maze-grid").replaceChildren(
    ...Array.from(spec.cells, (c, i) => {
      const cell = document.createElement("span");
      cell.className =
        "cell" +
        (c === "#" ? " wall" : frame[i] >= 0 ? " known" : "") +
        (path.has(i) ? " path" : "") +
        (c === "S" || c === "G" ? " endpoint" : "");
      cell.textContent =
        c === "#" || c === "S" || c === "G" ? c : frame[i] >= 0 ? frame[i] : "·";
      return cell;
    }),
  );
  const cells = Array.from(spec.cells, (c, i) =>
    c === "." && frame[i] >= 0 ? String(frame[i]) : c,
  );
  const rowText = Array.from({ length: spec.height }, (_, i) =>
    cells.slice(i * spec.width, (i + 1) * spec.width).join(" "),
  ).join("; ");
  $("maze-grid").setAttribute("aria-label", "Maze rows: " + rowText);
  let result = `Budget ${maze.cap} · Pass ${m}/${end} · ${frame.filter((n) => n >= 0).length} discovered cells`;
  if (m === end) {
    const answer =
      baseline.distance === null ? "unreachable" : baseline.distance + " edges";
    const agreement =
      maze.status === "budget-exhausted"
        ? "Unresolved at budget"
        : maze.distance === baseline.distance
          ? "MATCH"
          : "DISAGREEMENT";
    result += ` · Wave: ${maze.status}${maze.distance === null ? "" : ", " + maze.distance + " edges"} · BFS: ${answer} · ${agreement} · Edge inspections: wave ${maze.edges}, BFS ${baseline.edges}`;
  }
  $("maze-status").textContent = result;
  controls("maze", m, end);
}
function loadMaze(event) {
  event?.preventDefault();
  try {
    const rows = MAZES[Number($("layout").value)];
    if ($("budget").value === "") throw new Error("Enter a pass budget.");
    maze = wave(rows, Number($("budget").value));
    baseline = bfs(rows);
    m = 0;
    $("maze-error").textContent = "";
    drawMaze();
  } catch (e) {
    $("maze-error").textContent = e.message + " Previous prepared trace retained.";
  }
}
$("parity-form").addEventListener("submit", loadParity);
$("maze-form").addEventListener("submit", loadMaze);
$("parity-prev").addEventListener("click", () => {
  p = Math.max(0, p - 1);
  drawParity();
});
$("parity-next").addEventListener("click", () => {
  p = Math.min(parity.bits.length, p + 1);
  drawParity();
});
$("parity-end").addEventListener("click", () => {
  p = parity.bits.length;
  drawParity();
});
$("maze-prev").addEventListener("click", () => {
  m = Math.max(0, m - 1);
  drawMaze();
});
$("maze-next").addEventListener("click", () => {
  m = Math.min(maze.passes, m + 1);
  drawMaze();
});
$("maze-end").addEventListener("click", () => {
  m = maze.passes;
  drawMaze();
});
loadParity();
loadMaze();
