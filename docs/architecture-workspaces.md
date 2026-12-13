# Component boundaries and reproducible handoffs

This is the current component map and a compatibility plan. It relocates no
files, creates no new package workspaces, and changes no simulation rules.
The TypeScript application, Python research packages, and Rust engine retain
their existing environments and licenses.

## Components

| Component                     | Manifest / entry point                                         | Responsibility and allowed interface                                                                                                                      | Records and isolation                                                                                                                                                                         |
| ----------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application and research host | Root `package.json`, `bun.lock`, supported `package-lock.json` | TypeScript/React application, Node tools, evidence validators, and the host-owned experiment registry.                                                    | `src/lib/layout.ts` and `siteData.ts` own model data; `model-history/` stores generated historical manifests.                                                                                 |
| `fly-neural/`                 | `pyproject.toml`, `requirements.txt`, `python -m fly_neural`   | Python connectome models. Research commands use versioned JSON-lines input/output through `scripts/fly-neural-sync.ts`.                                   | Sources and reviewed data pins live in `fly_neural/sources.py` and `banc.py`. Data stays outside Git. Results identify code, configuration, data and machine; no live organism store is used. |
| `fly-physics/`                | `requirements.txt`, `python -m fly_physics`                    | Python/FlyBody/MuJoCo consumes `fly-physics-trace/v1` exported by `scripts/fly-physics-trace.ts` and emits sealed `fly-physics-result/v1` records.        | Its environment and FlyBody checkout are separate. It measures a scripted plan; results never feed back into the browser or original organisms.                                               |
| `noeterra/`                   | `Cargo.toml`, `Cargo.lock`                                     | Rust resolver owns world transitions. Browser and R.A.I.N. adapters consume the generated WebAssembly engine; the local workbench uses the native engine. | Versioned actions, saves, and replays bind the simulation version. The WASM module is built locally, copied by `scripts/copy-noeterra-wasm.mjs`, and never committed.                         |
| Crosslab experiments          | `experiments/crosslab/*/protocol.json` and Python runners      | Isolated experiments read pinned CIRCLE/TRIAD checkouts and export machine-readable evidence.                                                             | A protocol names sibling revisions, seeds, and evaluation rules. ATLAS export creates a separate reviewable ledger; it does not publish into an existing research store.                      |

The Python packages are not JavaScript workspaces. `fly-physics` also has native
dependency constraints distinct from `fly-neural`; combining their Python
environments would change the reproducibility boundary. Noeterra's Rust lockfile
cannot be replaced by a JavaScript package-manager lockfile.

## Interface graph

Arrows indicate the direction of a request or artifact handoff. Research
backends are called from explicit tooling, not imported into the browser.

```mermaid
flowchart TD
  Browser["Browser application"] --> Wasm["Noeterra WebAssembly adapter"]
  Host["Research host and explicit tools"] --> Wasm
  Wasm --> Rust["Rust resolver and replay rules"]
  Host --> Neural["Python neural research"]
  Host --> Trace["Versioned kinematic trace"]
  Trace --> Physics["Python FlyBody physics"]
  Neural --> Records["Sealed research records"]
  Physics --> Records
  Host --> Crosslab["Pinned crosslab experiments"]
  Crosslab --> Records
  Records --> Reports["Read-only reports and claim bindings"]
```

The deployed Eva and ECHO services are outside this graph's research execution
path. Observation does not authorize an experiment or a controller change.

## Source and checksum contract

| Boundary                   | Existing identity                                                                             | Rule for an extension or future extraction                                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Site model                 | Geometry/evidence manifest hashes and recorded revision history                               | Keep the same source modules and canonical encoding. Reproduce each old manifest from its producing commit with `bun run model:verify`; never rewrite old entries to fit a new layout. |
| Neural inputs              | Dataset version, exact accepted source bytes, size/SHA-256 pins, dataset-specific terms       | Carry the original receipts and pins unchanged. A different graph or transmitter assignment is a new model condition, not a replacement for a reviewed export.                         |
| Neural research results    | Source/configuration digests, commit, connectome identity, result seal, and dirty-tree status | Include interface and mapping versions in any extracted package's run receipt. Preserve the original path-based digest rules for archived runs.                                        |
| Physics anatomy and traces | FlyBody commit and imported-file hashes in `flybody.source.json`; trace schema and SHA-256    | Verify the existing import receipts before loading assets. Preserve units, axes, sampling clock, and schema. A new controller or timestep needs a new declared condition.              |
| Noeterra                   | `Cargo.lock`, `SIM_VERSION`, deterministic state/replay hashes, geography source receipts     | Build the same engine for native and WASM; compare replay state hashes. Geography remains display data and cannot affect simulation state.                                             |
| CIRCLE/TRIAD               | Protocol commit pins, evaluator source/lock hashes, input and output digests                  | Validate clean sibling revisions. Keep the external native evaluator distinct from any independent arithmetic checker.                                                                 |
| Published claims           | Committed record paths and their hashes, explicit computations and rounding                   | Bind derived claims to records. Source identity does not certify scientific interpretation or independent replication.                                                                 |

## Requirements before moving a component

An extraction needs its own proposal and change set. Its acceptance evidence
must include:

1. A list of imports, subprocess calls, relative paths, generated artifacts, and
   downstream consumers that the move changes.
2. A versioned input/output contract and a compatibility adapter for current
   callers. Keep simulation ownership in the existing resolver/controller.
3. A source-manifest strategy that can still interpret historical path-based
   hashes. Keep archived source snapshots and their digest conventions intact.
4. Clean environment reproduction for the moved component and a caller-level
   test using real serialized artifacts, including rejection of bad versions,
   missing fields, and altered hashes.
5. An attribution/license inventory that travels with the component. Apache-2.0
   application licensing does not replace FlyWire, BANC, geographic-data, or
   other upstream terms.
6. A migration record linking old and new paths and a rollback path. A Git move
   alone does not prove that source digests or historical replay still work.

## Research decision

Retain the current physical layout while strengthening explicit interfaces and
provenance. The immediate value is reproducible handoff between components;
there is no demonstrated requirement for package extraction in this work.
A future extraction should be justified by an actual independent consumer or
deployment need, then tested against the contracts above.

## Existing methods

- [System architecture](SYSTEM_ARCHITECTURE.md)
- [Neural backend](../fly-neural/README.md)
- [Physics backend](../fly-physics/README.md)
- [Noeterra](NOETERRA.md)
- [Validation](VALIDATION.md)
- [Toolchain](TOOLCHAIN.md)
