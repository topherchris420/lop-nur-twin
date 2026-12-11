# Read & Respond

[Open the browser exhibit](https://lop-nur-twin.vercel.app/read-respond). No accounts,
required downloads, electrodes, WebGL, personal data, or live fly services are involved.

This is a synthetic teaching model, separate from the live Eva and ECHO systems
and the [BANC offline rehearsal](https://github.com/topherchris420/lop-nur-twin/pull/226).
It contains no recorded or connectome-derived neural activity and has no device
interface. The biological analogy is read-out followed by stimulation, not a
claim of biological realism or clinical usefulness. For a human research
example, see [Flesher et al. (2021)](https://doi.org/10.1126/science.abi7262).

## What to try

1. Use the pre-movement traces to predict escape. The decoder makes its own
   call. Reveal the untreated outcome, including misses.
2. Compare two runs from the same in-memory checkpoint, including the same
   random stream. Try a forced virtual pulse, then try gating the pulse on the
   decoder's output. If it predicts no escape, the gated branch matches sham.
3. Change the held-out seed. Seed 1010 was selected for teaching: sham does not
   escape within 32 ticks; the forced pulse crosses the threshold at tick 13.
   That is an example, not a population effect estimate.

### Compare the full set

In **Explore the full set**, switch between **Always pulse** and **Decoder
decides**. Each trial appears once under the selected rule. Open a group and
choose a seed to see its paired traces. These examples reveal the outcome up
front. Use **Observe** for a blind prediction.

A pulse can bring an escape into the response window or change its timing.
The unchanged group means the same first escape tick or no escape in either
run. The traces can still differ. A withheld pulse is counted separately.
The groups come from the same paired replay function used for downloads.
They describe this finite synthetic set.

## Reproduce the model

The code is in [model.ts](../src/bethesda/readRespond/model.ts). A two-state leaky
circuit receives a seeded latent cue and additive noise during a 24-tick read
window, in which motion is disabled. The sole decoder feature is the mean of the
last eight motor-activity samples. A one-dimensional threshold is calibrated by
maximizing accuracy on seeds 1–128 against the untreated trajectory labels.
The majority baseline uses the same calibration split. Seeds 1001–1096 are
reserved for scoring; future motion, latent input, and treatment flags are not
decoder inputs. The split is by trial, not by adjacent ticks.

Each response runs for 32 ticks. After the read window, positive motor activity
above 0.93 feeds the movement state; escape is defined as reaching 1.2 distance
units. The intervention adds 0.85 **arbitrary model units** to the first sensory
update. No voltage, dose, or stimulation protocol is implied. Its effect is
causal only within this explicitly specified toy model. The feedback rule is a
single decoder-gated intervention, not a continuous adaptive controller.

After the repository's locked dependency install, run:

```sh
npm run test:run -- src/bethesda/readRespond/model.test.ts
node --import ./scripts/ts-hooks.mjs --input-type=module -e 'import {benchmark} from "./src/bethesda/readRespond/model.ts"; console.log(benchmark())'
```

The fixed synthetic set gives 82/96 correct versus 52/96 for the baseline:
35 detected escapes, 9 missed escapes, 5 false alarms, and 47 correct
rejections. These are deterministic demonstration results from a planted
generator, not independent validation. A connectome follow-up would need
separate, offline research copies and predeclared targets, timing, and controls.

### Verify a downloaded paired replay

After **Compare paired runs**, choose **Download paired replay**. This creates
a local JSON file with the schema and model versions, held-out seed, selected
rule, decoder prediction and threshold, pre-response samples, and both response
traces and outcomes. It includes no visitor prediction or personal data. Nothing
is uploaded.

Choose the file under **Verify a replay** in the exhibit. A match lets you open
the regenerated pair. The browser reads at most 64 KiB plus one byte for
overflow detection, and checks the complete parsed data including all sample
values. Key order and whitespace can change. Extra or missing fields fail.
The file never leaves the browser.

The command line runs the same verifier. From the repository root with Node 22.18 or later, run

```sh
node scripts/run-ts.mjs scripts/verify-read-respond-replay.ts /path/to/read-respond-1010-pulse.json
```

The verifier refits the decoder and regenerates all three traces from the seed.
It exits nonzero when a supported replay does not match, or when a version,
seed or rule is unsupported. A match verifies reproduction of this synthetic
model, not provenance or biological validity.
