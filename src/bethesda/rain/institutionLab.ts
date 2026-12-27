/** Scripted studio policies. Each function sees only the materials its turn
 * needs. Nothing here can update the registry, a roster, or a model. */
import { PERSPECTIVES, type Perspective } from "../../rain/meeting/perspectives.js";
import { sha256Json } from "../../rain/sha256.js";
import { attackStudy, type AttackStudy } from "./attackStudy";
import { episode } from "./commons";

export const windows = ["early", "late", "continuous"] as const;
export type WindowName = (typeof windows)[number];
export const windowTitles = {
  early: "Start at switch-on",
  late: "Delay and match phase",
  continuous: "Keep the drive running",
};
export const media = [
  "Mathematical print",
  "Poem",
  "Data drawing",
  "Music concept",
] as const;
export type Medium = (typeof media)[number];
export const numberOf = (n: number) => String(n).padStart(2, "0");
export type Procedure = {
  version: number;
  window: WindowName;
  chair: "initiator" | "partner";
};
export const original: Procedure = { version: 1, window: "early", chair: "initiator" };
export const criterion =
  "Estimate the steady peak on the worksheet grid. Do no worse than the current method on either system, improve on at least one and finish within one grid step on the second. Both grids must survive doubled sampling.";

export function question(lead: Perspective, rule: Procedure) {
  switch (lead) {
    case "James":
      return {
        title: "How long is a first impression?",
        hypothesis: "The current window picks the steady peak to within one grid step.",
        falsifier: "A miss of two or more steps.",
      };
    case "Jasmine":
      return {
        title: "Does the clock move the crest?",
        hypothesis: "Matching the opening phase leaves the delayed winner unchanged.",
        falsifier: "A different winner with an uninterrupted drive.",
      };
    case "Luca":
      return {
        title: "Can two curves share a mistake?",
        hypothesis: "At least two windows pick the same peak off the steady grid winner.",
        falsifier: "Every matching pair lands on the steady winner, or no pair agrees.",
      };
    case "Elena":
      return {
        title: "Can a runner-up give fair warning?",
        hypothesis:
          "A gap of at most 0.1% flags a miss by “" +
          windowTitles[rule.window] +
          "”, and a wider gap means an exact hit.",
        falsifier: "A close race that lands on target or a clear lead that misses.",
      };
  }
}

export type Team = {
  lead: Perspective;
  invited: Perspective;
  reserve: Perspective;
  reviewer: Perspective;
};
// Proximity of interests, not a second permanent roster. Exclude the lead
// and checker before making an offer. A declined offer swaps the other roles.
export function proposeTeam(index: number, lead: Perspective): Team {
  const { mass, damping, stiffness } = episode.held_out[index]!.oscillator;
  const order = PERSPECTIVES.filter((p) => p !== lead);
  const reviewer = order.splice((index + PERSPECTIVES.indexOf(lead)) % 3, 1)[0]!;
  if (damping / Math.sqrt(mass * stiffness) > 0.4) order.reverse();
  return { lead, reviewer, invited: order[0]!, reserve: order[1]! };
}
export function invitationAnswer(team: Team, index: number) {
  // Preferences use the offered system alone. They are dramaturgy, never
  // thresholds for evidence. The next chair can be accepted or declined.
  const { damping, mass, stiffness } = episode.held_out[index]!.oscillator;
  const drag = damping / (2 * Math.sqrt(mass * stiffness));
  const decaySeconds = (2 * mass) / damping;
  const cycles = (10 * Math.sqrt(stiffness / mass)) / (2 * Math.PI);
  function reply(accepts: boolean, yes: string, no: string) {
    return { accepts, reason: accepts ? yes : no };
  }
  switch (team.invited) {
    case "James":
      return reply(
        decaySeconds >= 3,
        "A decay time of at least three seconds gives me a long opening to study.",
        "The decay time is under three seconds. I’ll question the timing from outside the pair.",
      );
    case "Jasmine":
      return reply(
        drag < 0.25,
        "I want to catch a change of phase moving the peak.",
        "With this much damping I’d prefer to challenge the reading.",
      );
    case "Luca":
      return reply(
        cycles < 3,
        "Fewer than three natural cycles in ten seconds. I can give each one a line.",
        "That is a crowded ten seconds for my drawing. Let me be its first critic.",
      );
    case "Elena":
      return reply(
        drag >= 0.25,
        "A broad crest could hide a close finish. I’ll mark the runner-up.",
        "I’m looking for a broader crest. I’ll check your argument from outside the pair.",
      );
  }
}

export function worksheet(index: number) {
  const sheet = attackStudy(index);
  // Independent of the worksheet's finite integrals and of any archived
  // conclusion. Minimise the response denominator at the same 13 grid points.
  const { mass: m, stiffness: k, damping: b } = sheet.oscillator;
  const denominator = (u: number) => (k * (1 - u * u)) ** 2 + (b * b * u * u * k) / m;
  const grid = sheet.rows.map((row) => row.u);
  const target = grid.reduce((best, u) =>
    denominator(u) < denominator(best) ? u : best,
  );
  const error = (w: WindowName) =>
    Math.abs(grid.indexOf(target) - grid.indexOf(sheet[w].u));
  const result = {
    sheet,
    target,
    errors: {
      early: error("early"),
      late: error("late"),
      continuous: error("continuous"),
    },
  };
  return { ...result, digest: sha256Json(result) };
}
export type Reading = ReturnType<typeof worksheet>;
export function resultOf(lead: Perspective, rule: Procedure, r: Reading) {
  const { sheet: s, errors, target } = r;
  const repeated = windows.find(
    (w) => s[w].u !== target && windows.some((v) => v !== w && s[v].u === s[w].u),
  );
  const holds = {
    James: errors[rule.window] <= 1,
    Jasmine: !s.phaseSensitive,
    Luca: !!repeated,
    Elena: s[rule.window].nearTie === errors[rule.window] > 0,
  }[lead];
  const values =
    "Start " +
    s.early.u.toFixed(2) +
    ", delayed " +
    s.late.u.toFixed(2) +
    ", continuous " +
    s.continuous.u.toFixed(2) +
    ". The steady grid winner is " +
    target.toFixed(2) +
    ".";
  return { holds, values };
}

export function proposeRule(before: Procedure, r: Reading): Procedure {
  // No access to the second sheet. Break equal errors in favour of matched
  // phase, then an uninterrupted drive. A proposal can fail either test.
  const alternatives: WindowName[] = ["late", "continuous", "early"];
  const window = alternatives
    .filter((w) => w !== before.window)
    .sort((a, b) => r.errors[a] - r.errors[b])[0]!;
  return {
    version: before.version + 1,
    window,
    chair: before.chair === "initiator" ? "partner" : "initiator",
  };
}
export function assess(
  before: Procedure,
  proposal: Procedure,
  first: Reading,
  second: Reading,
) {
  if (first.sheet.index === second.sheet.index) throw new Error("Use a separate system");
  const compare = (r: Reading) => ({
    before: r.errors[before.window],
    after: r.errors[proposal.window],
    stable: r.sheet.stable,
  });
  const a = compare(first),
    b = compare(second);
  const pass =
    a.stable &&
    b.stable &&
    a.after <= a.before &&
    b.after <= b.before &&
    (a.after < a.before || b.after < b.before) &&
    b.after <= 1;
  const reason =
    !a.stable || !b.stable
      ? "A grid winner moved when sampling doubled."
      : a.after > a.before || b.after > b.before
        ? "At least one peak estimate got worse."
        : b.after > 1
          ? "The second estimate missed by more than one step."
          : !pass
            ? "The change never improves the estimate."
            : "The revision clears both comparisons.";
  return { pass, reason, first: a, second: b };
}

export function coin(r: Reading, author: Perspective) {
  const { sheet: s } = r;
  const family = s.phaseSensitive
    ? "phase"
    : s.late.u !== r.target
      ? "twin"
      : s.shift !== 0
        ? "travel"
        : "still";
  const noun = {
    phase: ["fork", "hinge", "seam", "split"],
    twin: ["decoy", "echo", "double", "mirror"],
    travel: ["slide", "drift", "walk", "step"],
    still: ["lock", "rest", "anchor", "hold"],
  }[family][PERSPECTIVES.indexOf(author)]!;
  const word =
    { phase: "Clock", twin: "Borrowed", travel: "Paper", still: "Quiet" }[family] +
    " " +
    noun;
  const meaning = {
    phase:
      "Two equally delayed windows choose different peaks when the drive phase changes.",
    twin: "Both late windows agree and both miss the steady grid winner.",
    travel:
      "The winner moves after the attack. Both late windows find the steady grid winner.",
    still: "All three windows find the same steady grid winner.",
  }[family];
  return { word, meaning, family };
}
export function objection(r: Reading) {
  const s = r.sheet;
  if (s.phaseSensitive)
    return "Hold the claim. Both windows open just as late, yet a change of phase moves the crest. Delay alone cannot explain the drawing.";
  if (r.errors.late > 0)
    return "Our two delayed windows agree with one another and miss the target. Agreement is a poor calibration instrument.";
  if (windows.some((w) => s[w].nearTie))
    return "The runner-up is within one part in a thousand in at least one window. A single crest hides how close that race was.";
  return "A winner on thirteen marks tells us little about the ground between them. Keep the grid in the caption and try another system.";
}

export function chooseMedium(r: Reading, p: Perspective): Medium {
  // The shape of the result and the authorised chair both steer the salon.
  const signal = r.sheet.phaseSensitive
    ? 2
    : r.errors.early > 1
      ? 0
      : r.sheet.late.nearTie
        ? 1
        : 3;
  return media[(signal + PERSPECTIVES.indexOf(p)) % media.length]!;
}

// An artist's constraint becomes a falsifiable question on a new worksheet.
// Only this small, explicit observation travels. Never feed it to the examiner.
export function salonQuestion(medium: Medium, s: AttackStudy) {
  const distance = Math.abs(Math.round(s.shift * 50));
  switch (medium) {
    case "Mathematical print": {
      const count = new Set(windows.map((w) => s[w].u)).size;
      return {
        question:
          "If we erase all but the heaviest strokes, how many distinct angles will a new print have?",
        prediction: count + (count === 1 ? " angle" : " angles"),
      };
    }
    case "Poem":
      return {
        question: "Would the verb in the second line survive another oscillator?",
        prediction: s.shift === 0 ? "holds its place" : s.shift > 0 ? "climbs" : "drops",
      };
    case "Data drawing": {
      const phase = Math.round(Math.abs(s.late.u - s.continuous.u) * 50);
      return {
        question:
          "Which moves the winner farther across a new drawing, waiting or changing the opening phase?",
        prediction:
          distance === phase
            ? "equal distances"
            : distance > phase
              ? "waiting"
              : "changing phase",
      };
    }
    case "Music concept":
      return {
        question: "Could the players keep the same spacing on a different system?",
        prediction: distance + (distance === 1 ? " empty mark" : " empty marks"),
      };
  }
}

export function artwork(medium: Medium, s: AttackStudy, word: string) {
  switch (medium) {
    case "Mathematical print":
      return {
        title: word + " · Contact print",
        text: "Lay out thirteen ellipses for each window. Let displacement open each ellipse and let the drive ratio turn it. Print all three passes without moving the paper.",
        limit: "The petals encode RMS magnitude. No trajectory was observed.",
      };
    case "Poem":
      return {
        title: "A field of thirteen",
        text: [
          "The needle comes to rest at " + s.early.u.toFixed(2) + ".",
          "Eight decays later the ridge " + salonQuestion("Poem", s).prediction + ",",
          s.phaseSensitive
            ? "a second shadow pinned to a different hill."
            : "two clocks leaning on the same stone.",
          "The valley between marks stays white.",
        ].join("\n"),
        limit:
          "The clocks are an image for two phase conventions. They cannot show what happens between samples.",
      };
    case "Data drawing":
      return {
        title: "Three readings of " + word.toLowerCase(),
        text: "Align the horizontal scales. Circle each maximum, then read the distance between the circles before comparing the heights.",
        limit: "A line across two samples carries no measurement of its own.",
      };
    case "Music concept":
      return {
        title: "A room after the attack",
        text:
          "Two players enter from opposite doors. Give the first the opening sound and the second the sound left in the room. Leave " +
          salonQuestion("Music concept", s).prediction +
          " on the floor between them, one for each step the peak moved. " +
          (s.phaseSensitive
            ? "Ask a third player to dispute the ending."
            : "Let them leave together."),
        limit:
          "A staging proposal only. Distance encodes a grid shift, with no audio or pitch implied.",
      };
  }
}
