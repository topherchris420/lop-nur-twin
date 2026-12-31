# Changelog

Notable changes to Lop Nur Twin. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/) as [GOVERNANCE.md](GOVERNANCE.md)
defines it. The model's own revisions are recorded in `model-history/`, not here.

## [Unreleased]

### Added

- A convoy in Blacksite. Early in a match three weathered pickups drive in off the
  desert, raise dust and stop on the apron, where they are cover. Shot up, a truck
  smokes, then burns, then goes off with whoever is beside it, and leaves a wreck
  that burns under a column of black smoke. Rockets and exploding trucks now hurt
  everyone near them, by distance and by what is in between, and shake the view.
- A desert round the Blacksite airfield: rippled sand, scrub that moves in the wind,
  outcrops of rock to fight from and a line of telephone poles. Runners and wheels
  raise dust, and sand streams by low on the wind.
- Sniper rifles in Blacksite are aimed through a full scope: a round field with a
  hairline cross, drawn at screen resolution on every quality tier.
- Blacksite can be played on a phone or tablet, upright or sideways: a stick on
  the left, looking on the right, buttons to fire, aim, reload, jump, crouch and
  swap, and a pause button that is always there. A phone could start a match
  before and then do nothing in it, not even leave. Keyboard and mouse play is
  unchanged.
- **Back to the present**, on screen whenever the airfield is shown at a past
  date, in the timeline or beside the date when the panels are folded.
- Blacksite is seen through a body camera on the top quality tier: a wide barrel
  lens, a noisy sensor that whites out on leaving the dark, a mount that rolls with
  each step, and pixelated faces. It changes the picture only; rounds and brains are
  untouched. **Body camera** in the display options or `?bodycam=0` turns it off,
  and `?hud=0` hides the on-screen instruments.
- A guide to building the same look in Unreal Engine 5, with free aim, stress-driven
  reloads, physical hit reactions and acoustics, in
  `docs/BLACKSITE_UNREAL_BODYCAM.md`. It is a design, not a project: nothing in it
  has been compiled by Unreal.
- Ragdolls in Blacksite. A soldier who is killed falls as a jointed body, from
  the pose and speed he died with, and lies on whatever he lands on. His rifle
  drops beside him. It replaces one canned topple. The design follows Jolt
  Physics.
- Bots in Blacksite steer round buildings and round each other, with the crowd
  avoidance of Recast Navigation ported to TypeScript. Over 22 one-minute
  matches hard wall hits went from 158 to none, and bots walking into each other
  from 68 to none. The same seed plays a different match than it did before.
- An arrival. A first visit to the twin opens on the airfield, with the camera
  coming down over the apron and the instruments folded away: what the place is,
  a guide, and doors to Blacksite, Bethesda, Noeterra and ECHO. The view can be
  dragged straight away, opening anything brings the instruments back, and shared
  links skip it.
- **Share**, in the toolbar and on every open record. It copies a link to what is
  on screen, camera included, or opens a phone's own share sheet. The new
  `?eye=x,y,z` carries where the camera stood.
- A way on from `/live`: a link back to the twin and the **Worlds** menu, over the
  picture. The installed app has no Back button, so the page was a dead end there.
- A title, description and preview picture for every page, so a link pasted into
  a message shows the page it leads to. They were all the same page before, with
  no picture. Also a sitemap and `robots.txt`.
- The twin can be installed from the browser, with an icon drawn from the site's
  three runways.
- A loading mark from the first byte, where a slow connection showed an empty
  screen.
- Read & Respond is in the Worlds menu.
- `/analysis` and an opened `/evaluation` run have a strip of their sections that
  stays at the top of the screen and marks the one being read.
- `/evaluation` lists each archived run by the question it was set before it
  ran, and an opened run has an address: `?run=2026-10-05/glide-jev-even`.
- An open claim on `/analysis` can be closed from its row.
- Global illumination in Blacksite's two top quality tiers. Probe grids that
  follow the player are traced through a voxelized copy of the airfield while
  you play, so shade is lit by the sand and walls around it. The top tier
  also gets temporal antialiasing and an exposure that adapts to the view.
  [How Blacksite is lit](docs/BLACKSITE_RENDERING.md) explains it and lists
  the parameters that show each part alone.
- On `/analysis`, select a spatial result to inspect its sources, uncertainty
  and model history in place. Open claims follow the spatial query date.
  A link above the results jumps to the structure search.
- A two-minute quickstart at the top of the README: the pinned Bun, the
  toolchain check, the app and the fast tests.
- Two test tiers. `bun run test:fast` runs every unit-test file except the
  17 slowest (2,790 tests, about three minutes on four cores);
  `bun run test:slow` runs those 17. `bun run test:run` still runs both, and
  `vitest.config.ts` lists each slow file with its measured time.
- A nightly workflow that runs the slow tier.
- Claims bindings for register entries 2 and 4, read from the committed cutover
  transcripts, witness and journals, and for the README's own numbers: the
  terrain, the short film, the observation audit, the component ablation, the
  finite-clock decision rule, the Node minimum and the licence. The register
  recomputes 317 of its 349 quantities, up from 309, and the README 41 of 47,
  up from 22. Each README number left unbound carries a stated reason, and a
  test fails on one that has neither.
- The Release workflow can rehearse a release: it builds and unpacks the
  checksummed archive without publishing anything.
- `deploy/smoke-test.sh` starts the image with `compose.yaml`'s hardening and
  checks its listeners, health check, headers and static-only API answers. CI
  runs it.

### Changed

- Blacksite runs more smoothly. The field notes' search for cover no longer holds up
  a frame four times a second, the site's shadows take a third of the drawing they
  did, and the 3D view lowers its resolution by itself when frames run long and
  raises it again when there is room, without restarting the match.
- Finishing the first-visit guide returns the airfield to today, and the guide
  says so first. On a phone it used to end on a field of outlines with the
  timeline that explains them folded away.
- Links that offer the evidence as a table open at the structures table, which is
  ten screens down `/analysis` on a desktop and fourteen on a phone.
- On `/live`, "committing a checkpoint, clock paused" is now "Saving. The fly's
  clock is paused for a moment.", and it no longer covers the wind on a phone.
- R.A.I.N. reads revised versions of four papers: Location Is a Dynamic Variable,
  Integrated Plasma Confinement, Dynamic Resonance Rooting and Recursive Resonance
  Stabilization, the last labelled a working candidate and not a published revision.
  The papers as first imported stay in the repository, and the DEMO and earlier
  citations are still checked against them. See `docs/RAIN_MIGRATION.md`.
- On a phone the twin's panels start folded. Open, they covered about half the
  airfield. **Show panels** brings them back, and **Worlds** stays in the toolbar
  while they are folded. A link that carries a date still opens the timeline.
- When `/live` cannot reach the fly it says so in plain words, says whether it is
  trying again, and links to the recorded exit.
- The Worlds menu says what each place invites you to do beside what kind of
  thing it is.
- `/live` no longer reconnects in step with everyone else after an outage: it
  waits longer each time it is refused, by a random share. A tab hidden for a
  minute gives up its place on the observer and takes one again when it is next
  looked at.
- `/analysis` is less than half as long. The structures table was 29,731 px tall
  on a desktop, most of it empty, with its last two columns off the screen; it is
  4,861 px and fits. Its column names stay in view, structure names stay put when
  it scrolls sideways, and the six analyst notes its 45 rows share are written
  once below it. The timeline, limitations and sources now follow the tables.
- On those tiers the first-person weapon is lit by the world's sun and probes
  where the player stands. It had lights of its own and reflected a sky that
  did not turn with the player. Its finishes were reworked to suit.
- The first-person arms were remade. The sleeve's folds come from a cloth
  simulation run when the arm is built, and the gloves have panels, stitched
  seams, creased joints, a wrist strap and rubber knuckles.
- CI runs the fast test tier on every push and pull request; the slow tier
  runs nightly.
- `bun run toolchain:check` names the command that installs the pinned Bun when
  the installed one differs, and the README says the pin is exact.
- The README's install line points to GitHub Releases and to the source build
  while no packaged download is listed.

### Fixed

- Going back to the Blacksite lobby sets up a new match. Deploying after a
  finished match used to drop you into that same match, over, with no time on
  its clock and no way for it to end; leaving one and deploying again resumed it
  half played, with its wrecked trucks still on the apron.
- A R.A.I.N. meeting cancelled while a reply was still arriving is recorded as
  interrupted. It was recorded as completed, closing line and all. A reply that
  stalls partway is now retried like one that never starts.
- The decision endpoints report a model that stalls partway through its answer as
  a timeout, not as malformed JSON.
- Faint smoke and dust in Blacksite no longer turn white where many puffs overlap
  on the quality tiers below the top one.
- `/live`'s map, zoom and turn buttons work while it has no fly to show. The
  message about it lay over them and took their clicks.
- `/analysis`, `/compare`, `/evaluation`, `/metrology`, `/guide`,
  `/collision-lab` and `/read-respond` scroll from the keyboard as soon as they
  open, and print in full. They scrolled inside a box that ignored Page Down
  until something in it was clicked, and most printed only their first screen, in
  pale text on white.
- Back and Forward return to the reader's place on those pages.
- A structure with two sources no longer shows the same analyst note twice, and
  a claim opened from the table no longer says it came from the 3D dossier.
- The open decision's row in an `/evaluation` trace has readable contrast, and
  each highlight button is named by the words on it.
- An address with no page is titled "Page not found".
- On a phone, the claim inspector no longer covers the first-visit guide.
- The container image now starts on a host with IPv6 disabled in the kernel.
  Before, nginx exited because `deploy/nginx.conf` always listened on
  `[::]:8080`. The image now listens on IPv4, and also on IPv6 where the kernel
  supports it. Set `LOP_NUR_IPV6=auto|on|off` to override.

## [0.1.0] - 2026-12-14

### Added

- A first-visit guide on the 3D twin. A newcomer turns on the evidence lens,
  opens one building's record and rewinds the timeline to before its evidence,
  using the app's own controls. It is offered once per browser, never over a
  shared link, and can be replayed from Help or with `?tour=1`.
- First-visit guides for Bethesda and Noeterra. Bethesda's walks through
  Survey, Evidence view and one injected event; Noeterra's through a realm's
  orders, one season and a replay check. Each is offered once and reopened
  from its world's Guide button.
- Community files: a code of conduct, a support guide and a governance and
  release policy.
- Issue forms for bug reports, evidence corrections and feature requests, and
  a pull request template.
- A release workflow. A `v*` tag builds a reproducible `dist/` archive, a
  checksum and the release manifest, and publishes a container image with
  build provenance to the GitHub Container Registry.
- `compose.yaml`, to run your own copy with one command.

Releases before this changelog were not tagged. Their history is the Git log.

[Unreleased]: https://github.com/topherchris420/lop-nur-twin/compare/v0.1.0...main
[0.1.0]: https://github.com/topherchris420/lop-nur-twin/releases/tag/v0.1.0
