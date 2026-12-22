# How Blacksite is lit

What draws `/play` on the two top quality tiers: where its light comes from,
what happens to a frame before it is shown, and how to look at each part on its
own. `AGENTS.md` keeps the rules a change has to follow; this explains the
system those rules protect.

Everything runs in a WebGL2 page, from source, with no baked lightmaps and no
downloads. The probes below are traced while you play.

## Global illumination (`src/game/gi/`)

The sun is a light. Everything else that reaches a surface used to be one sky
map, the same for a wall in the open and one under a hangar roof. Now it is
traced.

1. **Voxels** (`voxelScene.ts`). The structures, clutter and parked aircraft
   are rasterised on the CPU into two grids around the player: 0.5 m voxels
   over 80 m, and 2.5 m voxels over 400 m. Each holds a colour, or how far a ray
   may skip. They are built a tile at a time, nearest first, in a slice of each
   frame, and follow the player by wrapping round rather than moving.
2. **Probes** (`probeVolume.ts`). Two grids of points follow the player: 24 x 8
   x 24 at 2.5 m spacing, and 28 x 6 x 28 at 11 m. Each update sends 48 rays
   from every probe of one grid through the voxels. A ray that meets a wall
   returns the sun on it, if a second ray finds the sun, plus the light the
   probes there held last time. That last term is what makes it global: every
   update adds one more bounce. A ray that meets nothing returns the sky.
3. **Folding.** Results are averaged over many updates into second-order
   coefficients (a level and a direction, per colour). A grid that has settled
   stops being traced until the player crosses a cell or the light changes, so
   standing still costs nothing.
4. **Shading** (`giShaders.ts`). three.js has a light-probe chunk; it is
   replaced. Surfaces blend the two grids, ignore probes buried in walls, and
   take this light _instead of_ the sky map's diffuse light. The same probes
   say how much of the sky a mirror direction can see, which dims reflections
   under a roof. Past the far grid the sky map takes over again.

What it does not do: soldiers and vehicles that move receive this light but do
not cast into it, and detail smaller than a voxel is left to the ambient
occlusion pass.

## The weapon

The rifle is drawn in a scene of its own (`player/viewmodelStage.ts`), so that
it can have a longer lens. That scene's origin is the player's eye and its axes
are the world's. The probe grids are lent to it (`gi/eyeProbes.ts`), the sun
shines on it at the world's strength, and five rays through the collision world
say how much of that sun reaches the player (`player/sunReach.ts`). Reflections
slide over the receiver as you turn, and the rifle darkens when you step behind
a wall.

The sleeves are simulated cloth (`weapons/cloth.ts`). When an arm is built, a
tube of fabric longer and wider than the forearm is pushed onto it and settles
into folds; nothing is simulated while you play. The camouflage is printed on
the cloth laid flat, so it bends with every fold. Each glove is one sculpted
surface that knows how far every point is from a seam, a joint and the edge of
the knit, suede, rubber and webbing, and the shader sews it from that
(`weapons/arms.ts`).

## From light to picture (`render/CombatEffects.tsx`, top tier)

The buffer is scene-linear, half-float HDR until one tone-mapping pass near the
end.

- **Temporal antialiasing** (`render/temporalAA.ts`). Each frame is drawn less
  than a pixel aside from the last, and averaged with what earlier frames
  found at the same place in the world.
- **Eye adaptation** (`render/eyeAdaptation.ts`). The frame's log-average
  luminance, weighted to the centre, moves the exposure part of the way toward
  it: down in a moment, up over seconds, by about a stop at most. It is one
  texel the tone mapper reads; nothing is read back to the CPU.
- Occlusion, aerial perspective, bloom, streaks, AgX and the grade follow the
  order listed at the top of `CombatEffects.tsx`.

The output is an ordinary sRGB canvas. The rendering is HDR; the signal to the
monitor is not.

## Looking at one part

| Parameter   | Shows                                            |
| ----------- | ------------------------------------------------ |
| `?gi=0`     | the sky-map light the game had before the probes |
| `?giview=1` | the indirect light alone, with no albedo or sun  |
| `?taa=0`    | one sample a pixel, smoothed by SMAA only        |
| `?adapt=0`  | the authored exposure, unadapted                 |
| `?ao=0`     | no ambient occlusion                             |
| `?stage=n`  | the first n passes of the stack; no TAA or eye   |

Add `quality=3` to hold the top tier; without it the page drops a tier when
frames run long.

In a development build, `__gi` holds the probe system (`updates`, `near`,
`far`, `sources`) and `__adaptation.inspect()` returns the metered luminance
and the stops applied. The look gate is
`node tools/lookdev.mjs --set ab --compare`.
