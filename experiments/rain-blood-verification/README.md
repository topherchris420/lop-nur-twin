# R.A.I.N. × Blood | Verification Bench 001

**Synthetic research experiment, December 29, 2026. Not production verification.**

## What we investigated

Could the new [Blood programming language](https://github.com/anomalyco/blood) serve as an independent experimental verification instrument for the R.A.I.N. research commons? We selected the existing engineering review gate instead of changing a live agent or the lab's authorization system. The gate distinguishes reported readiness, incomplete evidence and blocked results; it never grants release or execution authority.

Reference: Lop Nur Twin main `53adfe1b6915a3bbd38c4d1272edeea23a6ada63`, `src/bethesda/rain/verification.ts`, Git blob `893e22591cb34005cd3eaffdd1b7c2373e0b1821`, SHA-256 `a8604b515e80ab2cb93b88eea3f43fc2547ec018bf30b1430fa3d825710bf642`. The source copy was matched to the GitHub tree and executed via Node v24.24.0 rather than substituting a recreation.

## Results

| Check | Result |
|---|---|
| Differential fixture against the actual TypeScript `review()` | 24,576 / 24,576 identical dispositions |
| Reference dispositions | 17,772 blocked; 6,802 incomplete; 2 reported-ready-for-human-review |
| Independent, finite gate model (Blood `verify` / Python BFS) | 257 reachable states; 2,312 transitions; invariant satisfied |
| Intentional mutant ignoring the fourth required check | Violation detected, eight-action counterexample; replay reached bits 191 (missing bit 6) with ready=true |
| Artificial state limit | 10-state cap returned Bounded, not Proved |
| Blood static check | exit 0 |
| Blood VM tests | 4 executed, 4 passed, 0 failed, 0 skipped, 0 refused, exit 0 |

The exact test set enumerates both lower/higher objectives, valid/invalid plan, matched/unmatched conditions, present/missing limitations, six fixed metric scenarios, and all four statuses for each of four reported checks. The six cases include missing/invalid inputs, matched improvements, missed target, a non-improving pair and a non-improving median. Every result was compared individually against the actual pinned TypeScript implementation. The Blood test also uses a separate abstract eight-bit workflow: the correct model requires all gates, and edits clear an earlier review status; the intentionally bad model forgets one check. Independent Python breadth-first search corroborated the graph and witness. Neither model is the production UI state machine.

## Reproduce, privately

- Official compiler archive: Blood **0.0.26** (binary reports `#9278c48e`), Linux x86_64, [release](https://github.com/anomalyco/blood/releases/tag/v0.0.26). Archive SHA-256 `48d8559540831112ae35d5699db990eec5176566eee8e3ac29505fd34e62c1e6`, matched the published GitHub digest before extraction. Archive members checked for regular files/directories, no traversal, symlinks or special entries. The release toolchain is not included in this directory.
- The `verify-sources.json` manifest enumerates 18 upstream `verify` source files at the same public version, each matched against its Git blob during the private run. The staging script preserves Anomaly's MIT license. The private test used a local, hash-verified copy of these sources, not a production dependency.
- `reference.mjs` reads the exact pinned reference after verifying its hash and generates `bench/reference.blood` and `expected-results.json`; run it with Node 24 from a scratch copy. `python protocol_oracle.py` reproduces the independent finite-model result.
- In the private cloud workspace, the compiler was run via a Linux-specific isolation wrapper from the private test bundle, with a clean environment, read-only toolchain, isolated writable project/home, no personal workspace or home mount, and a kernel syscall filter denying socket and io_uring operations. The isolation probe confirmed private paths absent and network socket creation denied. No shell installer, global PATH changes, user laptop changes, model calls, secrets, production or deployment actions. If recreating the private bundle, provide a verified toolchain under `toolchain/` and the required local, trusted Linux sandbox tools; do not run unreviewed scripts or download dependencies implicitly. Historical commands used with the private wrapper (not files installed by the PR):

```sh
cd project && node --experimental-strip-types reference.mjs && cd ..
python project/protocol_oracle.py
python guard.py /usr/bin/bash -c 'cd bench && /toolchain/blood check --offline'
python guard.py /usr/bin/bash -c 'cd bench && /toolchain/blood test --offline --engine vm'
```

## Limits and decision

The native test hello smoke was refused because Clang 16+ is absent; the VM hello test passed. No Clang or other system package was installed. Native compilation, WebAssembly, timing superiority, memory safety and production suitability remain unverified. This is not a full equivalence proof of `review()` over arbitrary strings/floats, nor an authentication or real-agent safety proof. The input domain is deliberately synthetic and finite; the 257 states prove only the stated abstract model. Blood is early pre-alpha with known ownership-checker gaps and unaudited cryptography/TLS, as its maintainers caution. No live integration or new claims about research quality follow from this result.

**Recommendation:** keep this standalone optional experiment under `experiments/rain-blood-verification/` (source and reproducibility note; no bundled compiler, no mandatory CI or runtime dependency). The instrument should be used to challenge simplified protocols, compare independent implementations and expose counterexamples. Retain existing TypeScript, frozen research and agent authority controls unchanged. Only after a later approved benchmark and compatibility review consider additional application. The original experiment was run privately. This review-only publication does not merge or deploy anything.

## Repository review and scratch replay

The files in this directory preserve the tested model and fixture. This folder is deliberately outside the shipping application and mandatory build/lint/test graph. No Blood code is invoked by the application; its compiler and libraries are not installed or vendored here. Never import from this directory into production.

For independent replay, use a fresh disposable directory with an already-reviewed compiler archive and tools; do not run an installer or copy credentials into it. From a checkout containing the reference commit, copy the contents of this directory into `scratch/project/` (`scratch` must be a new directory outside the checkout), and materialize the precise reference in that scratch project only:

```sh
# Run from the Lop Nur Twin checkout; use an absolute, empty scratch path.
git show 53adfe1b6915a3bbd38c4d1272edeea23a6ada63:src/bethesda/rain/verification.ts > "$scratch/project/verification.ts"
```

The explicitly pinned generator checks the reference SHA-256 before importing it. The command assumes `$scratch` was set by the operator to a fresh absolute scratch directory; no scripts create or alter the checkout. Obtain the official `pkg/verify` source from the v0.0.26 tag into a separate scratch directory and compare each file's Git blob/size with `verify-sources.json` (the upstream license is MIT). `stage_verify.py` validates and copies only these enumerated files and the upstream MIT license into the scratch project's new `verify/` folder; it installs nothing and makes no network requests. From the scratch project, invoke `python stage_verify.py /path/to/pkg/verify /path/to/LICENSE verify`. The independent reference and upstream dependency are not committed in this PR. In the scratch project, run `node --experimental-strip-types reference.mjs`, compare generated fixture and results with the checked-in files, then run `python protocol_oracle.py`. With the reviewed release compiler on the scratch path, isolated filesystem and disabled networking, invoke `blood check --offline` and `blood test --offline --engine vm` from `bench/`. Native `blood run` requires Clang 16+ and was not performed. The full original private bundle includes the Linux isolation wrapper and raw run logs; this proposal retains the result and executable tests rather than requiring any sandbox/runtime configuration in the repository. The packaged files were replayed in a fresh isolated scratch directory: source staging succeeded, the expected fixture and JSON matched byte-for-byte, the Python oracle reproduced the witness, and the Blood check and all four VM tests passed again. See [evidence.json](evidence.json) for the recorded results.
