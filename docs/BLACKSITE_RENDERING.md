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

## The sun, the sand and the smoke

**The sun of `/play` is not the twin's.** `GROUND_SUN` in
`render/environment.ts` puts it low in the west-north-west (azimuth 286, 17
degrees up), so it rakes the apron and lights the hangar fronts from the side
players see. The twin keeps `SUN`. The sky, the clouds, the shadow light, the
probes and the haze all read the same constant.

**The sand is shading only.** `world/duneSand.ts` adds two trains of ripples to
the lakebed's normal and colour, square to the prevailing wind, and fades them
out near pavement. The mesh, `terrainHeight` and the collision are the twin's.

**Explosions are layers** (`fx/explosions.ts`): a flash, fireball puffs that cool
from white through orange to soot, dirt, burning pieces that trail smoke, a
shock ring, and a dark column that keeps rising after the fire is gone. Smoke
moves with the month's wind. The smaller tiers draw fewer puffs of the same
shapes. The shake is `player/cameraShake.ts`, and reduced motion turns it off
along with the drifting sand.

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

### The body camera

On the top tier a match is seen through a camera clipped to a chest rig, not a
cinema lens. **Body camera** in the display options, or `?bodycam=0`, gives the
clean picture back. It changes the picture and nothing else: where rounds go,
what a brain is told and `game.cameraFov` are the same either way.

- **Lens** (`render/bodycamLens.ts`, `render/bodycamLensEffect.ts`). A barrel
  bends the finished frame about its centre, so the point under the crosshair
  does not move. The bend crops the sides, so the world and the weapon are drawn
  wider by exactly as much as puts the player's own field of view back on the
  left and right edges. Corner maps to corner, so there is no black border.
- **Sensor.** Lateral colour at the rim, a recorder's sharpening, colour coarser
  than light, noise that grows in shade and at night, and a shutter that reads
  from top to bottom, so uprights lean in a fast turn.
- **Iris.** The same eye adaptation with a wider range and a slower response:
  walking out of a hangar is white for a second, and shade stays dark.
- **Mount.** The picture rolls a little with each step and into each turn. Never
  the aim, and not under reduced motion.
- **Faces** (`render/faceMosaic.ts`). The eight nearest heads are covered with
  six blocks from crown to chin at any range. Depth-tested, and drawn before the
  weapon, so the rifle is never pixelated.

The same systems designed for Unreal Engine 5, with free aim, stress, ragdolls
and acoustics, are in [BLACKSITE_UNREAL_BODYCAM.md](BLACKSITE_UNREAL_BODYCAM.md).

The output is an ordinary sRGB canvas. The rendering is HDR; the signal to the
monitor is not.

## Looking at one part

| Parameter    | Shows                                                   |
| ------------ | ------------------------------------------------------- |
| `?gi=0`      | the sky-map light the game had before the probes        |
| `?giview=1`  | the indirect light alone, with no albedo or sun         |
| `?taa=0`     | one sample a pixel, smoothed by SMAA only               |
| `?adapt=0`   | the authored exposure, unadapted                        |
| `?ao=0`      | no ambient occlusion                                    |
| `?bodycam=0` | the clean lens, grade and exposure, no mosaic           |
| `?hud=0`     | the picture without crosshair, map, score or ammunition |
| `?stage=n`   | the first n passes of the stack; no TAA or eye          |

Add `quality=3` to hold the top tier at its full resolution. Without a pinned
tier the page draws the 3D view at a lower resolution when frames run long, in
three steps down to 0.6 pixels per CSS pixel, and climbs back when there is room
(`render/adaptiveResolution.ts`). The tier itself never changes in a match:
another tier has other cover, so it would start the match again.

In a development build, `__gi` holds the probe system (`updates`, `near`,
`far`, `sources`) and `__adaptation.inspect()` returns the metered luminance
and the stops applied. The look gate is
`node tools/lookdev.mjs --set ab --compare`.
