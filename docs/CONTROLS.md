# Controls and URL parameters

Every parameter listed here is read through `src/lib/params.ts`, which bounds,
clamps and rejects. A malformed value falls back to a default rather than being
coerced — see the "hostile parameters" section of
[`docs/VALIDATION.md`](VALIDATION.md).

| Key            | Action                                                      |
| -------------- | ----------------------------------------------------------- |
| `1`            | Free-fly orbit camera (damped, terrain-clamped)             |
| `2`            | First-person walk — WASD + mouse, Shift sprints             |
| `3`            | Cinematic spline flythrough                                 |
| `N`            | Toggle day / night                                          |
| `I`            | Site index (grouped outliner of structures)                 |
| `R`            | Research, sources, and climate panel                        |
| `M`            | Measurement ruler on the minimap (snap, bearing, copy)      |
| `L`            | Evidence lens: paint the scene and map by status            |
| `H`            | Help overlay                                                |
| `V`            | Hide or show telemetry, map, timeline and Worlds navigation |
| `Esc`          | Close panels / clear measurement / release the mouse        |
| Click building | Open its dossier, with a "Fly to structure"                 |
| Click minimap  | Fly the orbit camera to that point                          |

**On phones and tablets**, orbit mode responds to the usual one-finger drag,
pinch-zoom and two-finger pan. First-person mode shows on-screen controls: a
left thumb-stick to walk (push it to the edge to sprint) and the right half of
the screen to look around. On a phone the panels start folded, so the airfield
has the screen; **Show panels** opens the readout, map and timeline. Blacksite
has its own on-screen controls, listed in the
[Blacksite guide](BLACKSITE.md#controls).

Whenever the airfield is shown at a past date, **Back to the present** is on
screen: in the timeline, and beside the date when the panels are folded.

The top-left HUD shows live grid easting/northing, altitude and heading. It is
updated imperatively with a `requestAnimationFrame` loop writing into DOM refs,
so telemetry does not drive React renders every frame.

## Worlds navigation

The **Worlds** button in the twin's top toolbar opens eight destinations. The
**Play Blacksite** shortcut remains beside it. Below the list, open the field
guide or watch [**What the Sleeve Heard**](https://lop-nur-twin.vercel.app/film/sleeve/).
The film opens in a new tab so you can return to the same session. The welcome
screen also links to the film.

| Destination    | Where it opens                                           |
| :------------- | :------------------------------------------------------- |
| Lop Nur        | The current analytical twin; choosing it closes the list |
| Bethesda       | A mapped city session inside the twin                    |
| R.A.I.N. Lab   | The lab inside a new Bethesda session                    |
| Noeterra       | `/noeterra`, the civilization simulation                 |
| Blacksite      | `/play`, the first-person simulation                     |
| Eva's garden   | The external live observer, in a new tab                 |
| ECHO           | `/live`, the persistent fly's read-only witness          |
| Read & Respond | `/read-respond`, the escape-timing teaching model        |

The list is `src/lib/worlds.ts`. The arrival offers four of the same worlds in
the same words, so a world is described in one place. Each entry carries what it
is (a reconstruction, a simulation, fiction) beside what it invites you to do.

Use **Tab** and **Shift+Tab** to move through the list. **Escape** closes it and
returns focus to Worlds; clicking elsewhere also closes it. Keyboard movement and
camera shortcuts pause while a world choice is focused. **V** hides the menu and
its button with the panels, moving focus to **Show panels** if needed. Restoring
the panels leaves the menu closed. On a phone the button stays when the panels
are folded.

ECHO's page (`/live`) has the same menu. Bethesda and the lab open over the twin
from there too, and Back returns through the twin to ECHO.

Bethesda and the lab load only after selection. Their history entries preserve
**Back: lab → same city → Lop Nur**. A reload or a Forward to a closed session
still returns to the twin; navigation does not restore a previous simulation.

The discovery shortcuts remain available: backtick, then `resolve bethesda` in
the twin; backtick, then `resolve r.a.i.n.` inside Bethesda; or
`38.9847,-77.0947` in the twin's **Site Index**. The lab also retains its mapped
door. See the [Bethesda guide](BETHESDA_ANOMALY.md) and
[lab guide](RAIN_LAB_BETHESDA.md) for their controls.

For a local navigation regression, run `bun run verify:worlds` after a build, or
`bun run verify:worlds -- --dev` against the working source. The check owns its
loopback server with the research runtime disabled; it exercises the eight
destinations, keyboard focus, camera isolation, V hiding, lazy loading, phone
layout, history, and the original discovery shortcuts. Add `--screenshots` to
capture review images in `shots/world-navigation/`. External network requests are
blocked: the garden check verifies the requested URL and new tab, while the ECHO
check verifies its read-only page, without claiming either observer is online.

## Adaptive quality

`src/components/scene/AdaptiveQuality.tsx` tracks a rolling FPS estimate.
Below 50 FPS for more than a second it steps down, and after two seconds above
55 FPS it steps back up. The four profiles scale terrain density, dust count,
device pixel ratio, shadow resolution, postprocessing, and the illustrative
flight circuit. Terrain LODs are cached and warmed during idle time so a tier
change does not normally rebuild the heightfield in the transition frame. Pin a
tier with `?quality=0..3`. Reduced-motion preference freezes automatic 3D scene
motion, makes camera jumps immediate, and disables adaptive promotion.

## URL parameters

Every one of these is validated: a malformed value falls back to a default
rather than being coerced, an out-of-range number clamps, and a date that does
not exist on the calendar (`2025-02-30`) is rejected rather than rolled forward.
`tools/routes.mjs` throws hostile values at every one of them on every run,
checks what the state ones actually set, and proves that no value but `1` or
`true` makes `?liveTraffic=` contact the third party.

| Parameter              | Effect                                                                                         |
| :--------------------- | :--------------------------------------------------------------------------------------------- |
| `?quality=0..3`        | Pins a quality tier and disables the adaptive ladder.                                          |
| `?month=1..12`         | Selects the initial climatology month. June by default.                                        |
| `?evidence=<mode>`     | `observed`, `reported`, `interpretation` or `full-simulation`.                                 |
| `?snapshot=YYYY-MM-DD` | Sets the evidence timeline to a date the temporal ledger holds.                                |
| `?year=<year>`         | Legacy: maps an old year-slider link to the matching timeline date.                            |
| `?compare=YYYY-MM-DD`  | Second date for a change comparison.                                                           |
| `?uncertainty=1`       | Draws spatial uncertainty envelopes (quality tier 2 and above).                                |
| `?lens=1`              | Switches the evidence lens on: scene and map painted by evidence status.                       |
| `?night=1`             | Starts at night.                                                                               |
| `?structure=<id>`      | Opens that dossier on `/`, or highlights that row on `/analysis`.                              |
| `?at=<x>,<z>`          | Frames the camera on that point, in local metres, clamped to the site.                         |
| `?eye=<x>,<y>,<z>`     | With `?at=`, where the camera stands. **Share** writes it so a link opens on the same picture. |
| `?liveTraffic=1`       | Opt-in only (`1` or `true`). The single third-party request the application can make.          |
| `?tour=1` / `?tour=0`  | Opens or suppresses the page's first-visit guide, whatever this browser remembers.             |

A **shareable bookmark link** is built from this set and nothing else. The
analyst note, the tags and the measurement path are never placed in a URL — see
[`docs/THREAT_MODEL.md`](THREAT_MODEL.md).

**Share** in the top toolbar, and **Share this record** in a dossier, copy a link
of the same kind for what is on screen, or open the device's own share sheet on
a touch screen. A shared link adds `?eye=` and leaves out the quality tier, which
describes the sender's machine rather than the view.

Blacksite has its own parameters (`?autoplay=1`, `?mode=`, `?at=` and `?look=`
for the opening spawn and heading, `?near=`, for the
player brains `?brain=` (`human`, `jev`, `glide`, `llm`, `random`, `script`, `replay`), `?policy=`, `?jevControl=`, `?jevNav=`, `?placeOrder=`,
`?targetOrder=`, `?seat=`, `?seed=`, `?fallback=`, `?trace=`, `?record=`; for
evaluations `?stale=strict|observe`, `?motor=standard|degraded` and
`?outcomeWindow=`; for experiments with local brains `?cadence=` and
`?latency=`; for a human `?playerProfile=` and `?eliteRecoil=`);
they are described in [`docs/BLACKSITE.md`](BLACKSITE.md) and, for the seat
and evaluation parameters, [`docs/JEV_BLACKSITE.md`](JEV_BLACKSITE.md); `?near=`
overrides the world camera's near plane for capture experiments. In Blacksite, `H` takes
control back from a brain; the `H` above is the twin's help overlay.
