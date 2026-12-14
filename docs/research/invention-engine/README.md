# The Invention Engine

R.A.I.N. invention brief 003 · offline, synthetic · human review required

Briefs [001](../the-missing-instrument/README.md) and [002](../work-receipts/README.md) each had a person invent the mechanisms and the lab test them. Brief 001 ended on its own limit: _"The search can propose combinations, not invent an entirely new primitive on its own."_ This brief removes the person from the inventing, but not from the deciding. The lab now composes mechanisms nobody wrote, invents the scenarios that break them, says which sensors could ever see a fault, and has to beat its own past work on episodes it never saw.

This is an independent Vers3Dynamics workshop, not an SRI, PARC or Bell Labs affiliation, and not a claim of novelty in search methods. It assembles established techniques: genetic programming over expression trees, quality-diversity search in the style of MAP-Elites (Mouret and Clune, 2015) and host–parasite co-evolution (Hillis, 1990). What is new here is the bench they answer to. Nothing reads or writes the live lab, the garden, Eva, ECHO, sealed experiments or production. No model calls, network or credentials.

## Five parts

1. **A language, not code.** [`language.mjs`](../../../tools/rain-workshop/engine/language.mjs) is a closed set of 25 reviewed streaming operators (`staleness`, `cadence`, `gain`, `bucket`, `run`, `ema`, window minimum and maximum, plus arithmetic and logic) over three channels: activity, progress and a committed-work receipt. A mechanism is a JSON tree of at most 32 nodes and 8 levels. The interpreter walks it; nothing a card says is evaluated, imported, fetched or run. A person, a model or the engine proposes cards the same way. What none of them can do is add an operator: a new primitive is a reviewed change to that file, with a test designed to prove it wrong.
2. **Prior art first.** Every instrument briefs 001 and 002 published a result for is transcribed into the language ([`prior-art.mjs`](../../../tools/rain-workshop/engine/prior-art.mjs)). The self-check replays each transcription against the original instrument on that brief's own bench and requires the same alarm on every tick, 2,232 traces in all. The engine starts from what R.A.I.N. already built, and has to beat it.
3. **A portfolio, not a winner.** The archive keeps the best card in each niche: which sensors it actually depends on × how fast it reacts. A niche counts only _effective_ sensors. If holding a channel at its first reading moves no alarm, the card does not get credit for that sensor, so `… and seen(activity)` cannot buy a place. Before anything is sealed, an Occam pass replaces any subtree with one of its own arguments when no training alarm moves.
4. **A red team that invents too.** Every five generations an adversary mutates episode genomes from the visible fault families. It keeps only scenarios that fool the current champions, and those join the training set. It must also be fair. A fault whose trace matches its healthy twin on every channel is refused as unobservable rather than counted against an invention. The same twin test, run per channel set, answers a question no single detector can: _what should we measure?_
5. **Sealed, then judged.** Selection uses training episodes only. The search's world throws if it is asked for a held-out family. The final archive, the lead invention and the red team's finds are sealed by SHA-256 before the held-out episodes are generated. Three held-out families (`reset`, `phantom`, `degrade`) were never seen in any search, alongside fresh seeds of the visible ones and 104 healthy controls. Three more searches with other seeds run on the same episodes, to show which ideas recur and which are luck.

## What it found

**A progress frontier timer.** The lead of all four independent searches is `staleness(progress) >= k`, with k between 6 and 8: alarm when progress has set no new high for that many ticks. The lineage table shows where it came from. The default search started from brief 002's long receipt timer. At generation 18 a crossover swapped the channel under it from `receipt` to `progress`, and at generation 23 another crossover set the threshold to 6. Nobody wrote that card. It moved an operator built for one brief onto the other brief's sensor. On held-out episodes it catches 53 of the 72 faults progress can see, with 3 false or early alarms. Brief 001's progress instruments catch 19 (flatline) and 16 (debt), with 115 and 186 false or early alarms. They react sooner, so the engine does not claim to beat them outright. The 32 `phantom` and `replay` faults are invisible to progress. The table says so, and they are not scored as misses.

**Silence measured against the worker's own rhythm.** `staleness(receipt) - cadence(receipt)` alarms once silence outlasts the longest of the last few gaps between committed receipts. It is simpler than brief 002's adaptive timer: no floor, ceiling or grace. Until two gaps are known it stays silent. On held-out episodes it beats brief 002's 9-tick timer on every count, needing no extra sensor: 62 faults to 60, 20 false or early alarms to 99, and a mean delay of 5.0 ticks to 7.5.

**Two more prior instruments beaten on their own sensors.** Brief 001's idle watch is beaten by a sustained-saturation detector built from activity alone, `bucket(bucket(activity, 0.873), activity) >= 5.731`. It finds the thrashing and degrading workers activity can see, and is slow to do it. Brief 001's flatline is beaten by `run(gain(progress) < 0.005) >= 6`, a flatline that counts only progress beyond the previous high, so a worker that orbits a point cannot reset it.

**A warm-up guard.** `min(receipt, staleness(receipt) >= 19.758)` will not alarm before the first committed receipt, because silence before any work has committed is not evidence of a stall. Against brief 002's long timer it trades three catches for eight fewer false alarms, and reacts later.

**An honest correction to the old scoring.** Briefs 001 and 002 counted any alarm after onset as a catch. Here a fault the card's sensors cannot see is not scored, and an alarm on one is labelled luck: brief 001's flatline and debt each have such alarms. The red team works the same way. A champion is "fooled" only by a false alarm, or by missing a fault its own sensors could see.

**Outside the world contract, the frontier timer is scale-free but noise-fragile.** After sealing, four stresses rewrite the held-out episodes and their healthy twins alike, from brief 001's own unfinished list: noisier progress, progress at half scale, missing progress samples, and waits the controller fails to declare ([`stress.mjs`](../../../tools/rain-workshop/engine/stress.mjs)). Halving every progress movement leaves `staleness(progress) >= 6` exactly where it was, because it asks only whether progress set a new high, never by how much. Under the same stress, brief 001's debt instrument catches 2 of 72 with 206 false or early alarms, and the engine's own magnitude threshold, `run(gain(progress) < 0.005) >= 6`, falls from 56 to 33 catches. Four times the sensor noise is another matter: the frontier timer's false or early alarms go from 3 to 48, because one high spike sets a mark that real progress cannot beat for a while. Undeclared waits raise false alarms for every card, prior art included. That is a limit of the controller contract, not of any one invention.

**Round two: robustness bought with patience, not invented.** Round one's noise result motivated a second round. Noisy copies of the development episodes join the training world, four searches run under new seals, and everything is judged on a held-out stream generated only afterwards. On that fresh stream, round one's frontier timer gives 51 false or early alarms under four times the noise. Three round-two leads are frontier timers again, with thresholds of 8 to 10 ticks instead of 6, and give 6 to 12. The fourth fell back to a receipt timer. One lead smooths progress first (`staleness(ema(progress, 0.908)) >= 10`), which looked like the spike-proof frontier this brief asked for. Its own ablation says otherwise: without the smoothing it catches one fault fewer, with no more false alarms, on its training world. The robustness came from waiting longer. On the fresh episodes as generated, mean delay rises by 2.4 to 3.6 ticks, and five or six fewer faults are caught. The engine re-tuned an old idea rather than inventing a new one, and the record says so. A spike-proof frontier is still open.

**Round three: one reviewed operator offered, and declined.** Round two left a spike-proof frontier open, so one primitive was proposed after reading it: `winmed`, the lower median of the last few readings. It went in as version 2 of the language, through the reviewed path, with a test designed to break it. That test checks that a lone spike on a flat line never reaches the output, that every output is a reading the operator was given, that it cannot see ahead, that a step shows exactly half a window late, rounded down, and that a missing reading is skipped rather than read as zero. Rounds one and two are pinned to version 1, and their records are unchanged. Four searches then ran with the same noisy training world under new seals, judged on a third held-out stream generated afterwards. Only 3 of 39 useful elites use the median, all of them on activity, none on progress, and no lead uses it. Three leads are progress frontier timers again, with thresholds of 9.0, 9.4 and 13 ticks. Staleness counts whole ticks, so the 9.0 lead (`>= 8.997`) is the same instrument as round two's `>= 8.001`, with identical results. The most patient gives one false or early alarm under four times the noise, where round one's lead gives 41, but catches 53 faults to 63 and waits 19.0 ticks to 11.7. The fourth lead is a receipt timer that can only alarm on a frame whose receipt reading is a non-zero number (`(staleness(receipt) >= (15 + 3)) and receipt`). It catches 99 of 104, the most of any card in this round, with 19 false or early alarms to brief 002's 23, but takes 16.1 ticks to 13.9, so it does not dominate. Occam's pass does not fold constants, which is why `15 + 3` survives. Given the median, the searches did not use it to protect the frontier. That is what these runs show, not that no spike-proof frontier exists.

**No overall winner.** Brief 002's long fixed receipt timer still catches the most held-out faults, 96 of 104. Every invention trades catches, false alarms and delay differently, and none is a release candidate. The lead is the card that makes the best use of what its own sensors can see, not the one that sees the most. The niche table keeps both kinds in view. This bench was designed by the people who wrote the engine, so it is designed evidence, not independent validation.

## Run it

From the repository root with Node 22.18+ (or Bun). No install, no network, no credentials:

```sh
node --test tools/rain-workshop/engine/self-check.mjs     # ~1 minute, includes full reproduction
node tools/rain-workshop/engine/cli.mjs verify            # re-run the search; byte-for-byte check
node tools/rain-workshop/engine/cli.mjs invent --seed 7 --generations 30 > /tmp/engine.json
node tools/rain-workshop/engine/cli.mjs explain my-card.json
node tools/rain-workshop/engine/cli.mjs try my-card.json  # development episodes only
```

[`results.json`](results.json) and the tables below are written together by `cli.mjs write` and checked by `cli.mjs verify`; never edit either by hand. To change a number, change the engine or its bench, and the record moves with it.

## Results

Faults are counted per episode and alarms are first alarms. An alarm before onset, or on a healthy control, is false or early, and never later counts as a catch. Mean delay is measured among catches. A fault invisible to a card's own sensors (it reads the same as its healthy twin on those channels) is reported beside the score, not counted as a miss. A card reads one slot per channel per tick, so cards on more sensors spend more measurement; compare within a niche, or count the sensors.

<!-- invention-engine:tables:start (written by cli.mjs write) -->

#### Prior art, transcribed and re-tested

| Prior instrument   | Brief | Formula                                                                      | Held-out faults caught, of those its sensors can see    | False or early alarms | Mean delay |
| ------------------ | ----- | ---------------------------------------------------------------------------- | ------------------------------------------------------- | --------------------- | ---------- |
| idle-5-10          | 001   | `(run((activity < 0.15)) >= 5)`                                              | 0/32 · 72 invisible to its sensors                      | 27                    | —          |
| flatline-8-10      | 001   | `(run((delta(progress) < 0.01)) >= 8)`                                       | 19/72 · 32 invisible to its sensors (7 alarmed by luck) | 115                   | 7.842      |
| debt-8-10          | 001   | `(bucket(1, min(8, (gain(progress) / 0.01))) >= 8)`                          | 16/72 · 32 invisible to its sensors (4 alarmed by luck) | 186                   | 5.625      |
| receipt-fixed      | 002   | `(staleness(receipt) >= 9)`                                                  | 60/104                                                  | 99                    | 7.533      |
| receipt-fixed-long | 002   | `(staleness(receipt) >= 16)`                                                 | 96/104                                                  | 19                    | 14.948     |
| receipt-cadence    | 002   | `(staleness(receipt) >= (else(min(16, max(10, cadence(receipt))), 10) + 3))` | 84/104                                                  | 39                    | 11.452     |

#### What the engine invented

| Niche (sensors · speed)             | Invention                                                                      | Kind (share of development first alarms unlike the nearest prior instrument) | Held-out faults caught, of those its sensors can see    | False or early alarms | Mean delay | Beats on held-out     | Beaten on held-out by |
| ----------------------------------- | ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------- | --------------------- | ---------- | --------------------- | --------------------- |
| activity+progress+receipt · patient | `((staleness(progress) >= 6) - min(receipt, ((progress - 0.01) >= activity)))` | new behaviour (0.445 vs prior-idle-5)                                        | 49/104                                                  | 2                     | 12.143     | —                     | —                     |
| activity+progress+receipt · slow    | `((staleness(progress) >= 8) - min(receipt, ((progress - 0.01) >= activity)))` | new behaviour (0.445 vs prior-idle-5)                                        | 47/104                                                  | 1                     | 15.149     | —                     | —                     |
| activity+progress · slow            | `(bucket(activity, (gain(progress) / 0.01)) >= 16)`                            | new behaviour (0.578 vs prior-idle-5)                                        | 51/72 · 32 invisible to its sensors (8 alarmed by luck) | 46                    | 21.49      | —                     | —                     |
| activity+receipt · prompt           | `min((staleness(receipt) - cadence(receipt)), activity)`                       | new behaviour (0.484 vs prior-idle-5)                                        | 62/104                                                  | 20                    | 5.032      | prior-receipt-fixed-9 | —                     |
| activity · fast                     | `bucket(activity, 0.896)`                                                      | new behaviour (0.352 vs prior-idle-5)                                        | 28/32 · 72 invisible to its sensors                     | 37                    | 0.536      | —                     | —                     |
| activity · slow                     | `(bucket(bucket(activity, 0.873), activity) >= 5.731)`                         | new behaviour (0.227 vs prior-idle-5)                                        | 31/32 · 72 invisible to its sensors (2 alarmed by luck) | 2                     | 20.742     | prior-idle-5          | —                     |
| progress+receipt · patient          | `((staleness(progress) >= 6) - min(receipt, 0.5))`                             | new behaviour (0.453 vs prior-idle-5)                                        | 52/104                                                  | 3                     | 11.173     | —                     | —                     |
| progress+receipt · slow             | `((staleness(progress) >= 7.585) - (progress >= receipt))`                     | new behaviour (0.453 vs prior-idle-5)                                        | 51/104                                                  | 1                     | 14.176     | —                     | —                     |
| progress · patient                  | `(staleness(progress) >= 6)`                                                   | new behaviour (0.453 vs prior-idle-5)                                        | 53/72 · 32 invisible to its sensors                     | 3                     | 11.038     | —                     | —                     |
| progress · prompt                   | `(run((gain(progress) < 0.005)) >= 6)`                                         | new behaviour (0.508 vs prior-flatline-8-10)                                 | 56/72 · 32 invisible to its sensors (7 alarmed by luck) | 64                    | 5.696      | prior-flatline-8-10   | —                     |
| progress · slow                     | `(staleness(progress) >= 7.536)`                                               | new behaviour (0.453 vs prior-idle-5)                                        | 50/72 · 32 invisible to its sensors                     | 2                     | 13.24      | —                     | —                     |
| receipt · patient                   | `(staleness(receipt) >= 13.522)`                                               | rediscovery (0.047 vs prior-receipt-fixed-16)                                | 95/104                                                  | 22                    | 12.095     | —                     | —                     |
| receipt · prompt                    | `(staleness(receipt) - cadence(receipt))`                                      | new behaviour (0.484 vs prior-idle-5)                                        | 62/104                                                  | 20                    | 5.032      | prior-receipt-fixed-9 | —                     |
| receipt · slow                      | `min(receipt, (staleness(receipt) >= 19.758))`                                 | new behaviour (0.578 vs prior-receipt-fixed-16)                              | 93/104                                                  | 11                    | 19.151     | —                     | —                     |

#### What each sensor can see at all

| Held-out family                | Faults | Visible to activity | Visible to progress | Visible to receipt | Visible to activity+progress |
| ------------------------------ | ------ | ------------------- | ------------------- | ------------------ | ---------------------------- |
| degrade (never seen in search) | 24     | 24                  | 24                  | 24                 | 24                           |
| orbit                          | 8      | 0                   | 8                   | 8                  | 8                            |
| phantom (never seen in search) | 24     | 0                   | 0                   | 24                 | 0                            |
| replay                         | 8      | 0                   | 0                   | 8                  | 0                            |
| reset (never seen in search)   | 24     | 0                   | 24                  | 24                 | 24                           |
| stall                          | 8      | 0                   | 8                   | 8                  | 8                            |
| thrash                         | 8      | 8                   | 8                   | 8                  | 8                            |

#### Independent searches

| Search seed | Lead invention (chosen before held-out) | Held-out faults caught, of those its sensors can see | False or early alarms | Mean delay |
| ----------- | --------------------------------------- | ---------------------------------------------------- | --------------------- | ---------- |
| 3           | `(staleness(progress) >= 6)`            | 53/72 · 32 invisible to its sensors                  | 3                     | 11.038     |
| 1003        | `(staleness(progress) >= 8)`            | 50/72 · 32 invisible to its sensors                  | 2                     | 13.24      |
| 2003        | `(staleness(progress) >= 7.657)`        | 50/72 · 32 invisible to its sensors                  | 2                     | 13.24      |
| 3003        | `(staleness(progress) >= 7.378)`        | 50/72 · 32 invisible to its sensors                  | 2                     | 13.24      |

| Idea found by independent searches (constants abstracted) | Seeds  |
| --------------------------------------------------------- | ------ |
| `staleness(progress)`                                     | 4 of 4 |
| `ge(staleness(progress),k)`                               | 4 of 4 |

#### Outside the world contract (faults caught of those visible · false or early alarms)

| Card                                                                           | Held-out as generated | progress noise ×4 | progress at half scale | progress dropout 15% | undeclared waits |
| ------------------------------------------------------------------------------ | --------------------- | ----------------- | ---------------------- | -------------------- | ---------------- |
| `(run((activity < 0.15)) >= 5)`                                                | 0/32 · 27             | 0/32 · 27         | 0/32 · 27              | 0/32 · 27            | 0/32 · 27        |
| `(run((delta(progress) < 0.01)) >= 8)`                                         | 19/72 · 115           | 30/72 · 47        | 14/72 · 174            | 24/72 · 83           | 19/72 · 138      |
| `(bucket(1, min(8, (gain(progress) / 0.01))) >= 8)`                            | 16/72 · 186           | 14/72 · 188       | 2/72 · 206             | 26/72 · 164          | 10/72 · 194      |
| `(staleness(receipt) >= 9)`                                                    | 60/104 · 99           | 60/104 · 99       | 60/104 · 99            | 60/104 · 99          | 50/104 · 130     |
| `(staleness(receipt) >= 16)`                                                   | 96/104 · 19           | 96/104 · 19       | 96/104 · 19            | 96/104 · 19          | 92/104 · 46      |
| `(staleness(receipt) >= (else(min(16, max(10, cadence(receipt))), 10) + 3))`   | 84/104 · 39           | 84/104 · 39       | 84/104 · 39            | 84/104 · 39          | 74/104 · 73      |
| `((staleness(progress) >= 6) - min(receipt, ((progress - 0.01) >= activity)))` | 49/104 · 2            | 59/104 · 39       | 52/104 · 2             | 45/104 · 2           | 49/104 · 43      |
| `((staleness(progress) >= 8) - min(receipt, ((progress - 0.01) >= activity)))` | 47/104 · 1            | 59/104 · 10       | 50/104 · 1             | 39/104 · 1           | 48/104 · 34      |
| `(bucket(activity, (gain(progress) / 0.01)) >= 16)`                            | 51/72 · 46            | 51/72 · 48        | 45/72 · 77             | 52/72 · 32           | 52/72 · 54       |
| `min((staleness(receipt) - cadence(receipt)), activity)`                       | 62/104 · 20           | 62/104 · 20       | 62/104 · 20            | 62/104 · 20          | 70/104 · 44      |
| `bucket(activity, 0.896)`                                                      | 28/32 · 37            | 28/32 · 37        | 28/32 · 37             | 28/32 · 37           | 27/32 · 38       |
| `(bucket(bucket(activity, 0.873), activity) >= 5.731)`                         | 31/32 · 2             | 31/32 · 2         | 31/32 · 2              | 31/32 · 2            | 32/32 · 2        |
| `((staleness(progress) >= 6) - min(receipt, 0.5))`                             | 52/104 · 3            | 63/104 · 45       | 52/104 · 3             | 48/104 · 3           | 52/104 · 50      |
| `((staleness(progress) >= 7.585) - (progress >= receipt))`                     | 51/104 · 1            | 62/104 · 11       | 51/104 · 1             | 44/104 · 0           | 54/104 · 35      |
| `(staleness(progress) >= 6)`                                                   | 53/72 · 3             | 61/72 · 48        | 53/72 · 3              | 49/72 · 3            | 47/72 · 51       |
| `(run((gain(progress) < 0.005)) >= 6)`                                         | 56/72 · 64            | 50/72 · 100       | 33/72 · 131            | 57/72 · 51           | 43/72 · 105      |
| `(staleness(progress) >= 7.536)`                                               | 50/72 · 2             | 62/72 · 12        | 50/72 · 2              | 43/72 · 1            | 46/72 · 42       |
| `(staleness(receipt) >= 13.522)`                                               | 95/104 · 22           | 95/104 · 22       | 95/104 · 22            | 95/104 · 22          | 86/104 · 57      |
| `(staleness(receipt) - cadence(receipt))`                                      | 62/104 · 20           | 62/104 · 20       | 62/104 · 20            | 62/104 · 20          | 70/104 · 44      |
| `min(receipt, (staleness(receipt) >= 19.758))`                                 | 93/104 · 11           | 93/104 · 11       | 93/104 · 11            | 93/104 · 11          | 98/104 · 28      |

#### Round two: noise in the training world, a fresh held-out stream (caught of visible · false or early alarms)

| Card                                                | Why it is here             | as generated | progress noise ×4 | progress at half scale |
| --------------------------------------------------- | -------------------------- | ------------ | ----------------- | ---------------------- |
| `(staleness(progress) >= 6)`                        | round one lead (seed 3)    | 53/72 · 3    | 64/72 · 51        | 53/72 · 3              |
| `(run((activity < 0.15)) >= 5)`                     | prior art, brief 001       | 0/32 · 23    | 0/32 · 23         | 0/32 · 23              |
| `(run((delta(progress) < 0.01)) >= 8)`              | prior art, brief 001       | 32/72 · 112  | 33/72 · 59        | 16/72 · 171            |
| `(bucket(1, min(8, (gain(progress) / 0.01))) >= 8)` | prior art, brief 001       | 10/72 · 189  | 10/72 · 190       | 1/72 · 207             |
| `(staleness(receipt) >= 16)`                        | prior art, brief 002       | 89/104 · 27  | 89/104 · 27       | 89/104 · 27            |
| `(staleness(progress) >= 8.001)`                    | round two lead (seed 3)    | 48/72 · 0    | 53/72 · 11        | 48/72 · 0              |
| `(staleness(ema(progress, 0.908)) >= 10)`           | round two lead (seed 1003) | 47/72 · 0    | 53/72 · 6         | 47/72 · 0              |
| `(staleness(progress) > (7.784 + activity))`        | round two lead (seed 2003) | 48/72 · 0    | 53/72 · 12        | 48/72 · 0              |
| `(staleness(receipt) >= 19.561)`                    | round two lead (seed 3003) | 91/104 · 19  | 91/104 · 19       | 91/104 · 19            |

| Round two lead                               | With this part removed             | Δ faults caught | Δ false alarms | Δ mean delay |
| -------------------------------------------- | ---------------------------------- | --------------- | -------------- | ------------ |
| `(staleness(progress) >= 8.001)`             | `staleness(progress)`              | -93             | 247            | -13.309      |
| `(staleness(progress) >= 8.001)`             | `(progress >= 8.001)`              | -94             | -4             | —            |
| `(staleness(ema(progress, 0.908)) >= 10)`    | `staleness(ema(progress, 0.908))`  | -94             | 249            | -15.242      |
| `(staleness(ema(progress, 0.908)) >= 10)`    | `(ema(progress, 0.908) >= 10)`     | -95             | -2             | —            |
| `(staleness(ema(progress, 0.908)) >= 10)`    | `(staleness(progress) >= 10)`      | -1              | 0              | 0.141        |
| `(staleness(progress) > (7.784 + activity))` | `staleness(progress)`              | -93             | 247            | -13.191      |
| `(staleness(progress) > (7.784 + activity))` | `(7.784 + activity)`               | -94             | 252            | —            |
| `(staleness(progress) > (7.784 + activity))` | `(progress > (7.784 + activity))`  | -94             | -4             | —            |
| `(staleness(progress) > (7.784 + activity))` | `(staleness(progress) > 7.784)`    | 0               | 4              | -2.01        |
| `(staleness(progress) > (7.784 + activity))` | `(staleness(progress) > activity)` | -93             | 247            | -13.191      |
| `(staleness(receipt) >= 19.561)`             | `staleness(receipt)`               | -122            | 242            | —            |
| `(staleness(receipt) >= 19.561)`             | `(receipt >= 19.561)`              | -122            | 6              | —            |

#### Round three: the same, with one reviewed operator added (caught of visible · false or early alarms)

| Card                                                | Why it is here               | as generated | progress noise ×4 | progress at half scale |
| --------------------------------------------------- | ---------------------------- | ------------ | ----------------- | ---------------------- |
| `(staleness(progress) >= 6)`                        | round one lead (seed 3)      | 57/72 · 1    | 63/72 · 41        | 57/72 · 1              |
| `(staleness(progress) >= 8.001)`                    | round two lead (seed 3)      | 49/72 · 0    | 64/72 · 14        | 49/72 · 0              |
| `(staleness(ema(progress, 0.908)) >= 10)`           | round two lead (seed 1003)   | 50/72 · 0    | 60/72 · 5         | 50/72 · 0              |
| `(staleness(progress) > (7.784 + activity))`        | round two lead (seed 2003)   | 49/72 · 0    | 64/72 · 15        | 49/72 · 0              |
| `(staleness(receipt) >= 19.561)`                    | round two lead (seed 3003)   | 97/104 · 17  | 97/104 · 17       | 97/104 · 17            |
| `(run((activity < 0.15)) >= 5)`                     | prior art, brief 001         | 0/32 · 26    | 0/32 · 26         | 0/32 · 26              |
| `(run((delta(progress) < 0.01)) >= 8)`              | prior art, brief 001         | 27/72 · 105  | 25/72 · 41        | 13/72 · 176            |
| `(bucket(1, min(8, (gain(progress) / 0.01))) >= 8)` | prior art, brief 001         | 10/72 · 193  | 10/72 · 195       | 0/72 · 208             |
| `(staleness(receipt) >= 16)`                        | prior art, brief 002         | 97/104 · 23  | 97/104 · 23       | 97/104 · 23            |
| `(staleness(progress) >= 13)`                       | round three lead (seed 3)    | 46/72 · 0    | 53/72 · 1         | 46/72 · 0              |
| `((staleness(receipt) >= (15 + 3)) and receipt)`    | round three lead (seed 1003) | 99/104 · 19  | 99/104 · 19       | 99/104 · 19            |
| `(staleness(progress) >= 9.357)`                    | round three lead (seed 2003) | 49/72 · 0    | 62/72 · 7         | 49/72 · 0              |
| `(staleness(progress) >= 8.997)`                    | round three lead (seed 3003) | 49/72 · 0    | 64/72 · 14        | 49/72 · 0              |

| Round three lead                                 | With this part removed                     | Δ faults caught | Δ false alarms | Δ mean delay |
| ------------------------------------------------ | ------------------------------------------ | --------------- | -------------- | ------------ |
| `(staleness(progress) >= 13)`                    | `staleness(progress)`                      | -90             | 250            | -21.033      |
| `(staleness(progress) >= 13)`                    | `(progress >= 13)`                         | -91             | -1             | —            |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `(staleness(receipt) >= (15 + 3))`         | -2              | 4              | 0.1          |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `(staleness(receipt) and receipt)`         | -122            | 240            | -15.706      |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `((15 + 3) and receipt)`                   | -122            | 240            | -16.706      |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `((receipt >= (15 + 3)) and receipt)`      | -126            | 14             | —            |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `((staleness(receipt) >= 15) and receipt)` | 0               | 12             | -3.412       |
| `((staleness(receipt) >= (15 + 3)) and receipt)` | `((staleness(receipt) >= 3) and receipt)`  | -108            | 216            | -14.428      |
| `(staleness(progress) >= 9.357)`                 | `staleness(progress)`                      | -93             | 249            | -15.383      |
| `(staleness(progress) >= 9.357)`                 | `(progress >= 9.357)`                      | -94             | -2             | —            |
| `(staleness(progress) >= 8.997)`                 | `staleness(progress)`                      | -93             | 247            | -13.309      |
| `(staleness(progress) >= 8.997)`                 | `(progress >= 8.997)`                      | -94             | -4             | —            |

3 of 39 useful round-three elites use `winmed`.

| Seed | Niche                    | Useful elite that uses `winmed`                                                 |
| ---- | ------------------------ | ------------------------------------------------------------------------------- |
| 3    | activity+progress · slow | `(staleness((progress - gain(winmed(activity, 2)))) >= 14.802)`                 |
| 2003 | activity · patient       | `(winmed((-0.011 + activity), 27) >= 0.693)`                                    |
| 3003 | activity+receipt · slow  | `(staleness(receipt) > (min(17, max(10, staleness(winmed(activity, 3)))) + 3))` |

#### The lead invention, taken apart (development episodes only)

| Lead with this part removed | Δ faults caught | Δ false alarms | Δ mean delay |
| --------------------------- | --------------- | -------------- | ------------ |
| `staleness(progress)`       | -46             | 122            | -7.617       |
| `(progress >= 6)`           | -47             | -1             | —            |

#### The lead invention's lineage

| Generation | Variation                              | Card                          |
| ---------- | -------------------------------------- | ----------------------------- |
| 0          | prior-art:brief-002:receipt-fixed-long | `(staleness(receipt) >= 16)`  |
| 1          | constant                               | `(staleness(receipt) >= 19)`  |
| 8          | constant                               | `(staleness(receipt) >= 18)`  |
| 13         | constant                               | `(staleness(receipt) >= 15)`  |
| 18         | crossover                              | `(staleness(progress) >= 15)` |
| 23         | crossover                              | `(staleness(progress) >= 6)`  |

<!-- invention-engine:tables:end -->

## What this does not show

- **Designed fixtures.** The world, the families and the genome bounds are in [`world.mjs`](../../../tools/rain-workshop/engine/world.mjs). Whoever reads it knows the generator. Held-out families are unseen by the search, not by its authors.
- **The fitness is a choice.** Weights are fixed in `engine.mjs` (`WEIGHTS`) and sealed into the search digest. Another weighting picks other leads; the archive keeps the alternatives in view.
- **Novelty is measured against this lab's prior art only.** A distance of 0.45 from brief 001 says nothing about the monitoring literature.
- **The red team is bounded by the genome.** It can only stress what the world contract allows, and a healthy worker slowed to one commit every 42 ticks is legitimately hard to tell from a stall.
- **Nothing here is approved for a live system.** A card that alarms is a prompt for a person to inspect, never an instruction to act.

Next: give the language and a frozen card to an outside builder with outcome-labelled logs, and run the progress frontier timer and the guarded receipt timer against their own fixed timeouts at the same measurement budget. A spike-proof frontier stays open; the next candidate should come from a failure in those logs, not from this bench. Briefs 001 and 002, with their negative results, stay as they are.
