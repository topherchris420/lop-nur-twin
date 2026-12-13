# Calibration replay investigation, December 13, 2026

**Exact archive replay remains unresolved.** All old report files, their state
hashes, and the simulator implementation remain unchanged. The new command
correctly exits nonzero when its fresh simulator states differ from the archive.
Matching rounded metrics is not sufficient to declare an exact reproduction.

The exact local producer commits named by these records are preserved in
[`source-history.bundle`](source-history.bundle), with its byte hash and required
base revision in [`source-history.json`](source-history.json). The publication
connector creates new review commits; it does not preserve local commit identities.
This bundle retains those identities without rewriting any experimental receipt.

From a clone containing the recorded base revision, recover the history with:

```sh
git bundle verify docs/research/echo-calibration-replay/source-history.bundle
git fetch docs/research/echo-calibration-replay/source-history.bundle refs/heads/codex/lop-nur-calibration-audit:refs/remotes/research/echo-calibration
git worktree add ../echo-calibration-recorded refs/remotes/research/echo-calibration
```

Compare the bundle's SHA-256 with `source-history.json` before importing it.
The recovered branch contains both audit versions and their unchanged exports.
The current v2 audit and its unresolved result are explained in
[ECHO_CALIBRATION_AUDIT.md](../../ECHO_CALIBRATION_AUDIT.md).

## Evidence

| Run                                                                                      | Environment             | Trials | Archived state hashes matched | Complete legacy metric sets matched | Archived reliability groups matched |
| :--------------------------------------------------------------------------------------- | :---------------------- | -----: | ----------------------------: | ----------------------------------: | :---------------------------------- |
| [Complete diagnostic replay](../../benchmarks/fly-echo-calibration-v1/README.md)         | Node 24.24.0, Linux x64 |    144 |                            76 |                                 144 | 6 of 6                              |
| [Development/full prefix](../../benchmarks/fly-echo-calibration-node22-subset/README.md) | Node 22.18.0, Linux x64 |      4 |                             1 |                                   4 | Not applicable to a seed subset     |

Both exports include the raw observations, source-file checksums, source commit,
runtime, platform, exact selection, report, and manifest. The original archive
identifies producing commit `3e4ba594aa74deb03933c8371f9454cac9d3d731`
and a Node command, but does not identify the Node patch release or platform.
The legacy transitive simulator digest still matches
`3a440f60616f2e78515dcf03a3cc689b54316140fb08d659c5310f63a4a83500`.
The legacy evaluator and TypeScript runner also have no changes from that
producing commit. The simulator's external `simplex-noise` dependency is 4.0.3
in both the producing revision's lockfile and this replay's lockfile.

The Node 22 test uses the first four archived development seeds, in their original
order, with the full controller. It deliberately includes a Node 24 archive
mismatch at seed 1246883805, together with the preceding three seeds. It does not
select only seeds that reproduce.

|       Seed | Original archived state | Node 24.24.0 state | Node 22.18.0 state |
| ---------: | :---------------------- | :----------------- | :----------------- |
| 2657626517 | `704307bd70261ebc`      | `704307bd70261ebc` | `9f6a9b8e6d86ed41` |
| 1475451779 | `01179c2663e35d35`      | `01179c2663e35d35` | `9b3cd6aacc19dd3d` |
| 1010057471 | `c72a0398a9a4a39b`      | `c72a0398a9a4a39b` | `c72a0398a9a4a39b` |
| 1246883805 | `4988f633a8df0460`      | `2a3d83bde8ac51fb` | `aa99789b465cb422` |

For these four seeds, the Node 22 and Node 24 exports differ in nine confidence
values, by absolute amounts from about `1.1e-16` to `1.5e-14`. Their rounded legacy
metrics match. This is evidence of runtime sensitivity for this subset. It does
not identify the producing runtime, establish the cause of every archived hash
mismatch, or justify accepting approximate hashes.

## Confidence findings within the fresh Node 24 replay

The held-out full controller has mean confidence 0.988318 and eligible accuracy
0.870504, for a positive confidence gap of 0.117814. Its Brier score is 0.121806.
The population has 139 confidence-eligible events; ten additional considered
events have no confidence, and seven misleading-sense events are excluded. Overall
accuracy on all 149 considered events is 0.879195. These are pooled event metrics,
not the means of the archived per-seed metrics, and not the registered ECHO-02
accuracy result of 0.919 versus 0.537.

The full controller's held-out `[0.9, 0.97)` bin contains 22 events, with mean
confidence 0.941540 and accuracy 0.590909. The `[0.97, 1]` bin contains 117 events,
with mean confidence 0.997114 and accuracy 0.923077. These strata make the
overconfidence visible without tuning a threshold after seeing this result.

The corresponding held-out confidence gaps are 0.625899 for `motion_gated` and
0.204161 for `no_metacognition`. On the development set, `no_metacognition` instead
has a negative gap of -0.007966. The signed metric preserves this direction, while
ECE remains nonnegative. None of these comparisons establishes a generalization
benefit or warrants fitting a calibrator on the examined evaluation seeds.

## Repetition and integrity checks

A separate Node 24.24.0 repetition exactly matched all 144 newly recorded state
hashes, all 144 legacy metric sets, and every scored event in all 144 trials.
Reading the metrics changed none of the final states. The retained
[JSONL output](node24-repeat.jsonl) records each comparison. This establishes
repeatability of this fresh replay in this environment; the 68 differences from
the historical archive remain unresolved.

[`diagnostic.mjs`](diagnostic.mjs) repeats the selected attribution trials with
the unchanged evaluator, salt, arm configuration, and seed order. It independently
compares the newly recorded raw scored events, rounded legacy metric sets, and
state hashes. It also checks whether reading the metrics changes the final state.
It deliberately does not replace the strict archive verifier and does not
authenticate an arbitrary event export on its own.

```sh
node docs/research/echo-calibration-replay/diagnostic.mjs docs/benchmarks/fly-echo-calibration-v1/events.json
```

The regular verifier rejects edited report bytes, edited reports with recalculated
manifest hashes, probability edits that contradict their legacy metric set, and
changed source hashes. A timing-only event edit can retain identical confidence
arithmetic after its manifest is recalculated; the replay check rejects that edit
when it compares the regenerated event. A manifest proves neither authorship nor
that a record came from the simulator.

## Next research decision

Resolve the historical execution environment or localize the state differences
before claiming exact archived reproduction. The archive stores final hashes but
not the corresponding complete final states, so those hashes alone cannot locate
the divergent field. A follow-up should retain intermediate state checkpoints and
runtime/platform details while leaving the old experiment untouched. The current
work changes only measurement and verification; it does not change the controller,
relax hash equality, select favorable seeds, or overwrite archived evidence.
