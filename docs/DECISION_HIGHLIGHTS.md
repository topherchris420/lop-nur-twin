# Recorded decision highlights

The Blacksite evaluation page offers a compact index into an episode's existing
decision records. It helps a reader find records to inspect without scanning the
whole table. Each highlight opens the same decision inspector as its table row.

## Use it

1. Open `/evaluation` and choose an archived evaluation.
2. Open one of its archived episodes, or upload a decision-record file.
3. Under **Decision trace**, inspect the **Recorded highlights** section.
4. Choose a highlight to inspect the exact decision. Previous and Next provide
   context across the full trace when the inspector was opened from a highlight. Close
   returns keyboard focus to the highlight that opened it.

The episode reader validates the file before the index is computed. Highlights
consider all validated decisions in the file, independently of the table's contract and
non-overlap filters and its 2,000-row display limit. The complete input remains
available to the selector and inspector. Loading another episode resets the
selection rather than carrying a sequence number into an unrelated file.

## What a highlight means

The index keeps two kinds of evidence distinct:

- **Metric extremes** identify unusually high measured latency. Browser round-trip
  and upstream-provider latency use separate baselines. Missing values stay
  missing and are excluded from each baseline; they are never replaced with zero.
- **Recorded facts** point to validation status or an outcome window already
  present in a decision record. They do not establish a cause, a unique event,
  a successful strategy, or the brain's reason for choosing an action.

Every item carries the episode, decision sequence, recorded observation hash,
the exact source field and value, and the time basis. An execution start is
labelled as such; a decision that did not execute uses its recorded acceptance
time. Neither is silently presented as the timestamp of an event inside an
outcome window. If a window exists, its bounds and completeness remain visible.

The inspector retains its **Why: not recorded** statement and the original
confidence provenance. A chosen-option probability is insufficient to recover a
complete policy distribution. No policy entropy, correctness probability, or
confidence estimate is invented for this index.

## Selection method

The original pure implementation is in
[`highlights.ts`](../src/game/eval/highlights.ts). Its exported policy describes
the browsing thresholds. Defaults are an upper fence of Q3 + 1.5 times IQR,
at least eight valid samples, a 500 ms absolute latency floor, more than 100 ms
above the median, and ten-second simulation-time buckets. These are
explicit interface heuristics, not statistical significance tests or benchmark
success criteria. The rendered method details show the active policy.

Latency baselines use all finite, nonnegative values for the same field and the
same record-local episode ID. Older files may omit the top-level episode ID;
that does not erase the IDs carried by their decisions. Different recorded
episodes never share a latency baseline or outcome-window selection.
A qualifying metric selects the strongest record per bucket, with a
stable sequence tie-break. This allows repeated unusual records across a long
episode while suppressing tiny fluctuations in a zero-IQR series. Constant,
missing, insufficient, or nonqualifying data can legitimately yield no metric
highlights. The interface says so.

Outcome windows can overlap. The outcome selector first uses the existing
time-only disjoint-window selection within each recorded episode, then examines
the recorded facts within those windows. It therefore provides representative records, not a complete
event census. Status selections and metric baselines keep their own populations.
The full trace and the original overlap descriptions remain available.

No result file, observation, confidence, scoring contract, claim register,
controller, checkpoint, or persistent individual is changed by selection.
No simulator or paid model is run when opening an archived episode.

## Research basis

This design follows a project-level inspection of SRI's
[IxDRL implementation](https://github.com/SRI-AIC/IxDRL/tree/b2ea84ad9ffc9585886efb1205a60be9ebe533d4),
especially its
[highlight selector](https://github.com/SRI-AIC/IxDRL/blob/b2ea84ad9ffc9585886efb1205a60be9ebe533d4/ixdrl/interpretation/highlights.py)
and [confidence calculation](https://github.com/SRI-AIC/IxDRL/blob/b2ea84ad9ffc9585886efb1205a60be9ebe533d4/ixdrl/analysis/confidence.py).
The investigation used REA 7.1.0 process capture on controlled inputs. It motivated
explicit empty results, effect-size floors, bounded temporal selection and a
strict distinction between policy concentration and correctness.

This TypeScript implementation is independently authored for Blacksite's existing
record schema. IxDRL is not a dependency and its GPLv3 implementation is not
vendored. The ECHO guide already has its own evidence-linked recorded moments;
this change extends inspection of Blacksite decisions without changing that guide
or the live fly services.

## Verification

```sh
bun run test:run src/game/eval/highlights.test.ts
bun run build
bun run preview
# In another terminal, against the built preview:
bun run verify:decision-highlights
```

The selector tests cover ordinary records and edge cases including missing data,
zero IQR, small perturbations, temporal boundaries, ties and input preservation.
The browser check uses committed archived episodes at desktop and phone widths
with WebGL disabled, checks keyboard inspection and return focus, and runs axe
and content-security-policy checks. Explicitly synthetic temporary uploads cover
the 2,000-row limit and empty or missing-data states; they are removed afterward
and are never added to the benchmark archive. The browser regression is part of
the existing CI browser job.
