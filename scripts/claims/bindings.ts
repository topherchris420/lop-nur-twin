/**
 * Every binding: the sentences of the claims register, the README and the
 * studies' own pages that are rebuilt from committed records.
 *
 * To bind a sentence, quote its words in a `says` template and compute each
 * number from the record that holds it (see `bound/collision.ts`). To change
 * a number in a document, change it here by changing what the records say:
 * there is no place to type the new value.
 */
import type { Binding } from "./check.js";
import type { Unbound } from "./report.js";
import { collision } from "./bound/collision.js";
import { continuations } from "./bound/continuations.js";
import { coverage } from "./bound/coverage.js";
import { coverageGaps } from "./bound/coverage-gaps.js";
import { echo } from "./bound/echo.js";
import { foraging } from "./bound/foraging.js";
import { genesis } from "./bound/genesis.js";
import { metrology } from "./bound/metrology.js";
import { neural } from "./bound/neural.js";
import { readme } from "./bound/readme.js";
import { research } from "./bound/research.js";
import { worlds } from "./bound/worlds.js";

const RECORDS: readonly Binding[] = [
  ...collision,
  ...continuations,
  ...coverageGaps,
  ...echo,
  ...metrology,
  ...neural,
  ...genesis,
  ...research,
  ...worlds,
  ...foraging,
  ...readme,
];

export const BINDINGS: readonly Binding[] = [...RECORDS, ...coverage(RECORDS)];

/**
 * Register entries no binding reaches, and why not. An entry is either bound
 * or explained here; `claims.test.ts` fails on one that is neither, and on an
 * explanation left behind once its entry is bound.
 *
 * Two kinds of reason: the evidence is not in this tree, so nothing here could
 * read it; or nobody has written the binding yet, and the reason names the
 * record to start from.
 */
export const NOT_RECOMPUTED: Readonly<Record<string, string>> = {
  // 18 is bound for Noeterra; its live model-assisted experiment is not.
};

/**
 * README quantities no binding reaches, by section and then by the value as
 * written. `claims.test.ts` fails when a section with nothing recomputed has a
 * quantity missing here, and on an entry left behind once a binding reaches
 * its value. Quantities not listed are reported as not yet classified.
 */
export const README_NOT_RECOMPUTED: Readonly<
  Record<string, Readonly<Record<string, Unbound>>>
> = {
  "07": {
    "5173": {
      kind: "prose-only",
      reason:
        "The dev server's port, an address rather than a measurement. It is Vite's default; vite.config.ts does not set it, so no file in this repository states it.",
    },
  },
  "09": {
    "15": {
      kind: "unverified",
      reason:
        "The GIF's speed-up is measured while it is captured: tools/readme-media.mjs prints the recording's wall-clock length over the GIF's playing time and nothing writes it down. The GIF holds its frame delays but not how long the recording took.",
    },
  },
};
