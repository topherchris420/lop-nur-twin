# Visual field guide

These are **screenshots of running interfaces**, not illustrations of proposed features. They document the browser view at capture time, not the quality of an experiment or the behaviour of a persistent individual at every moment. Click each image to open its source.

| Experience                                                           | Captured view                                                                                                               | What it shows                                                                                                                      |
| :------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------- |
| [Lop Nur twin](https://lop-nur-twin.vercel.app/)                     | [![Evidence lens over Lop Nur, distinguishing modeled classifications.](gallery/twin.jpg)](gallery/twin.jpg)                | Airfield geometry with an evidence lens, not a claim that all objects are observed                                                 |
| [Bethesda](../../BETHESDA_ANOMALY.md)                                | [![Street-level view in the Bethesda city simulation.](gallery/bethesda.jpg)](gallery/bethesda.jpg)                         | Walk view and simulated streets                                                                                                    |
| [R.A.I.N. Lab](../../RAIN_LAB_BETHESDA.md)                           | [![Lab entrance and room directory in Bethesda.](gallery/rain-lab.jpg)](gallery/rain-lab.jpg)                               | In-world interface; [protocol](../../screenshots/rain-lab-protocol.png) and [replay record](../../screenshots/rain-lab-record.png) |
| [Noeterra](https://lop-nur-twin.vercel.app/noeterra)                 | [![Noeterra's Tarim Basin civilization map at the opening season.](gallery/noeterra.jpg)](gallery/noeterra.jpg)             | A rule-driven civilization simulation, not historical reconstruction                                                               |
| [Blacksite](https://lop-nur-twin.vercel.app/play)                    | [![First-person combat gameplay captured at the airfield.](../../screenshot-blacksite.png)](../../screenshot-blacksite.png) | An actual first-person **match**, not the title screen. Fictional engagements; [boundaries](../../BLACKSITE.md)                    |
| [Eva's garden](../../LIVE_GARDEN.md)                                 | [![Eva in the garden macro view with current activity.](gallery/garden.jpg)](gallery/garden.jpg)                            | A real viewer observation. [Phone capture](gallery/garden-mobile.jpg)                                                              |
| [ECHO's observer](https://lop-nur-twin.vercel.app/live)              | [![ECHO in the Bethesda model with an observed current state.](gallery/live-fly.jpg)](gallery/live-fly.jpg)                 | An observation of a persistent digital individual, not a scripted demonstration                                                    |
| [Research journal](https://lop-nur-twin.vercel.app/research-memory/) | [![Research events in the public evidence journal.](gallery/research-journal.jpg)](gallery/research-journal.jpg)            | Traceable experiment and review history                                                                                            |
| [Model comparison](https://lop-nur-twin.vercel.app/compare)          | [![Two model revisions compared in the accessible text view.](gallery/model-history.jpg)](gallery/model-history.jpg)        | Recorded differences between model revisions                                                                                       |

The [Blacksite lobby](gallery/blacksite-lobby.jpg) and [night preview](gallery/blacksite-night.jpg) show the same central tower from the first camera position. The gameplay image above comes from a separate match.

## Retaking the screenshots

From a working checkout, install dependencies and run the local development server in one terminal:

```bash
bun install --frozen-lockfile
bun run dev
```

To reproduce the opening match frame, open [Blacksite on Ultra](http://localhost:5173/play?quality=3) in a 1600 × 900 viewport at 1× scale. Choose **Deploy**, wait for the score and scenery to appear and save the full viewport as `docs/screenshot-blacksite.png`. Keep the initial view across the apron and the simulation label visible.

For an alternative close-up during a match, run `node tools/shots.mjs --only blacksite` in a second terminal. This replaces the gameplay PNG. In either case, regenerate the gallery and the opening composition with these commands.

```bash
node tools/readme-media.mjs --only gallery
node tools/readme-media.mjs --only tour
```

The gallery derives `docs/media/readme/gallery/blacksite.jpg` directly from the gameplay PNG. Verify that the full-size image and the preview show the same match frame.

For the two additional Blacksite views, set the browser viewport to 1200 × 675 at 1× scale and enable reduced motion. Open [the Ultra lobby](https://lop-nur-twin.vercel.app/play?quality=3), wait for **Deploy** to become available and capture **Central tower** as `gallery/blacksite-lobby.jpg`. Select **Preview airfield**, switch from **Day** to **Night** and wait for the lights to settle. Capture the same view as `gallery/blacksite-night.jpg`. Keep the simulation label in both frames.

The gallery also reads the deployed ECHO observer, the separate Eva garden and the deployed Noeterra workbench. Those services must be reachable. A failure stops the staged capture without replacing the existing gallery. Some snapshots change naturally from one visit to the next; check that an organism is visible and the viewer reports a live observation before publishing.

Run `node tools/readme-media.mjs --only evidence` to refresh the evidence timeline, `--only bethesda` for the city discovery sequence, or `--only orbit` for the airfield loop. Animated captures require `ffmpeg` and `gifsicle`. Keep the README's capture timing notes consistent with the tool output.

## Editorial rules

- Never turn an illustrative reconstruction or game image into a claim about real-world activity at Lop Nur.
- Keep original frames discoverable. Cropping or resizing must not erase evidence labels, disclaimers or measured limitations.
- Do not call a sleeping fly active or a scripted benchmark an independent autonomous discovery. Caption what the viewer actually showed.
- Prefer readable frames from each world to a collage of tiny, illegible interfaces. Preserve descriptive alt text and direct links.
- When a world changes, recapture the affected still and inspect it on desktop and mobile before updating the README.

[Return to project README](../../../README.md) · [Capture script](../../../tools/readme-media.mjs) · [Gameplay capture script](../../../tools/shots.mjs)
