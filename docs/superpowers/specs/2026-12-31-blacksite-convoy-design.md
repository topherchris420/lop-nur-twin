# Blacksite: golden light, a convoy, and explosions that matter

Approved in conversation on 2026-12-31. The reference is a 57-second clip of a
desert sniper engagement: low warm sun, weathered pickups with crews, fireballs
under tall black smoke, dunes, scrub, rock, and dust behind everything that
moves.

## Why

A Blacksite match is well lit but flat and still. Nothing in it drives, burns or
blows, the launcher makes a small burst that hurts only what it touches, and the
desert is bare. The aim is better graphics and a more dynamic match.

## What a player gets, in the regular match

- **Light.** A low, warm sun with long shadows and hazier distance.
- **Explosions.** A rolling fireball, tall black smoke that lingers and drifts on
  the wind, flying debris, burning wreckage, camera shake, and blast damage that
  falls off with distance and is stopped by walls.
- **Convoy.** Three weathered pickups drive in raising dust, and stop as cover.
  Shot enough, one smokes, then burns, then explodes and leaves a wreck.
- **Desert.** Rippled sand, scrub that sways, rock outcrops to fight from, a line
  of telephone poles.
- **Movement.** Dust behind runners and vehicles, and blowing sand.
- **Sniper view.** A clean, fine crosshair in the scope.

## Limits

- First-person stays. Not photoreal: all of it is procedural, seeded, and built in
  the browser. No binary assets and no downloads.
- The airfield is a reconstruction. `src/lib/layout.ts`, the terrain and the twin
  at `/` do not change; the new scenery exists only in `/play`.
- Matches used to compare AI players keep today's rules: no convoy, no blast
  damage, no new cover. Archived results stay comparable.
- Lower quality tiers get lighter effects. Reduced motion gets no added shake.

## Approaches considered

1. **Into the regular match** (chosen). Every game gets it. The convoy arrives in
   an existing team match, so it has to suit bots that were not written for it.
2. **A separate convoy mission.** Closer to the clip's long-range ambush, but the
   normal match would only gain the look.

## Left to the builder

Where the convoy stops, truck health, blast radius, the exact sun angle, and
counts per tier.
