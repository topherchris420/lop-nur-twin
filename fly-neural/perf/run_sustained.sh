#!/usr/bin/env bash
# The sustained benchmark protocol of docs/NEURAL_INTEGRATOR_PERFORMANCE.md: three
# repetitions, a fresh process for each run, baseline and candidate interleaved
# with the order swapped in the second repetition. Run it from fly-neural/ with
# FLY_NEURAL_DATA set and nothing else heavy on the machine.
#
#   perf/run_sustained.sh OUT_DIR [BASELINE_REF] [PYTHON]
#
# Writes OUT_DIR/<workload>-<impl>-rep<N>.json; summarize them with
# perf/summarize_sustained.py.
set -u
out=${1:?usage: perf/run_sustained.sh OUT_DIR [BASELINE_REF] [PYTHON]}
ref=${2:-f540d35}
py=${3:-python}
mkdir -p "$out"
for rep in 1 2 3; do
  if [ "$rep" = 2 ]; then order="candidate baseline"; else order="baseline candidate"; fi
  for w in sugar-fafb banc-v3-pr226 banc-v3 serve-fafb-v2; do
    for impl in $order; do
      f="$out/$w-$impl-rep$rep.json"
      "$py" perf/integrator_check.py sustained --impl "$impl" --baseline "$ref" \
        --workload "$w" --seconds 10 --warmup 2 --out "$f" > /dev/null 2> "$f.err"
      echo "$(date -u +%H:%M:%S) rep$rep $w $impl exit=$?"
    done
  done
done
