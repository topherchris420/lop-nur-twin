# Packaging verification receipts

`package_verification_receipts.py` uses Python's standard library. It reads the
existing execution receipts and Git objects, copies exact output, and generates
an index. It does not run scientific studies, browser checks, lint, builds, Git
fetches, or source modifications. The selection template preserves the known
unsuccessful runs and automatically adds eligible `final-*` executions.
It requires completed execution metadata for `final-check` and the five
`final-scalar-*` requested standalone checks. An ongoing log alone cannot satisfy
that requirement, including in a dry run. Completed nonzero outcomes remain
eligible evidence; this requirement does not turn them into passes.

After final source changes are committed, run:

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/package_verification_receipts.py \
  --source /workspace/scratch/960aa8b09a65/lop-nur-verification \
  --repo /workspace/scratch/960aa8b09a65/lop-nur-claims \
  --head c737a464c0e2f0330d3c3d44c9e8bb112775cab5 \
  --config /workspace/scratch/960aa8b09a65/lop-nur-verification/receipt-selection.template.json \
  --output /workspace/scratch/960aa8b09a65/lop-nur-claims/docs/research/verification-navigation-2026-12-13
```

The current source snapshot is `c737a464`, tree `8c50af4198e40d5c9a31061fbd21d543bc5d548b`,
with 128 changed source paths against baseline. That count includes preserved
concurrent decision-highlights work; it is not a count of this task’s authorship.
The report is intended for a separate draft based on the Worlds branch, not a
replacement of its concurrent implementation commits. The installer checks the
exact source tree and 128-path inventory before installation and first seal.

The default baseline is `5a2823bcb1757d35e36271dd99b8c49e5915c224`.
`--baseline` and `--head` accept other committed revisions. The inventory compares
the two committed trees and includes their tree hashes, file object IDs, and file
modes. The manifest and index record both `packaged_head_tree` and `baseline_tree`.
Additions and
deletions are explicit; rename inference is disabled. The resulting package is
created after that snapshot, so its own new files are not part of the source diff.

The packaging regression fixtures create only temporary, tiny Git repositories:

```sh
python -m unittest discover \
  -s /workspace/scratch/960aa8b09a65/lop-nur-verification \
  -p test_package_verification_receipts.py -v
```

The destination must not exist. The script refuses to overwrite earlier receipt
packages. It also refuses a dirty working tree by default. For an intermediate,
explicitly limited preview, use `--dry-run --allow-dirty` or direct `--output` to
a new scratch directory with `--allow-dirty`. Dirty previews do not validate
pending code changes. No report prose is copied or updated; review
`final-review-draft.md` separately after final checks.

The package contains:

- `INDEX.md`: relative links, execution index, exact command renderings, source
  heads, caveats, log hashes, and changed committed paths.
- `manifest.json`: machine-readable receipts and evidence descriptions.
- `logs/` and `metadata/`: original process output and execution JSON, byte for
  byte. Raw argv remains authoritative; absolute historical paths are not edited.
- `evidence/`: selected browser results, source-history recovery results, lint
  scope lists, the baseline protected-file inventory, and protected-file
  comparison receipts. The measured SBOMs, authored review-check inventory, and
  explicitly named remote CI snapshots are included for the report's citations.
  The named phase publication receipts and container/ablation CI fix receipts
  are retained; other publication artifacts are excluded. Large raw research
  exports are not copied.
- `changed-files.json`: committed changes against baseline.
- `packaging/`: this script, the exact selection policy used, and the small
  packaging fixtures and instructions when available alongside the script.
- `SHA256SUMS`: SHA-256 values for every other packaged file.

Verify the package later without running the underlying checks:

```sh
python docs/research/verification-navigation-2026-12-13/packaging/package_verification_receipts.py \
  --verify docs/research/verification-navigation-2026-12-13
```

## Reading the result

The packager does not compute an overall green status. Exit zero means the
recorded process returned zero. A unit test, parser rejection test, format check,
or fresh-repeat diagnostic cannot establish historical archive agreement.
Historical calibration mismatch markers are preserved and flagged independently
of exit code. Browser `completed`, `failure`, mode, scope, and no-WebGL limitations
remain visible. Partial browser assertions are not complete gate passes.

The execution helper originally recorded Git HEAD without worktree state. Many
early phase checks ran with uncommitted code, so their recorded HEAD is
insufficient to identify everything they tested. Newer receipts additionally
record `source_tree`, `working_tree_at_execution`, and exact
`working_tree_status_before` / `working_tree_status_after` values. The packager
preserves these fields in raw metadata and the manifest without backfilling older
receipts. Tree equality connects identical committed contents across different
local and published commit IDs; it does not establish a clean execution-time
working tree. Missing timestamps, runtime versions, environment values, source
state, and orphan-log exit codes remain unknown.

Remote CI receipts retain their source commit, run/job identifiers, URL, and
conclusion. Their successful remote conclusion does not invent a local argv or
process exit code. The earlier missing-dependency failure remains separately
available even after the corrected CI job succeeds.

Publication receipt tables use the explicit top-level commit and tree fields.
Nested PR objects retain the observation scope of their source operation. The
original/container-fix receipts and fields named `initial_pr_snapshot` preserve
initial publication state; later operation snapshots can be newer. They are not
live observations of branch heads, PR descriptions, mergeability, or CI. Fresh
final publication/CI observations are separately identified evidence.

`protected-archives.json` is retained as historical evidence. A comparison is
listed as tied to the packaging revision only when its `checked_commit`,
baseline, baseline inventory SHA-256, and protected-file count agree with the
packaging snapshot. The `changed_or_missing` result remains explicit. A matching
receipt is not an independent revalidation of the protected files.

The template also discovers optional `protected-archives*.json`,
`final-protected*.json`, and `final-archive*.json` comparison receipts with the
same structured fields. To use another final-comparison filename, add it as a
`protected-file-comparison` attachment in a reviewed copy of the template.

Selection is limited to small files. Discovery is flat; the template additionally
allows exact publication-receipt paths. Symlinks, changing inputs, missing
required historical receipts, and common credential forms cause a refusal before
copying. The script does not silently redact original logs. The source directory
can contain other operational files; unselected scripts, publication artifacts,
draft prose, and research export directories are not included.
