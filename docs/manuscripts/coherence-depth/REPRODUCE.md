# Reproducing the figures and numbers

This package accompanies [Coherence Depth and Spectral Stability, revision 2](README.md).
The revision does not use recovered zeta zeros, a fitted model, an external
data download, or a privileged runtime. The initial sieve and the two
finite log windows are generated locally inside the script.

Verified with Python 3.12.14, NumPy 2.3.5 and Matplotlib 3.10.8. Matplotlib is
only required to regenerate the figure. Set the numerical library to one
thread when checking the stored rounded values.

```sh
OPENBLAS_NUM_THREADS=1 python reproduce.py --check
OPENBLAS_NUM_THREADS=1 python reproduce.py --check --figure retention.svg
```

The first command runs the synthetic identities and compares the recomputed JSON
with the included `results.json`. The second also redraws the figure.
The last printed digit of rounded values can vary across numerical libraries
or platforms. Retain the committed record, then compare using the stated
precision if using a different stack. The numbers in the paper are rounded
further for readability.

Original version: [the Coherence Depth entry in the pinned Lop Nur corpus](https://github.com/topherchris420/lop-nur-twin/blob/3027abc91b50ea767e90eaf1eba8ff60884e29e4/src/rain/data/corpus.json), manuscript SHA-256 6db049aa84d216ba563769bd7ba7893b61cc1f5f2d335355374b46a4a7a648e6. It remains unchanged.
