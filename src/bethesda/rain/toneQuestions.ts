import type { Perspective } from "../../rain/meeting/perspectives";

export const designBrief =
  "Which previously untested property of tone history could we try to falsify in R.A.I.N.’s simulated plate, using a small, reproducible, browser-sized study?";

// Edited synopses from separate ChatGPT sessions, one common brief. No outcomes.
export const questions = {
  Elena: {
    title: "Beyond triples",
    ask: "Can we read the order of two histories that share every short pattern?",
    prediction:
      "A decoder can tell AAABAAB from AABAAAB after a shared final drive. A means 220 and B means 330. Both strings have the same counts of all overlapping one-, two- and three-tone sequences. Both end in AAB.",
    method:
      "Use 512 grains per matched pair. Give each letter five seconds, then 440 for 30 seconds. Average sorted projections on eight axes across the first 16 training pairs in each block to get two templates. For each of 32 new pairs, hide the order from the scorer and choose the lower sum of projected distances to the templates.",
    control:
      "Erase the conditioning by restoring each initial scatter before the final drive. Every control pair must tie exactly. This checks the scoring code and does not estimate chance accuracy.",
    rule: "Require at least 24 of 32 correct in each block. A tie counts as a miss. This is paired identification with a known alternative, not single-cloud decoding.",
    first: 1,
    repeat: 101,
    training: 16,
    tests: 32,
  },
  James: {
    title: "Half a sector",
    ask: "Does a 22.5° rotation preserve more of a previous tone order?",
    prediction:
      "A half-sector turn increases separation under the eightfold field. A full sector should restore the aligned response within tolerance.",
    method:
      "Give the same 512 grains 220 then 330 or the reverse for five seconds each. Rotate copies of both clouds by 0°, 22.5° and 45°. Apply 440 for 30 seconds. Measure the root mean square distance between corresponding grains across histories.",
    control:
      "Compare 45° with 0° within 0.001 plate radii. With silence replacing 440, each rotated distance must match 0° within 10⁻¹² radii on every seed.",
    rule: "Half-sector distance must exceed aligned distance by at least 0.005 plate radii on at least 10 of 12 seeds per block.",
    first: 1701,
    repeat: 8101,
    training: 0,
    tests: 12,
  },
  Jasmine: {
    title: "Moving the long pulses",
    ask: "Can long pulses at the edges leave a different trace than long pulses in the middle?",
    prediction:
      "Individual grains finish in different places even when total exposure and mean delivery time match for each tone.",
    method:
      "Copy a scatter of 512 grains. Alternate 220 and 330 for four cycles. The 220 intervals last 1, 7, 7, 1 seconds or 7, 1, 1, 7 seconds. Each 330 interval lasts four seconds. Finish with five seconds at 440. Compare corresponding endpoints.",
    control:
      "Repeat both schedules in half-second calls. Every coordinate must match its own original endpoint exactly.",
    rule: "At least 52 grains must move between endpoints by at least one grid interval (2/192 plate radii) on seven or more of eight seeds per block.",
    first: 1701,
    repeat: 2701,
    training: 0,
    tests: 8,
  },
  Luca: {
    title: "A twofold imprint",
    ask: "Can fourfold and sixfold drives together leave a twofold trace?",
    prediction:
      "Reversing two drives changes a directional distortion that survives the common eightfold drive.",
    method:
      "Add three quarter-turn copies of 256 grains. Apply 220 then 330, or the reverse, then 440. Each step lasts five seconds. Compute the means of x² − y² and 2xy in each final cloud. Average forward minus reverse vectors over seeds before measuring length.",
    control:
      "Replace 330 with 440. Every control contrast and its mean must have length below 10⁻⁸ squared plate radii.",
    rule: "Require mean length of at least 0.003 squared plate radii in each block and a strictly positive dot product of the two mean vectors.",
    first: 4101,
    repeat: 8101,
    training: 0,
    tests: 32,
  },
} as const satisfies Record<
  Perspective,
  {
    title: string;
    ask: string;
    prediction: string;
    method: string;
    control: string;
    rule: string;
    first: number;
    repeat: number;
    training: number;
    tests: number;
  }
>;

export const designOrigin =
  "Four separate ChatGPT design sessions using the R.A.I.N. perspectives. Edited for the protocol. Shared model family and code, no claim of independent human authorship.";
export const toneScope =
  "Simulated grain positions only. The tone labels are model parameters. A missed threshold counts against the prediction. A failed control invalidates the block. Preserve all outcomes. No claim of physical evidence, novelty or independent confirmation.";
