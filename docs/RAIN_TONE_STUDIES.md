# What the plate remembers

Open **Worlds → R.A.I.N. Lab → Research Panel → R.A.I.N. Open Studio → Research Center → Open tone studies**. Choosing an idea and freezing a plan do not run it.

Four isolated ChatGPT sessions each received the same question about tone history, one R.A.I.N. role, and the same instrument description. Each proposed a falsifiable experiment before seeing the other designs. The [proposal archive](../src/bethesda/rain/toneQuestions.ts) contains edited summaries. The perspectives share a model family, a brief and a simulator. They are not four independent laboratories.

**The lead question is Elena’s.** It has a forced choice, an exact check that the stimuli match on local patterns, and a test split the decoder never trains on. We chose it before collecting study outputs. The other three proposals test different predictions. They cannot replace a missed primary threshold. Keep their reports separate. Seed blocks are disjoint within a proposal, and some are shared across proposals.

## 01 · Elena · Beyond triples

Can two histories that share every short pattern leave different traces?

| Input  | Five seconds per letter | Common drive       |
| ------ | ----------------------- | ------------------ |
| First  | A A A B A A B           | 440 for 30 seconds |
| Second | A A B A A A B           | 440 for 30 seconds |

A denotes 220 and B denotes 330 in the [Palimpsest model](../src/bethesda/rain/palimpsest.ts). Both strings end in AAB. Count **overlapping** windows, including repeats. Each string contains A × 5, B × 2, AA × 3, AB × 2, BA × 1, AAA × 1, AAB × 2, ABA × 1 and BAA × 1. Their four-letter windows differ. Matching counts up to length three is a known mathematical property called [3-abelian equivalence](https://www.sciencedirect.com/science/article/pii/S0304397516302468). Earlier [work on Chladni plates](https://www.nature.com/articles/ncomms12764) used notes to move physical objects. Neither reference validates this invented field or establishes priority for this study.

| Block           | Train   | Test    | Unit              |
| --------------- | ------- | ------- | ----------------- |
| Primary         | 1–16    | 17–48   | One pair per seed |
| Separate repeat | 101–116 | 117–148 | One pair per seed |

1. Copy the same seeded 512-grain scatter to both branches. Apply the two histories and the common drive. The model steps in half-seconds. Project each final cloud onto eight axes separated by π/8 and sort each axis.
2. For each history, average each sorted rank on each axis over that block’s 16 training scatters. Freeze these two templates before scoring. Repeat training from scratch in the second block.
3. For each test scatter, use one draw below 0.5 from `mulberry32(0x7a31bc19 ^ firstSeed)` to swap the pair. This reproducible ordering exercise withholds the mapping from the scorer. It is public and cannot conceal the design from someone reading the code.
4. Sum the two cloud-to-template distances for each assignment. Distance is mean absolute rank difference over all 4,096 projected values in plate radii. After scoring, restore the true order. A strictly lower true cost wins. Every tie counts as a miss.
5. For the control restore both copies of the initial scatter before applying the common final drive. All 32 control cost differences must be exactly zero. Identical inputs test the implementation. They do not measure chance performance.

**Decision.** Require 24 or more correct assignments out of 32, with every control tied. Fewer hits fail the prediction. A failed control invalidates the block. The same criterion must hold separately in the second block. Report every seed, tie and cost, including negative results. Do not pool blocks, tune the rule on test outcomes or select a replacement pair. A positive result concerns paired discrimination for these two sequences with a known alternative. It cannot identify memory order, physical resonance, quantum behavior or single-pattern decoding.

## 02 · James · Half a sector

Compare 220 → 330 with 330 → 220 on matched 512-grain scatters, five seconds per tone. Rotate both conditioned clouds by 0°, 22.5° or 45° on separate branches. Apply 440 for 30 seconds. Compute the root mean square of corresponding grains’ Euclidean separation between histories, in plate radii.

- Primary 1701–1712. Repeat 8101–8112. Require half-sector minus aligned separation ≥ 0.005 on at least 10 of 12 seeds in each block.
- Invalidate the block if any full-sector separation departs from aligned by more than 0.001, or either rotation changes the silent comparison by more than 10⁻¹². The field’s square interpolation grid can break ideal rotational symmetry.

## 03 · Jasmine · Moving the long pulses

Give identical 512-grain scatters four alternating cycles of 220 and 330. Use 220 durations of (1, 7, 7, 1) or (7, 1, 1, 7) seconds. Each 330 interval lasts four seconds. Both 220 schedules total 16 seconds with an exposure midpoint of 14 seconds. Both 330 schedules total 16 seconds with midpoint 18 seconds. End with five seconds at 440.

- Primary 1701–1708. Repeat 2701–2708. In each block require at least 52 grains with corresponding endpoints at least 2/192 plate radii apart on seven or more seeds. One grid interval is an engineering cutoff.
- Invalidate on any coordinate mismatch when either entire schedule is executed in half-second calls.

## 04 · Luca · A twofold imprint

Add 90°, 180° and 270° copies of 256 scattered grains. Compare 220 → 330 → 440 with 330 → 220 → 440 for five seconds per drive. For each final cloud compute the vector of the means of x² − y² and 2xy. Average the forward-minus-reverse vectors across seeds **before** taking the length.

- Primary 4101–4132. Repeat 8101–8132. Require mean length ≥ 0.003 squared plate radii per block and a strictly positive dot product between the two mean vectors.
- Replace 330 with 440 throughout the control. Each control contrast and their mean must have length below 10⁻⁸ squared plate radii. This test cannot isolate the grid or common final drive as causes.

## Custody and the human decision

1. **Freeze and save.** Retain the exact plan and its digest separately before collecting outputs. The plan binds the question, thresholds, seed block and [source fingerprints](../src/bethesda/rain/toneSources.ts). Retain the Git revision, runtime, version and dated authorization alongside it. Keep the original plan even after a new software revision.
2. **Run once if approved.** A person reviews the operation, supplies a role label, checks the confirmation and enters the first eight characters of the request digest. Approval applies to that operation alone. Export the receipt immediately. For an interrupted study, record the interruption and seek fresh authorization. The page does not silently resume, store or upload records.
3. **Separate custody.** With permission, give the other operator only the blind repeat task and convey its digest separately. Use a separate workspace. It discloses the protocol and repeat block, withholding the primary measurements, operator and verdict. Public protocols cannot enforce blindness. The other operator must authorize the repeat separately.
4. **Compare.** Load both receipts and their separately retained digests. A fresh replay decision runs both blocks again and checks recorded values at full precision. Always preserve invalid blocks and disagreements. A mismatch is inconclusive. Inspect the records and environments before interpretation. Different math libraries can change low bits.
5. **Independent replication.** The built-in repeat uses the same software on held-out seeds. A separate implementation by an independent operator is a further test. Freeze that implementation before seeing any outcomes, verify it on synthetic fixtures and preserve its own receipts. Keep any external replication separate from the built-in comparison.

A digest detects changes against a trusted copy. It cannot establish an operator’s identity, timing or independence. Records grant no execution or sharing rights. This protocol includes no study outcomes.

## Software validation

The trial unit tests replace the instrument or measurement functions with synthetic fixtures. The browser checks visit the proposals, freeze a plan and transfer the blind task without approving a run. No trial outcome is generated by these checks.

```sh
bun run test:fast -- src/bethesda/rain/{decoderTrial,rotationTrial,spacingTrial,imprintTrial,toneStudy,toneSources,authority}.test.ts
bun run build
JEV_LIVE_TEST=0 bun run verify:rain-lab
```
