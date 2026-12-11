# The day ECHO got out

Open the [field guide](https://lop-nur-twin.vercel.app/guide) or choose **Guide**
in the airfield toolbar. **Worlds & labs** jumps to the public views. The map
shows an archived simulation on 4 November 2026. No observer connection, live
state, controller or WebGL is involved.

## Read the crossing

1. Select **The crossing**. Checkpoint 2,563 records ECHO leaving the building.
   Focus the slider and press the left and right arrows to compare adjacent
   readings. Home and End select the first and last records.
2. Continue playback. The close-up changes to a wider map, with a new scale.
   The journal has a gap from 12:19:29 to 14:30:34 UTC. Playback pauses
   at the next available observation. Two squares mark the gap.
3. Select **The first meal** to see where the meal counter next increased.
   **Copy moment** creates a link to an exact tick.
   [Open the exit directly](https://lop-nur-twin.vercel.app/guide?tick=7664060).

Playback advances one observation at a time, so its speed does not represent
simulation time. Lines join successive positions. The exact flights between
readings are unknown. A repair allowed the body to leave the solid and kept
its previous position. See the [incident record](ECHO_COLLISION.md#how-it-got-out)
for the distinction between a change in the world and a change in the fly.

## Reproduce the record

The [archive builder](../scripts/guide-archive.ts) uses the same
[reader](../scripts/echo-exit-figure.ts) as the README figure. It combines the
[journals and witness samples](benchmarks/echo-collision/2026-11-04/live/)
by simulation tick. Where polling repeated the same state, it keeps the first
reading. Conflicting states at one tick fail the build. The checkpoint marker
comes from the cutover record quoted by the figure. The bundle includes only
the projected map drawing and the readings through the first post-exit meal.

**Save CSV** exports the simulation tick, source, recorded UTC time, local
position in metres (x east, z south), mode, cumulative meal count and a flag
for the first sample after the break. Empty checkpoint fields mean the plotted
event did not supply those columns. The UTC times belong to the individual
recorders. The simulation tick determines order.

The background uses [the project’s imported city geometry](BETHESDA_ANOMALY.md)
with © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
under ODbL. Street strokes are schematic. The map has north at the top.

Run the following after installing the locked dependencies.

```sh
bun run test:run scripts/guide-archive.test.ts scripts/echo-exit-figure.test.ts
node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check
```

The production browser checks in [tools/routes.mjs](../tools/routes.mjs)
exercise direct links, keyboard stepping, the missing interval, the directory
and local paired replay verification. See [Read & Respond](READ_AND_RESPOND.md)
for that separate synthetic model.
