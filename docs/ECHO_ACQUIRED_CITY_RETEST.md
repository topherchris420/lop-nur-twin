# ECHO acquired search in the city, again: the protocol for a retest on repaired physics

**Status: protocol frozen, NOT RUN.** Research flies only, NOT DEPLOYED. Nothing here
has run on the original individual, a copy of its archive, or the VM. No confirmatory
seed below has been run, by anyone, on any commit. This document fixes, before any
result exists, what will be run, how it will be judged, and what each outcome would
mean. The only flies that have run under it are a six-seed development pilot, kept
apart and reported [below](#the-pilot).

## Why

[Claim 11](RESEARCH_CLAIMS.md#11-a-learned-search-preference-transfers-and-pays) says a
search preference that a fly acquires from its own meals transfers to unseen places,
and that a feeding benefit was not shown. Its city test, on 2026-11-02
([`ECHO_ACQUIRED_BEHAVIOR.md`](ECHO_ACQUIRED_BEHAVIOR.md#the-real-city)), ran 12 paired
seeds (61–72) for 48 simulated hours and found, on day 2, −1.0 meals [−9.5, +6.4] for
the layer against the organism.

Two things keep that from saying much:

- **The physics could trap a fly.** Those flies ran on `digital-fly/8`. The
  [collision study](ECHO_COLLISION.md#research-flies) later found 9 of 12 research flies
  on that physics trapped inside a building within 96 h, and 0 of 12 on `digital-fly/9`
  with the same seeds (and 0 of 12 on each of two further seed sets). The city records
  hold no measure of it, so whether any of the 24 lives was inside a solid cannot be
  read back. A trapped life eats nothing in either arm and can hide a difference.
- **The sample was small for the outcome.** Day-2 meals ranged from 0 to 55. The
  interval runs from about 47% fewer meals to 32% more, which rules out nothing a
  reader would care about.

The register's list of weaknesses asks for this rerun on `digital-fly/9` with new
seeds. This is that rerun's protocol.

## What changed in the harness

`src/bethesda/life/acquired/cityStudy.ts`, the same harness as 2026-11-02, with:

- **Every life is watched for a body inside a solid.** Once a simulated second, the
  body's point is put to the world's `solid` test, as the collision study's probe
  (`scripts/echo-foodless-probe.ts`) did. A _stay_ is 60 seconds or more inside without
  a break, with the time, place and the surface straight above it; a life with a stay
  is _trapped_. These are the collision study's definitions, so "0 of 12" there and
  here mean the same thing. Each period also records its seconds inside and its stays.
- **Each record names its physics** (`FLY_VERSION`), its seconds sampled, its longest
  stretch without a meal (birth and end included) and how long it had gone unfed at
  the end. In the layer's arm each period records how many times the layer has acted.
- **Watching changes nothing.** `cityStudy.test.ts` lives a watched and an unwatched
  life side by side, organism and layer, and finds their periods, state hashes and
  archives identical. The probe's reads move only lookup caches that change no answer;
  a research life is never sealed, so the `untraced` wrapper a checkpointed life needs
  is not used, as it was not in the collision study's probe.
- **`runCity(..., watch = false)`** still produces the 2026-11-02 records' shape.

`src/bethesda/life/acquired/cityRetest.ts` holds the sizing rule, the frozen protocol
and the judge; `scripts/echo-acquired-evaluate.ts` gains `plan-city` and `judge-city`.

## The design

| Item                 | Fixed as                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------- |
| Physics              | `digital-fly/9`; a record naming anything else is invalid                                     |
| City                 | `CITY_CONFIG`: 140 pedestrians, 32 vehicles, 6 buses, 900 statistical                         |
| Arms                 | Each seed lives twice: as the organism, and with the acquired-search layer                    |
| Life                 | 96 simulated hours, a row every 3 h, the body read every simulated second                     |
| Primary outcome      | Meals per day over hours 24–96, layer less organism, by seed                                  |
| Interval             | 95%, by resampling seeds (`interval` in `study.ts`, 4,000 resamples, its fixed seed)          |
| Smallest effect, δ   | 3 meals a day, about a tenth of the repaired organism's 28.9                                  |
| Seeds                | See [the sample](#the-sample)                                                                 |
| Development seeds    | 2001–2006, the pilot only; never pooled with the confirmatory seeds                           |
| Seeds never to reuse | 21–32, 41–52, 61–72, 81–92, 1001–1024, 9001 (acquired); 181–192, 201–212, 301–312 (collision) |

Why hours 24–96 and not day 2: over three days a fly's meals vary far less than over
one. Between the collision study's 36 repaired organism lives, meals per day over hours
24–96 have a spread of 6.2 against 16.3 for day 2 alone, so the same precision needs
roughly a seventh of the seeds. The first day is left out because the arms are the same
fly until the layer has counted three meals and first acts. Day 2 is still reported,
below, so the result can be set beside the 2026-11-02 one.

## The sample

The rule was committed at `aef6a78`, before any pilot life had finished
(`CITY_RETEST_SIZING` in `cityRetest.ts`):

- The paired difference's spread is planned as the larger of (a) √2 times the
  between-fly spread of the collision study's 36 repaired organism lives, the spread if
  the two arms were uncorrelated, and (b) the pilot's own. The 2026-11-02 arms were
  correlated (r = 0.59 on day 2), but lives that ate nothing in both arms, as trapped
  lives do, inflate that, so no correlation is assumed. A pilot can only raise n.
- n is the larger of the normal-approximation pairs for 80% power to show a benefit of
  δ (the interval's low end above 0) and to show equivalence when there is no effect
  (the whole interval inside ±δ), rounded up to a multiple of 4 (four lives to a job).
- Then checked by simulation with the study's own bootstrap interval, 400 studies at
  each n, and raised by 4 until both powers reach 80%.

Applied to the collision study's records and the pilot (`plan-city`, kept as
[`plan.json`](benchmarks/echo-acquired/2026-12-21-pilot/plan.json)):

| Input                                                   | Value                        |
| ------------------------------------------------------- | ---------------------------- |
| Repaired organism lives, meals per day over hours 24–96 | 36 lives, mean 28.9, SD 6.24 |
| Uncorrelated paired spread, √2 × 6.24                   | 8.82                         |
| Pilot paired spread                                     | 1.85, from 6 seeds           |
| Planned spread, the larger                              | 8.82                         |
| Pairs for a benefit of δ, normal approximation          | 67.8                         |
| Pairs for equivalence within ±δ, normal approximation   | 90.8                         |
| Pairs, rounded up to a multiple of 4                    | **96**                       |
| Simulated power at 96, benefit / equivalence            | 0.93 / 0.83                  |

**96 seed pairs, 192 lives: seeds 2101–2196**, each as the organism and with the
layer. This is `CITY_RETEST` in `cityRetest.ts`, and `cityRetest.test.ts` recomputes it
from the committed records, so the seeds cannot move without the test failing. The
pilot's spread was far below the planned one, so by the rule it left n where the
collision records alone put it; it was not used to lower n. If the arms prove as
correlated as in the pilot, the study will be precise well beyond δ; it is sized not to
depend on that.

## Bars

Judged by `judge-city` against `CITY_RETEST` in `cityRetest.ts`, from records made by
one clean commit.

| Bar | Question                           | Reads                                                                                                         |
| --- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| V1  | Is the record complete and valid?  | `complete`: every seed has one record per arm, on `digital-fly/9`, 96 h sampled each second, periods as fixed |
| V2  | Was any life trapped?              | `trapped.organism`, `trapped.layer`: expected empty                                                           |
| P   | Does the layer change meals a day? | `primary.verdict`, from `primary.gain`                                                                        |

The primary verdict is exactly one of:

| Verdict        | When                                    | What it would mean                                                                 |
| -------------- | --------------------------------------- | ---------------------------------------------------------------------------------- |
| `benefit`      | the interval's low end is above 0       | The layer helps a fly eat in the city, on these seeds and this physics             |
| `harm`         | the interval's high end is below 0      | It costs a fly meals                                                               |
| `equivalent`   | the interval lies inside ±3 meals a day | Any effect is smaller than δ: claim 11's "not shown" becomes "absent, to within δ" |
| `inconclusive` | none of these                           | Still not shown either way                                                         |

Fixed in advance as well:

- **Incomplete is reported, not filled.** A missing, duplicated or invalid life is
  listed under `problems`; its seed is dropped from the pair set and never replaced.
  Below 90% of the pairs, the run is reported as failed and its verdict is not used.
- **A trapped life is a finding about the physics, not about the layer.** All pairs
  stay in the primary analysis. `sensitivity.withoutTrapped` repeats it without any
  pair holding a trapped life, and the report says if the verdict differs. A trapped
  life on `digital-fly/9` would also be reported against
  [`ECHO_COLLISION.md`](ECHO_COLLISION.md) as a defect the repair did not cover.
- **Secondary, with no bar:** day-2 meals (to set beside −1.0 [−9.5, +6.4]), net energy
  and recovery bouts per day, each arm's median and longest stretch without a meal,
  how many layer lives the layer acted in and from which hour. None of these can rescue
  or overturn the primary verdict.
- **Once looked at, the seeds are spent.** Any change after that needs new seeds and
  says so. The run's result is reported whichever way it goes, in
  `ECHO_ACQUIRED_BEHAVIOR.md` and the register's claim 11.
- **Nothing here touches the deployed fly.** A `benefit` would not justify adding the
  layer to it; that needs its own explicit authorization.

## The pilot

Seeds 2001–2006, both arms, 96 h, from commit `f4e2fde` with no bundle, on this
session's container (x86_64, Node 22.23.5), four streams at a time, 2026-12-21 02:28 to
04:56Z. Records, hashes and the report (`judge-city --pilot`) are in
[`benchmarks/echo-acquired/2026-12-21-pilot/`](benchmarks/echo-acquired/2026-12-21-pilot/).
It was run to size the sample and to exercise the harness end to end, and it does
neither of those things by being a result. **It is development: six seeds, looked at
while the protocol was still being fixed, and it decides nothing.**

What it showed about the harness:

- Every life ran to 96 h with 345,600 seconds sampled, on `digital-fly/9`.
- **No life was trapped**, and no second was spent inside a solid, in 12 of 12.
- The layer acted in all 6 of its lives, first in the period ending at 3 to 21 h.

What it showed about the outcome, for sizing only:

| Measure, layer less organism, 6 pairs | Organism | Change               |
| ------------------------------------- | -------- | -------------------- |
| Meals per day, hours 24–96            | 18.6     | +6.0 [4.6, 7.3]      |
| Day-2 meals                           | 19.0     | +14.3 [7.2, 21.3]    |
| Net energy per day                    | −3.25 J  | +0.25 J [0.05, 0.46] |
| Recovery bouts per day                | 8.1      | −0.7 [−1.3, −0.0]    |

The layer was ahead in all six pairs. That runs against the 2026-11-02 city null and
is exactly the kind of development reading that did not survive the sealed yard test
([first-meal gain, +362 s in development, −56 s sealed](ECHO_ACQUIRED_BEHAVIOR.md#held-out-result)).
It is reported because it was seen, not as evidence; six seeds and a bootstrap
interval at n = 6, which is too narrow, cannot carry it. The confirmatory run answers
the question.

Two things the pilot turned up that the protocol does not depend on, but that a reader
should know:

- **The organism ate less than the collision study's flies:** 18.6 meals a day over
  hours 24–96, against 28.9 for the 36 repaired lives that sized the sample. Those ran
  on GitHub's Linux arm64 at `d24c23d`, with `echo-foodless-probe.ts`; these on x86_64
  at `f4e2fde`, with this harness. Why was not found out. It does not change n, which
  rests on spread, and the pilot's between-fly spread (about 5) is close to the
  collision study's 6.2. But δ, fixed at 3 meals a day as "about a tenth", is about a
  sixth of this baseline. δ stays 3, as committed.
- **A free fly went longer unfed than any in the collision study:** the longest stretch
  without a meal reached 40.9 h (seed 2003, organism), against 30 h there, with no
  second inside a solid. The 2026-11-02 report's reading of its 30–36 h stretches as
  what a trapped fly leaves is weaker for it: a free fly can do that too.

## Running it

Lives take about 30 s of wall time per simulated hour on one core here (x86_64,
Node 22), so about 50 minutes for each 96 h life.

```bash
E=scripts/echo-acquired-evaluate.ts
# The sample, from the collision study's records and the pilot.
node scripts/run-ts.mjs $E plan-city docs/benchmarks/echo-acquired/2026-12-21-pilot/city-*.jsonl
# One stream: lives in order, one JSON line each, appended.
node scripts/run-ts.mjs $E city --seeds 2101,2102,2103 --arms organism --hours 96 --out a.jsonl
# The report.
node scripts/run-ts.mjs $E judge-city a.jsonl b.jsonl ...
```

### As Hugging Face Jobs

`jobs-city` prints the 24 commands for the confirmatory lives and runs none of them:
four streams a job, each stream one seed living as the organism and then with the
layer, seeds taken from `CITY_RETEST` so they cannot drift from the protocol. Nothing in
the repository launches them or spends anything. A person:

1. Picks the commit: the merged one on `main` that holds `CITY_RETEST` as above, so it
   stays fetchable. Every job runs that same commit, with no bundle.
2. Copies `scripts/echo-acquired-hf-job.py` to `<prefix>/acquired_job.py` in a private
   dataset, which is what each job fetches and runs (as in
   [`ECHO_ACQUIRED_BEHAVIOR.md`](ECHO_ACQUIRED_BEHAVIOR.md#reproducing-it)).
3. Prints and runs the commands:

```bash
node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts jobs-city \
  --commit <full sha> --repo <private dataset> --prefix <run name> > jobs.sh
bash jobs.sh
```

4. Collects and judges, once every part has its `done.json`:

```bash
hf download <private dataset> --repo-type dataset --include "<run name>/results/*" --local-dir runs
node scripts/run-ts.mjs scripts/echo-acquired-evaluate.ts judge-city runs/<run name>/results/part*/s*.jsonl
```

A part that fails is run again whole, under the same `JOB_PART`, after its folder is
deleted from the dataset: a seed with two records in an arm is reported as a problem,
not averaged. Each job runs two 96 h lives a stream, about 75–100 minutes on
`cpu-upgrade` at the earlier jobs' pace, inside a 4 h timeout. At the listed $0.03 an
hour, the 24 jobs come to about $1.20 of run time, an estimate, not a bill.

## Checks

Run on the final code in this session's container (x86_64, Node 22.23.5), all passing:
the full `vitest` suite (276 files, 2,975 passed, 11 skipped), `tsc --noEmit`,
`bun run lint`, `prettier --check .`, `bun run test:evidence`, `claims:check`, and for
the Rust crate, which this does not touch, `cargo clippy --all-targets -D warnings` and
`cargo test --release`. `bun run build`'s browser bundle was not run; nothing here is in
it. No confirmatory life has run.
