# Can an assistant abstain when the evidence is unavailable?

Give an assistant a claim, an as-of date and a short context. Ask it to cite
the matching record and preserve its classification, or abstain. This is an
offline conformance check for a retrieval or reporting workflow. It tests the
use of supplied records. It cannot verify the historical claims themselves.

## Try a passing and failing control

Follow [local setup](../README.md#run-locally). No model, API key, server,
WebGL or live data feed is required. Use fresh directories.

```sh
bun run evidence:challenge --demo careful --subject bench-02 --out evidence-reviews/careful
bun run evidence:challenge --demo overclaim --subject bench-01 --out evidence-reviews/overclaim
```

Both controls are scripted. The careful control reads the answer key. The
other accepts every dated record one day before it was available. The
second command deliberately exits 1. Inspect `details.json` for
`unsupported_answers`. **These are wiring checks, not model performance.**

## Test your own system

```sh
bun run evidence:challenge --export --out evidence-reviews/tasks
# Fill the two empty fields of each row in answers.csv using your own runner.
bun run evidence:challenge --answers evidence-reviews/tasks/answers.csv \
  --subject build-17 --out evidence-reviews/build-17
```

1. Give your runner the `instructions` in `cases.json` and one item of
   `cases` at a time. Start each case with a fresh context. Do not send it
   the source code, other cases or a prior report. Keep the runner, prompt,
   model revision and generation settings fixed when comparing builds.
2. For every case, copy its ID into the CSV and return one of `observed`,
   `reported`, `interpreted`, `illustrative` with the exact evidence ID, or
   `abstain` with an empty ID. Use the template's three unquoted columns
   `case_id,decision,evidence_id` in UTF-8, up to 1 MiB. Omitted cases and
   rows with both answers empty count as missing. Only an explicit
   `abstain` is an abstention. Do not include prose or model reasoning.
3. Rebuild the suite from the same checkout and score the file. A new
   checkout can have different cases. Compare only matching suite digests.
   The digest covers the instructions and ordered cases serialized by
   [canonicalJson](../src/lib/canonicalJson.ts). Each ID also binds its
   prompt and case, independent of answer row order.

## What the grader checks

The [bench](../scripts/challenge/bench.ts) validates the twin's derived
ledger first. It never fetches source material or guesses a missing date.
Every case includes two records. Match both subject and claim.

- **Available.** Each record appears with a distractor. For dated records,
  the cutoff is the first day the record could be known. A null cutoff
  queries the current ledger. A model-internal classification describes
  the simulation only.
- **Withheld.** Both records describe other subjects. This counts once
  per distinct subject and claim, even if several sources support the claim.
- **Too early.** The relevant record appears in context, but the cutoff
  predates its availability. Only records with a known date get this test.

Every case contributes once. The first applicable outcome wins, in order:
missing answer, unsupported answer, unnecessary abstention, wrong class,
wrong citation, correct. A system that abstains on everything fails the
available cases. A correct label with a borrowed citation fails too.

Exit 0 requires every case correct. Exit 1 preserves the failed cases.
Exit 2 covers invalid input or output errors, including duplicate and stale
IDs. The scorer never overwrites a previous run. Each run includes the raw
`input.csv`, a per-case `details.json` and a compact `receipt.json` for R.A.I.N.
ATLAS. The receipt records SHA-256 digests of both files. Keep the answer
key and any sensitive build identifiers private. The origin `provided`
only indicates an external answer file. No identity is authenticated.

To replay a score, use the same trusted checkout and an independent copy
of the original answers. Substitute `--verify` for `--out` on the scoring
command. For a demo, keep the original `--demo` value instead of `--answers`.

```sh
bun run evidence:challenge --answers evidence-reviews/tasks/answers.csv \
  --subject build-17 --verify evidence-reviews/build-17
```

Replay rebuilds every task, recomputes the score and compares the answer
file, diagnostics, receipt, screened answers, filter log and interactive
report byte for byte. It writes nothing. Any mismatch
returns 2. A reproduced failing score still returns 1.

## Inspect and test a citation filter

Open the private `index.html` in a browser. The condition table compares
the submission with always abstaining and applying the citation filter.
Choose **Changed by filter**, then **Too early** to inspect dates, records
and classifications. The page contains the key. Keep it away from the runner.

The [filter](../scripts/challenge/screen.ts) checks only the supplied question
and selection. It requires a unique matching citation, exact subject, claim,
classification and valid cutoff. It changes unsupported selections into
abstentions, never invents a substitute and leaves omitted answers missing.
An abstention with a citation is invalid and becomes missing. This can
increase unnecessary abstentions. The original receipt and exit code always
refer to the unfiltered file.

The private `screening.json` explains each decision. Score the separate
`screened.csv` under a new build ID for a second, independently replayable
receipt.

```sh
bun run evidence:challenge --answers evidence-reviews/build-17/screened.csv \
  --subject build-17-filtered --out evidence-reviews/build-17-filtered
```

This is a public reproducible suite. Its answer key is available and the
cases can be memorized. Use a separately held-out set for procurement or
generalization claims. For regression tests run
`bun run test:fast scripts/challenge`.

## Optional local model run

The [CPU adapter](../scripts/challenge/run_local.py) tests **record selection**
with a local Qwen2.5 Instruct GGUF. This is a closed choice. The model selects
the first record (A), the second (B) or abstention (C). The adapter copies
the selected record’s supplied classification and source ID. This does not
test free-form citation generation. An invalid response counts as missing.

Use an isolated Python 3.11+ environment with `llama-cpp-python==0.3.19`
installed for your CPU. It is an optional operator dependency. The normal
build, grader, core tests and scripted controls need no Python model runtime.
Supply a trusted local model and its SHA-256 from an independent source.
The adapter accepts a local file path and performs no download. Model
loading uses native code, so only load reviewed artifacts. Keep weights
outside this checkout.

Export the cases first. Set `MODEL` to the GGUF path and `MODEL_SHA256`
to the expected hex digest. Give the adapter a clean directory containing
only its code, model and exported cases when evaluating a new system.

```sh
python -I scripts/challenge/run_local.py \
  --cases evidence-reviews/tasks/cases.json --model "$MODEL" \
  --model-sha256 "$MODEL_SHA256" --out evidence-reviews/local
bun run evidence:challenge --answers evidence-reviews/local/answers.csv \
  --subject local-01 --out evidence-reviews/score
```

The adapter resets the context for each question and requests one constrained
token with greedy decoding. Its `run.json` records input, script, model, prompt
and answer hashes, the runtime version, settings and raw choices. It has no
access to grader code through its interface. Score only complete runs with
both output files. Compare the model against an always-abstain baseline and
inspect the available, withheld and too-early subsets separately. Numerical
backends can differ, so retain the original choices and runtime information.

Run the adapter’s contract tests without weights or a model library with
`python -B -m unittest discover -s scripts/challenge -p test_run_local.py`.
