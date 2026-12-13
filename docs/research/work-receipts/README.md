# Did anything actually finish?

R.A.I.N. invention brief 002 · offline, synthetic · human review required

The Missing Instrument looked for progress in a moving signal. Here we make that signal identical for a slow, healthy batch worker and a worker stuck repeating the same job. The project is not to turn up a threshold. It is to find a better thing to measure.

## Both instruments get two measurements

The earlier detector sees activity and numeric progress. The receipt versions keep activity and replace progress with a sequence number from a **trusted task controller**, incremented only after an item commits. Ordinary retries are duplicates or older IDs, not evidence of completion. The controller’s work/wait flag is shared and not counted as a measurement. All policies are charged for both slots, including missing observations and slots they elect not to use. A missing receipt is null; it is not the same as an observed unchanged receipt. Use one ordered stream per worker run; a new run needs a new instrument.

A proposal combines three reviewed parts: a committed-sequence sensor, a fixed or recent-cadence memory, and an inspect-after-silence alarm. The strict card cannot run code, make a request, invoke an actuator, or approve the instrument. The caller can inspect an alarm; silence is recorded as unresolved, not certified healthy. A fresh receipt is evidence of one completed item under the controller contract, not proof of overall health.

## What the synthetic bench found

In 20 matched healthy/fault pairs, the earlier detector’s input is byte-identical across each pair. It alarms on all 20 stalled or replaying workers, but also all 20 matched healthy workers. Both fixed receipt timers and the adaptive timer alarm on all 20 receipt-visible faults and none of their healthy twins. No threshold on the old channels could have matched that separation on these pairs.

Another 20 matched pairs have receipt delivery drop out at the fault boundary. Their receipt inputs are also identical, and all receipt policies correctly abstain rather than declare either healthy or failed. **Those 20 known synthetic faults are misses, not successes.** Other controls include deliberately waiting and an unexpected shift to slower healthy work.

| Instrument                    | Faults detected / 40 | False or premature alarms | No post-boundary evidence or alarm | Mean delay among catches |
| ----------------------------- | -------------------: | ------------------------: | ---------------------------------: | -----------------------: |
| Prior Progress Debt           |                   40 |                        80 |                                  0 |              10.00 ticks |
| Fixed receipt timer, 9 ticks  |                   20 |                        20 |                                 40 |               5.35 ticks |
| Fixed receipt timer, 16 ticks |                   20 |                         6 |                                 40 |              12.35 ticks |
| Adaptive receipt timer        |                   20 |                        16 |                                 40 |               9.35 ticks |

Each row used 20,160 slots across 120 cases, evaluated in 20 matched seed blocks. A tick with no receipt and no alarm is unresolved. The export separates that from whether a case ever raised an alert or showed a new receipt after the scoring boundary. The simple long fixed timer had the fewest false alarms in this fixture; the adaptive version was quicker but worse after the healthy cadence shift. No configuration is the overall winner. Both timing baselines get exactly the same receipts as the adaptive version. This is designed evidence of observability and a delay/false-alarm tradeoff, not independent validation, a product release, or a claim that an increasing receipt cannot be forged.

## Hand the kit to another builder

From the repo root with Node 22.18+:

```sh
node --test tools/rain-workshop/receipts/self-check.mjs
node tools/rain-workshop/receipts/bench.mjs benchmark > receipt-benchmark.json
node tools/rain-workshop/receipts/bench.mjs kit > receipt-witness.json
node tools/rain-workshop/receipts/verify.mjs < receipt-witness.json
```

To move the kit, copy the exported JSON, [instrument.mjs](../../../tools/rain-workshop/receipts/instrument.mjs), and [verify.mjs](../../../tools/rain-workshop/receipts/verify.mjs) to a folder together. The JSON carries the proposal, measurement contract, and four trace witnesses with expected outputs. The verifier refuses a disagreement; it checks local reproducibility, not external attestation. No dependencies, network, or credentials. For a new data source, adapt each equally spaced sample to an object with mode (work/wait), activity (0–1), and receipt (run-local nonnegative integer or null). Start a fresh instrument for a new run. Report cases where receipt delivery is too sparse or untrustworthy. Never advance the receipt on attempted work alone.

Next test: give the kit and a locked policy to an outside builder, have them supply a separate labeled source with real batch completions and delays, and compare against their fixed timeout at the same budget. Keep the original [Missing Instrument](../the-missing-instrument/README.md) and its negative results intact. No live state, animals, people, or model calls are involved.
