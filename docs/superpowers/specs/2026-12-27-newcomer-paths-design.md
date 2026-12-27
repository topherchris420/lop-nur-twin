# After the arrival: three fixes for newcomers

Date: 2026-12-27. Status: approved for `james/wonderful-franklin-06e88l`.

## Intent

A newcomer should be able to look around and keep going. The arrival does its
job; the trouble starts one tap later.

| Found in the running app                                                                                         | What changes                                                                                              |
| ---------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `/live` is one of the arrival's four doors and has no way back or on. An installed app has no Back button either | A link to the twin and the **Worlds** menu, over the picture                                              |
| On a 390 × 844 phone, panels cover 47% of the airfield after **Explore on my own**; folded, 12%, without Worlds  | On a phone the panels start folded, and **Worlds** stays when they are folded                             |
| An unreachable observer reads "the observer stopped sending observations; retrying"                              | Words a visitor can use, chosen by what went wrong, with a link to the recorded exit when there is no fly |

## Rules

- A desktop starts as before, and **V** still hides Worlds with the panels there.
- A link that carries a timeline date or a comparison opens unfolded: the
  timeline is what it was sent to show. The guide shows the timeline while it is
  open, folded or not, because one of its steps uses it.
- Bethesda and the lab are layers over the twin, so `/live` hands the choice to
  `AnomalyGate` in memory. No URL opens them, and a reload does not either.
- `/live` still only watches, and still draws no fly without an observation.

## Approaches

- **Reuse the Worlds menu on `/live` (chosen)** over a plain list of links: one
  list, one set of words, one tested keyboard behaviour.
- **Fold on phones (chosen)** over shrinking or removing panels: every
  instrument stays one tap away and no layout is redrawn.
- **Hand the layer over in memory (chosen)** over `/?world=bethesda`: a
  parameter would reopen the city on every reload, which the history layers
  exist to prevent.

## Checked by

Unit tests for the folding rule, the handed-over world and the words;
`bun run routes` and `bun run verify:worlds` for the behaviour in a browser.
