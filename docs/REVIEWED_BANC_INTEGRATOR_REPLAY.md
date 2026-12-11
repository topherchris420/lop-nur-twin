# Replaying PR 251 inside the PR 226 persistent controller

This offline experiment compares PR 226 at `9edc52d5f4372270b97a56a6df5104fb60ff6624` with the same tree using the exact PR 251 `fly-neural/fly_neural/lif.py` blob, `1b1ed053c564d1755c10f1811404b1f203481ad2`. The baseline blob matches PR 251's pre-optimization integrator. Reviewed BANC data are required for these comparisons. Both body fixtures are newly constructed research individuals. All output paths below are local.

## Prepare the comparison

Use a fresh checkout of PR 226, Node 22.18 or newer, Bun and Python 3.11 or newer. For a source checkout obtained from GitHub, these commands start at the root of that checkout. Choose a new directory for the experiment and supply the paths of the review patch and original Codex archive.

```sh
set -eu
git fetch origin refs/pull/226/head refs/pull/251/head
base=9edc52d5f4372270b97a56a6df5104fb60ff6624
candidate=e21dd4d89e7b26e26bcbd78b2f973d61bec5eb9a
export REVIEW_DIR="$(mktemp -d)"
git worktree add --detach "$REVIEW_DIR/base" "$base"
git worktree add --detach "$REVIEW_DIR/candidate" "$base"
cd "$REVIEW_DIR/candidate"
git apply --check "$REVIEW_PATCH"
git apply "$REVIEW_PATCH"
test "$(git hash-object fly-neural/fly_neural/lif.py)" = "$(git rev-parse "${candidate}:fly-neural/fly_neural/lif.py")"
python -m venv "$REVIEW_DIR/venv"
. "$REVIEW_DIR/venv/bin/activate"
python -m pip install 'numpy==2.4.6' 'scipy==1.17.1' 'polars==2.1.0' 'psutil==7.2.2' 'pytest==9.2.0'
bun install --frozen-lockfile
ln -s "$REVIEW_DIR/candidate/node_modules" "$REVIEW_DIR/base/node_modules"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 POLARS_MAX_THREADS=1
export FLY_NEURAL_DATA="$REVIEW_DIR/data"
perf=fly-neural/perf
out="$REVIEW_DIR/results"
mkdir "$out"
python "$perf/prepare_reviewed.py" "$CODEX_ARCHIVE" "$FLY_NEURAL_DATA"
```

Use the reviewed `BANC_v888_Codex_Validated_Import.zip`. Preparation only reads its two named gzip members, checks their sizes and SHA-256 values against PR 226, uses its reviewed terms and citation, and verifies the compiled graph through `persistent.Model`. The data root must be new. An existing reviewed data root can instead be supplied directly. Every BANC experiment below checks the compiled arrays, annotations and model binding through that same loader.

## Run the checks

```sh
(cd fly-neural && env -u FLY_NEURAL_DATA python -m pytest -q)
bun run build
python "$perf/integrator_check.py" equivalence --baseline "$base" --seconds 5 \
  --workloads banc-v3-pr226 banc-v3 --scratch "$REVIEW_DIR/cross" --out "$out/equivalence.json"
python "$perf/check_comparator.py" --out "$out/sensitivity.json"
for host in garden city; do
  python "$perf/body_replay.py" --host "$host" --baseline-tree "$REVIEW_DIR/base" --out "$out/$host.json"
done
for impl in baseline candidate; do
  python "$perf/reviewed_controller.py" behavior --impl "$impl" --out "$out/behavior-$impl.json"
done
python - "$out" <<'PY'
import json, pathlib, sys
out = pathlib.Path(sys.argv[1])
a,b = [json.loads((out / f"behavior-{impl}.json").read_text()) for impl in ("baseline", "candidate")]
if len(a["cases"]) != 14 or a["model_pin"] != b["model_pin"] or a["cases"] != b["cases"]:
    raise SystemExit("behavior or model mismatch")
PY
python "$perf/reviewed_controller.py" mask --out "$out/mask.json"
python "$perf/reviewed_latency.py" --out "$out/latency"
python "$perf/mask_probe.py" --out "$out/mask-probe.json"
```

The five-second comparisons log every spike and compare arrays, counts and decisions after every 10 ms window. At 2.5 s both implementations restore the other's saved neural checkpoint. The diagnostic comparator reverses a baseline delivery's summation order in memory to check the sensitivity of the array comparison.

The body test invokes the original garden and city CLIs, including their checkpoint readers, in separate processes. It compares uninterrupted, midpoint, candidate self-resume and both cross-version continuations. For the city, one extra save changes lineage and therefore the checkpoint seal. The verifier checks each snapshot and its neural binding independently, then compares the entire simulation graph, sensory clock, readout history and neural state. For the garden it compares the stored world, moments, plasticity and eye together with the neural state. This fixture starts from a fresh garden life without acquired sidecar memory.

The behavior test uses two paired seeds with fresh state per condition and ten consecutive 20 ms windows. The visual ramp grows from 8 degrees by 6.4 degrees per window, with a 320 degrees/s expansion channel. The size-matched control feeds the same sizes with that channel zero. The stationary target is 32 degrees. Food-only pairs with quiet. Food and food-off also use a matched 0.25 m/s airflow. These are model readouts over correlated windows. The original PR's short trial does not specify its seed or full stimulus trace.

## Read the latency records

The two measurement paths use the same graph and food/airflow stimulus. The first repeats PR 251's integrator-and-decoder workload and its original seed. The second times the actual persistent `Brain.step`, including sensory mapping and motor readouts, with a deterministic research individual. Digests must match across versions and repetitions within each path. The paths use different seeds and are reported separately. Graph load, fixture construction, IPC, body advancement, checkpoint I/O and diagnostic hashing are outside the measured window.

Each path alternates ordering, baseline/candidate, candidate/baseline, baseline/candidate. Each implementation runs alone in a fresh process for 1,000 consecutive 10 ms windows. The first 200 warm up the state. The clock rule uses the unrounded percentiles and throughput of the remaining 800 windows in each repetition. A qualifying run needs at least 1 simulated second per wall second and p99 no greater than 10 ms in every repetition. Raw per-window times and missed deadlines are retained. A failed performance gate is a measured outcome in `summary.json`, even when the experiment executes successfully.

The profiler measures the original PR 251 code in an independent run and counts mask calls by site in a separate trajectory-checked replay. The in-memory dense-mask probe caches the first writable step at call entry and updates it on each spike. Its rule uses `last + max(ref, 1)` because synaptic writes are suppressed on the firing step even with zero nominal refractoriness. This differs from the integration mask at zero refractory duration. Dense allocation, initialization and per-spike updates are all timed. The source file used by the body controllers remains the exact PR 251 blob.

Sources and data attribution are in [PR 226](https://github.com/topherchris420/lop-nur-twin/pull/226), [PR 251](https://github.com/topherchris420/lop-nur-twin/pull/251) and [the BANC result license](benchmarks/fly-neural/banc/LICENSE.md).
