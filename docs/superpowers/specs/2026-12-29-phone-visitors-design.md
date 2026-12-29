# Phone visitors: a game they can play and a guide that ends well

Date: 2026-12-29. Status: approved for `james/tender-fermat-9bztct`.

## Intent

Most people open a shared link on a phone. Everything the opening screen offers
them there should work, and nothing should leave them somewhere they cannot get
out of.

| Found in the running app                                                                                                                        | What changes                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Blacksite reads a keyboard and a captured mouse and nothing else. On a phone, **Deploy** starts a match with no way to move, aim, fire or leave | Touch controls, and a pause button that is always on screen                                     |
| On a phone the guide's **Finish** leaves the airfield in outline, at the date the guide rewound to, with the timeline folded away               | **Finish** returns to today, and **Back to the present** shows whenever the date is in the past |
| "Read the evidence as a table" opens a page whose structures table starts 14 phone screens down, 10 on a desktop                                | Links that promise the table open at it                                                         |
| On a phone `/live` covers its wind reading with "committing a checkpoint, clock paused"                                                         | "Saving. The fly's clock is paused for a moment.", wrapped clear of the wind                    |

## Rules

- **Keyboard and mouse play does not change.** The touch controls write the same
  `InputState`, so the match, the bots, the brains and the recorded evaluations
  cannot tell which was used.
- Left thumb walks, and pushing to the edge sprints. The right side looks. Fire
  held under a thumb also looks, so a player can track what they shoot at. Aim
  is a switch, because the thumb that would hold it is busy.
- A button exists only for something the game does. Grenades and melee are bound
  to keys and nothing acts on them, so they get no button. The approved sketch
  listed a grenade button; this is the one departure from it.
- A phone never asks for the pointer lock. Losing the lock pauses a match on a
  desktop, so leaving the page pauses it on a phone.
- Letting go, a cancelled touch, a blur and a pause all return every control to
  rest. Nobody keeps walking or firing after the thumb is gone.
- The guide says that **Finish** returns to today before it does so.

## Approaches

- **Write into the game's own input manager (chosen)** over a second input path
  beside it: one sensitivity, one invert setting, one place that clears held
  controls.
- **A stick that appears under the thumb, with a resting mark (chosen)** over one
  fixed in place: a thumb drifts during a match and a fixed stick is lost without
  looking down.
- **Playable (chosen)** over a "needs a keyboard" notice: the opening screen
  offers this world first, and the twin and Bethesda already walk by thumb.

## Checked by

Unit tests for the input manager's touch half; `tools/blacksite-touch.mjs`, which
plays with real touches on two phones, upright and sideways, without the pointer
lock API; `tools/first-visit-phone.mjs` for the guide's end. A real phone is still
worth trying: neither its speed nor its feel can be measured in a container.
