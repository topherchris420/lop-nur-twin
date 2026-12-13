# Toolchain and installation boundaries

The current project has one JavaScript lockfile: **`bun.lock`**. Use Node.js
22.18 or later and the **exact Bun release in `package.json`'s `packageManager`
field**. Every active `setup-bun` workflow reads that field. The Docker Bun stage
has the same version and asserts that it matches before installing anything.

```sh
bun install --frozen-lockfile
bun run toolchain:check
bun run check
```

`toolchain:check` checks the Bun runtime pin, the Node minimum, a nonempty
`bun.lock`, and the absence of competing JavaScript lockfiles at the repository
root. It performs no installation and changes no files. Bun's frozen install is
the authority for checking dependency declarations against locked resolution;
the metadata check does not claim to inspect the installed transitive tree.
`node scripts/run-ts.mjs scripts/check-toolchain.ts --metadata-only` checks the
repository's declarations without testing installed runtime versions.

The aggregate `check` command and CI run `claims:check` before the long simulation
suites. Missing provenance classifications, stale generated claim reports, or a
derived value that differs from its source stop verification early.

## Lint process boundaries

`bun run lint` selects the complete `eslint .` file scope and runs the installed
ESLint CLI under Node in sequential batches of at most 64 files. Each process
loads the existing configuration and rules. File discovery also runs in its own
Node child and exits before linting starts; the parent never loads ESLint or
retains its discovery caches beside a type-aware lint process. A fresh process
releases the previous batch's TypeScript and ESLint caches before the next batch
starts.
Ordinary lint errors are reported across all batches and produce exit 1;
configuration failures or a killed child stop the run with a failure status.

The unbatched invocation was terminated by SIGKILL in the local verification
environment before producing lint diagnostics. That signal alone does not
establish an out-of-memory cause. Batching limits cache lifetime; it does not
remove the type-aware checks or guarantee a fixed byte limit for a TypeScript
program. `NODE_OPTIONS` and the selected Node executable carry through to each
child. The batch size can be reduced when needed:

```sh
bun run lint -- --batch-size 16
node scripts/run-ts.mjs scripts/lint.ts --print-files
```

The print mode emits a JSON array of the selected paths without linting them.
Selection asks ESLint's public `isPathIgnored` API for every non-directory
entry. This includes default JavaScript extensions, configured extensions,
dotfiles, and untracked source files. No second extension or ignore list is
maintained. Directory symlinks are not followed, matching the installed ESLint
walker; file symlinks receive the normal configuration lookup. Default ignores
such as `node_modules` and `.git` are decided by ESLint, including any explicit
unignoring in its configuration. Ignored directories may still be visited for
metadata: an "ignored" answer for a directory can also mean no file pattern
matched, so it cannot safely be used to prune configured descendants. An
unreadable ignored directory therefore fails discovery instead of being silently
skipped; this is a stricter filesystem-access requirement than ESLint's internal
directory pruning.

`lint:fix` retains the original `eslint . --fix` invocation. This change adds
process boundaries to validation without asserting equivalent cross-file
autofix behavior.

## Installation and execution have separate boundaries

`bun run` selects a package script. Explicit `node` commands inside that script
continue to use Node. The following exceptions are intentional:

| Consumer                                 | Installation                                            | Execution and reason                                                                                                                                             |
| :--------------------------------------- | :------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Development, CI and browser checks       | Frozen `bun.lock`                                       | Node 22.18+ runs the existing TypeScript launcher and browser tools. The launcher supplies import resolution for Node's native type stripping.                   |
| Evaluation container                     | Frozen `bun.lock`, with install scripts disabled        | The existing Node builder runs validation and manifest scripts. The existing nginx runtime serves only `dist/`; the installer does not enter that runtime image. |
| Vercel                                   | Frozen `bun.lock`, explicitly selected in `vercel.json` | The build wrapper checks the toolchain, builds Noeterra, and invokes the existing build pipeline with its explicit Node commands.                                |
| Calibration and organism replay          | The selected source revision's locked dependencies      | Exact runtime and architecture remain part of the experiment record. Changing the installer does not authorize changing a recorded Node runtime.                 |
| Historical collision/plasticity controls | Their producing release's `package-lock.json`           | The historical worktree still uses `npm ci` and its recorded Node version. The current checkout in the same workflow uses frozen Bun.                            |

Do not mechanically replace `node` with `bun` or remove `scripts/run-ts.mjs`.
The data validator and manifest generator must continue to agree under both
runtimes. Compare manifest bytes with the same `SOURCE_DATE_EPOCH` before changing
a runtime or its import hooks. In particular, the retained calibration archive
mismatch is not permission to rewrite old results.

Vercel can supply a different bundled Bun patch version. Its install and build
commands use `scripts/run-pinned-bun.sh`, which reads the selected working
directory's `packageManager`. It uses a matching installed Bun, or asks `npx` to
provide that exact Bun tool from npm's separate tool cache. This bootstrap does
not install project dependencies with npm or create a project npm lockfile. Node
remains the application and build-script runtime.

Deleting the current root `package-lock.json` does not delete Git history or
change any archived release. The historical release/control installs in the
collision and plasticity workflows remain npm installs. Archived transcripts,
locked environments, and the acquired-search job's pinned historical checkout
remain as recorded. New work uses `bun.lock`; an old experiment is reproduced
from its source revision and that revision's lockfile.

The life release preparer selects the lockfile from Git `HEAD`, including when
the working tree is dirty. The replay preparer selects from its chosen release
directory. Both give `package-lock.json` precedence for historical revisions that
contain both files. A Bun-only release uses that release's exact Bun pin and a
frozen production install. Missing lockfiles or a missing Bun pin fail explicitly.
Already-built releases, fixed Node versions, service commands, controllers, and
checkpoint handling are unchanged by this installer selection.

## SBOM generation

CI installs the frozen Bun tree without lifecycle scripts. The existing Anchore
integration downloads **Syft v1.57.2**, which reads `bun.lock` directly. A single
scan emits both CycloneDX JSON and SPDX JSON, with development dependencies
included. The installed package metadata can supply licenses; the lockfile
provides resolved package versions, including packages for other platforms.
Neither generation nor verification creates an npm lockfile.

Before publishing the workflow artifact, a coverage check compares every
distinct locked npm package/version with the package URLs in each report. A
missing package fails the job. This checks inventory coverage; it does not claim
that every component has a known license or that all dependency relationships
are complete. The reports remain workflow artifacts because they describe the
scanned revision and installation, rather than a permanent research result.

## Dependency updates and security coverage

Dependabot uses `package-ecosystem: bun` and updates the text `bun.lock` directly.
The npm-to-Bun synchronization workflow is removed. Existing update groups,
version exclusions, and weekly scheduling are retained.

**Bun automatic security-update pull requests are not supported by GitHub's
current ecosystem matrix.** Weekly version updates do not replace responding to
an advisory. `bun audit --prod --audit-level=high` and the existing Trivy scan
inspect the resolved runtime dependencies, including transitive Bun dependencies.
A reported vulnerability still requires a reviewed dependency update. This
migration does not claim equivalent automatic security-PR behavior.

GitHub's dependency-review action remains useful for supported static manifests,
including `package.json` and `Cargo.lock`. GitHub's static dependency graph does
not currently ingest `bun.lock`, so that action is not a Bun transitive-graph
check. Bun audit and Trivy provide the explicit runtime transitive checks. The
workflow submits no dependency snapshots and keeps read-only repository tokens
for pull requests, including forks. The dependency graph setting must remain
enabled for the static-manifest review.

The upstream capabilities were checked on December 13, 2026:

- [Bun frozen installation and lockfiles](https://bun.com/docs/pm/cli/install).
- [GitHub's Dependabot ecosystem matrix](https://docs.github.com/en/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories), including Bun's version-update support and security-update limitation.
- [GitHub's dependency graph formats](https://docs.github.com/en/code-security/reference/supply-chain-security/dependency-graph-supported-package-ecosystems).
- [Syft JavaScript cataloging](https://oss.anchore.com/docs/capabilities/javascript/), [the selected Syft release](https://github.com/anchore/syft/releases/tag/v1.57.2), and [multiple output formats](https://github.com/anchore/syft#the-basics).
- [Trivy's Bun coverage](https://www.trivy.dev/docs/latest/guide/coverage/language/nodejs/), including runtime transitive dependencies.
- [Vercel package-manager selection](https://vercel.com/docs/package-managers), including the version-selection behavior of custom install commands.

## Update procedure

1. Change dependencies in `package.json` on a dedicated branch.
2. Use the pinned Bun to update `bun.lock`. Review that resolved diff, including
   overrides and transitive changes. Do not create a second current lockfile.
3. Check a clean `bun install --frozen-lockfile`, then `bun run toolchain:check`.
4. Run `bun run check` and affected browser, container, SBOM, or research checks.
   Report each environment actually tested; a metadata check is not a Docker or
   SBOM generation result.
5. Preserve frozen transcripts and archived command lines. Update current
   onboarding instructions, not commands recorded by historical runs.

Python environments and Rust's `Cargo.lock` remain separate. Their component
interfaces and source pinning are mapped in
[architecture-workspaces.md](architecture-workspaces.md).
