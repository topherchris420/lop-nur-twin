# The Missing Instrument

R.A.I.N. invention brief 001 · offline prototype · human review required

**Build a sensor that notices work has stopped even while the machine looks busy.** A machine that circles a waypoint, retries a step, or moves behind the same wall can look active to an uptime meter. An operator who deliberately paused it should not get paged.

This is an independent Vers3Dynamics workshop, not an SRI/PARC affiliation or a claim of novelty in monitoring research. ECHO’s collision is the design prompt, not training or test data. Nothing reads or writes the live garden, Eva, ECHO, sealed experiments, or production.

## Try the instrument

From the repository root with Node 22.18+: no install, model calls, or credentials.

```sh
node tools/rain-workshop/cli.mjs read docs/research/the-missing-instrument/proposal.json docs/research/the-missing-instrument/trace.json
node tools/rain-workshop/cli.mjs summary
node tools/rain-workshop/cli.mjs challenge > /tmp/rain-challenge.json
node --test tools/rain-workshop/self-check.mjs
```

The short trace makes progress, then bounces between two readings. Progress Debt first alerts at tick 12. At tick 13 the operator declares a wait and it clears. The [portable detector](../../../tools/rain-workshop/instrument.mjs) has no dependencies and consumes a trace or a frame at a time. For a new world, define a task-relevant scalar progress measurement first; this tool cannot infer what counts as progress.

## Three instruments, one budget

| Prototype                   | What it listens for                                                                                      | Where it can go wrong                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Idle Watch (fixed baseline) | Consecutive low-activity samples                                                                         | Quiet workers look broken; busy loops look healthy.                                   |
| Flatline                    | Consecutive samples without sufficient progress                                                          | Small rebounds can reset the alarm.                                                   |
| Progress Debt               | Each working tick accrues debt. Progress beyond the previous high-water mark pays it down, within a cap. | Slow healthy progress can incur debt. A bad measurement can move the high-water mark. |

All receive two normalized measurements (activity and progress) once per tick, and the same trusted operator work/wait flag. Each is charged two slots per tick even when it does not use both. Wait resets the instrument. A result is a prompt to inspect, never an instruction to alter a live system.

## Put it on the bench

The development set contains 48 synthetic episodes (stall, bursty progress, intentional wait). The challenge uses 96 disjoint seeds: two fault mechanisms absent from development (orbiting and repeated resets), plus bursty, waiting, slow and quiet controls. The fixture generator is isolated from site and organism RNGs. These are designed fixtures, not independent evidence: the implementer knows the generator. Neither the trace nor the instrument receives the fixture label or fault onset. Every configuration gets 10,752 measurement slots across the challenge. A premature first alert never later counts as a detection; mean delay is measured from onset among detections only.

The proposal grid covers two mechanisms, three patience values and two minimum gains. The selector uses development false or premature alerts first, then catches, then delay. It does not retune on the challenge. All 13 configurations and per-episode outcomes are in the export, alongside digests for both partitions and the proposals.

| Configuration                        | Challenge faults detected | False or premature alerts across 96 episodes |  Mean delay |
| ------------------------------------ | ------------------------: | -------------------------------------------: | ----------: |
| Idle Watch, fixed baseline           |                      0/32 |                                           16 | Not defined |
| Flatline, development-selected       |                      0/32 |                                            9 | Not defined |
| Progress Debt, 8 ticks and gain 0.01 |                     32/32 |                                            8 | 8.313 ticks |

The automatic pick failed both unfamiliar fault types. Progress Debt is the more promising follow-up, **not a validated winner**. It raised eight alerts on 16 slow healthy controls, and pointing to it now uses the challenge results. No prototype is approved for deployment. Next: freeze a revised candidate and simple baseline, vary progress scales, inject measurement dropout and wrong work states, and let another person supply outcome-labeled logs before either design sees them.

## Bring a proposal, not executable code

Proposal JSON is strictly limited to schema 1, a short identifier, mechanism (idle, flatline or debt), patience (2–32), and minimum gain (0.01–0.2). A trace contains 2–4096 equally spaced frames with mode, activity and progress. Missing or out-of-range samples are refused, not silently imputed. There is no shell, remote address, arbitrary expression, or actuator in the proposal language.

The workshop loop is **brief → competing mechanisms → working prototype → adversarial trial → human decision**. The search can propose combinations, not invent an entirely new primitive on its own. A new mechanism needs a reviewed implementation and a test designed to prove it wrong. That is deliberate: the lab can be free to invent without letting an instrument approve itself.
