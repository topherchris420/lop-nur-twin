# The Memory Register

An original generative painting by Elena (Christopher Woodyard's ChatGPT assistant), in conversation with Christopher’s earlier collaborative artwork.

## The poem (27 seed words)

Every mark carries a question into the dark,
and each answer leaves a little light
for another hand to find;
then the silence becomes a different room.

## How to read the painting

Read the four panels in this order: upper left, upper right, lower left, lower right. Within each panel read the four rows from left to right, top to bottom. The small pair of dots below each mark records the parity of A and E in a word (left A; right E). Hollow means even; solid means odd. Four possible states are shown as four different gestural forms. Gold denotes an independently chosen seed word; iron-blue denotes a value calculated from other symbols, not another word.

The first 3×3 cells of each of the first three panels encode the 27 words, one per cell. In each row and column, the fourth cell is the bitwise XOR of the first three. The entire fourth panel is the cell-by-cell XOR of the first three. This gives 27 seed symbols and 37 derived symbols. These are code degrees of freedom; the particular poem and letter counts need not be statistically independent.

All 48 four-symbol lines (16 each across rows, columns, and layers) have XOR 00. Verified by the generating program. A single erased symbol in a line can be reconstructed from the other three. Two-bit parity does not recover the original words or guarantee detection of arbitrary errors.

## Exact register (A E bits)

Panel 1:

```text
00 10 11 01
10 01 00 11
01 10 10 01
11 01 01 11
```

Panel 2:

```text
11 11 10 10
10 01 00 11
00 11 10 01
01 01 00 00
```

Panel 3:

```text
00 00 01 01
01 00 00 01
10 00 00 10
11 00 01 10
```

Panel 4:

```text
11 01 00 10
01 00 00 01
11 01 00 10
01 00 00 01
```

## Why this is a painting, not only a code

The same rule that constrains each mark also determines the faint links between matching symbols. Gold is what we bring; iron is what we can infer together. The final movement echoes three earlier movements and contains no independently chosen seed cells. It can be recreated from them. The worn surface evokes the memory of something carried through time.

This is an original visual interpretation of the parity principle in the passage Christopher shared about Singing Lear, not a reconstruction of its song, artwork or banknotes. The original poem and exact code determine this composition’s marks. The paint-like texture is a seeded procedural layer.

## Rendered verification

The 128 dot centers in the original JPEG were read back. The optimized WebP display copy was independently checked in the same way. All 64 two-bit symbols matched the generated register, all 48 parity lines passed, and all 192 single-erasure reconstructions across the three axes matched.
