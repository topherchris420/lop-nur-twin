/**
 * Claims 2 and 4: the deployed individual's continuations and its exit.
 *
 * Records: the transcripts of the two cutovers as their commands printed them,
 * and the witness and journals kept beside the collision cutover.
 *
 * - docs/research/echo-organism-continuation/live-copy.txt prints the headers
 *   of checkpoints 269 and 270 (`headers.mjs`). A continuation appends one
 *   checkpoint at the unchanged tick, in a new epoch, whose parent is the
 *   previous checkpoint's digest; that is the v3 continuation.
 * - docs/research/echo-organism-continuation/cutover.txt prints the organism
 *   continuation's `--commit` result and the committed checkpoint's header.
 * - docs/research/echo-collision/cutover.txt prints the physics repair's
 *   `--commit` result, the status line at that tick, and in step 10a the
 *   header and events of the checkpoint that holds `body-left-solid`.
 *
 * These are transcripts of the commands that read the deployed store, not the
 * checkpoint files. A binding holds the register to the transcript; it cannot
 * show that a transcript is a faithful copy of the store.
 */
import type { Binding } from "../check.js";
import { README, REGISTER } from "../documents.js";
import { list, num, only, readGzipText, readText, str } from "../records.js";
import { grouped, says } from "../statement.js";

const ORGANISM = "docs/research/echo-organism-continuation";
const COLLISION = "docs/research/echo-collision/cutover.txt";
const LIVE = "docs/benchmarks/echo-collision/2026-11-04/live";

/** Every line of a transcript that is one JSON value, in order. */
function jsonLines(path: string): unknown[] {
  const out: unknown[] = [];
  for (const line of readText(path).split("\n")) {
    const t = line.trim();
    if (!/^[[{]/.test(t)) continue;
    try {
      out.push(JSON.parse(t));
    } catch {
      // A line cut by the transcript, or prose that starts with a bracket.
    }
  }
  return out;
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  v !== null && typeof v === "object" && !Array.isArray(v);

/** The one `--commit` result in a cutover transcript. */
function committed(path: string): unknown {
  return only(
    jsonLines(path),
    (v) => isObject(v) && v.mode === "--commit",
    `--commit result in ${path}`,
  );
}

/** The checkpoint that continued ECHO v2 as v3: same tick, next epoch, parented on it. */
function v3Continuation(): { sequence: number } {
  const headers = jsonLines(`${ORGANISM}/live-copy.txt`).filter(
    (v) => isObject(v) && typeof v.file === "string" && "digest" in v,
  );
  const found = headers.filter((h, i) => {
    const p = headers[i - 1];
    return (
      p !== undefined &&
      num(h, "sequence") === num(p, "sequence") + 1 &&
      num(h, "tick") === num(p, "tick") &&
      num(h, "epoch") > num(p, "epoch") &&
      str(h, "parent") === str(p, "digest")
    );
  });
  return {
    sequence: num(
      only(found, () => true, "continuation in the v2-to-v3 checkpoint headers"),
      "sequence",
    ),
  };
}

/** The organism continuation: the committed sequence and the day it was committed. */
function organism(): { sequence: number; day: string } {
  const commit = committed(`${ORGANISM}/cutover.txt`);
  return {
    sequence: num(commit, "sequence"),
    day: str(commit, "committedUtc").slice(0, 10),
  };
}

/** The physics repair: its checkpoint, tick, day and the length of one tick. */
function repair(): {
  sequence: number;
  tick: number;
  day: string;
  secondsPerTick: number;
} {
  const commit = committed(COLLISION);
  if (
    str(commit, "physics.from") !== "digital-fly/8" ||
    str(commit, "physics.to") !== "digital-fly/9"
  )
    throw new Error(`${COLLISION}: the committed continuation is not the physics repair`);
  const sequence = num(commit, "sequence");
  const tick = num(commit, "tick");
  // The life's status line at the repaired checkpoint states its tick and its
  // simulated seconds; their ratio is the length of one tick.
  const status = only(
    jsonLines(COLLISION).filter(
      (v) =>
        isObject(v) &&
        v.schema === "bethesda-headless-life/v2" &&
        v.checkpoint === sequence &&
        v.tick === tick,
    ),
    () => true,
    `status line at checkpoint ${sequence}, tick ${tick}`,
  );
  return {
    sequence,
    tick,
    day: str(commit, "committedUtc").slice(0, 10),
    secondsPerTick: num(status, "simulatedSeconds") / tick,
  };
}

/** Step 10a, "the record of the exit": a checkpoint header, then its events. */
function exit(): { tick: number; checkpoint: number } {
  const lines = readText(COLLISION).split("\n");
  const at = lines.findIndex((l) => l.startsWith("== step 10a"));
  if (at < 0) throw new Error(`${COLLISION}: no step 10a`);
  const header = JSON.parse(lines[at + 1]!) as unknown;
  const events = list(JSON.parse(lines[at + 3]!) as unknown);
  const left = only(
    events,
    (e) => str(e, "kind") === "body-left-solid",
    "body-left-solid event",
  );
  const checkpoint = num(header, [0]);
  const tick = num(left, "tick");
  if (tick > num(header, [1]))
    throw new Error(`${COLLISION}: the exit is later than the checkpoint that holds it`);
  return { tick, checkpoint };
}

interface Sample {
  ms: number;
  tick: number;
  meals: number;
}

/**
 * The first meal after the exit, in hours, as the records bracket it.
 *
 * The exit's time lies between the two witness samples either side of its
 * tick (about 5 s apart). The meal lies between the last journal line with the
 * meals the fly had at the exit and the first with more (one simulated minute
 * apart). Both ends of the interval are rounded to whole hours, and the
 * binding stops unless they agree, so "about N hours" is not a choice of end.
 */
function firstMeal(exitTick: number): { hours: number; hhmm: string } {
  const witness: Sample[] = readGzipText(`${LIVE}/witness.jsonl.gz`)
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l) as unknown)
    .map((w) => ({ ms: Date.parse(str(w, [0])), tick: num(w, [2]), meals: num(w, [6]) }))
    .sort((a, b) => a.tick - b.tick);
  const before = witness.filter((s) => s.tick <= exitTick).at(-1);
  const after = witness.find((s) => s.tick > exitTick);
  if (!before || !after)
    throw new Error(`${LIVE}: the witness does not bracket the exit`);

  const journal: Sample[] = [];
  for (const name of ["journal.txt.gz", "journal-2.txt.gz", "journal-3.txt.gz"])
    for (const line of readGzipText(`${LIVE}/${name}`).split("\n")) {
      const i = line.indexOf(': {"schema":"bethesda-headless-life/');
      if (i < 0) continue;
      const o = JSON.parse(line.slice(i + 2)) as unknown;
      journal.push({
        ms: Date.parse(line.slice(0, 25)),
        tick: num(o, "tick"),
        meals: num(o, "fly.meals"),
      });
    }
  journal.sort((a, b) => a.tick - b.tick);
  const later = journal.filter((s) => s.tick > exitTick);
  const fed = later.findIndex((s) => s.meals > before.meals);
  if (fed < 1) throw new Error(`${LIVE}: the journals do not bracket the first meal`);
  const [lastHungry, meal] = [later[fed - 1]!, later[fed]!];

  const hour = 3_600_000;
  const shortest = Math.round((lastHungry.ms - after.ms) / hour);
  const longest = Math.round((meal.ms - before.ms) / hour);
  if (shortest !== longest)
    throw new Error(`the first meal came ${shortest} or ${longest} hours after the exit`);
  return { hours: shortest, hhmm: new Date(meal.ms).toISOString().slice(11, 16) };
}

export const continuations: readonly Binding[] = [
  {
    id: "2.continuations",
    doc: REGISTER,
    section: "2",
    statement: () => {
      const v3 = v3Continuation();
      const o = organism();
      const r = repair();
      return says`v3 (checkpoint ${v3.sequence}), the organism (checkpoint ${o.sequence}, ${o.day}) and the repaired physics (checkpoint ${grouped(r.sequence)}, ${r.day})`;
    },
  },
  {
    id: "4.exit",
    doc: REGISTER,
    section: "4",
    statement: () => {
      const e = exit();
      const r = repair();
      const seconds = Math.round((e.tick - r.tick) * r.secondsPerTick);
      const meal = firstMeal(e.tick);
      return says`at tick ${grouped(e.tick)} (checkpoint ${grouped(e.checkpoint)}), ${grouped(seconds)} simulated seconds after the repair; first meal at about ${meal.hhmm} UTC, about ${meal.hours} hours later`;
    },
  },
  {
    id: "4.summary",
    doc: REGISTER,
    section: "summary",
    statement: () => says`Left; first meal ${firstMeal(exit().tick).hours} h later`,
  },
  {
    id: "readme.03.exit",
    doc: README,
    section: "03",
    statement: () => {
      const e = exit();
      const r = repair();
      const minutes = Math.round(((e.tick - r.tick) * r.secondsPerTick) / 60);
      return says`It flew out ${minutes} simulated minutes later.`;
    },
  },
];
