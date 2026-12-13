# Verification execution receipts

Generated at 2026-12-13T20:10:30.084205+00:00.

Committed source snapshot: `c737a464c0e2f0330d3c3d44c9e8bb112775cab5`. Baseline: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Snapshot tree: `8c50af4198e40d5c9a31061fbd21d543bc5d548b`. Baseline tree: `9c8371eef6f0a6b456091bde647da2416e9cf518`.

This package inventories exact recorded executions. It does **not** compute an overall pass, rerun checks, approve a release, or treat successful tooling tests as scientific success. All links are relative; original commands retain their recorded paths.

[Machine-readable manifest](manifest.json) · [SHA-256 inventory](SHA256SUMS) · [Changed-file inventory](changed-files.json) · [Packaging script](packaging/package_verification_receipts.py) · [Selection policy](packaging/receipt-selection.json)

## Interpretation limits

- Recorded HEAD and its tree are not a capture of uncommitted source. Tree equality identifies identical committed content even when local and published commit IDs differ. Newer receipts preserve source-tree and before/after worktree status; older missing fields remain unknown.
- Exit codes, including negative signal return codes, are preserved. Exit zero records process completion; nonzero outcomes and orphan logs are never relabelled as passes.
- Calibration archive mismatch evidence remains a scientific negative even if unit tests, fresh-repeat diagnostics, tamper rejection, source-history recovery, or formatting finish successfully.
- Browser assertions from incomplete runs remain partial evidence. A no-WebGL discovery probe cannot establish the normal renderer or Site Index gate.
- The changed-file inventory compares the two committed trees. It excludes later packaging files and any uncommitted source.

Packaging worktree clean: **true**. Execution counts: `{"exit-zero": 101, "nonzero-exit": 36, "not-recorded": 14}`.

## Scientific archive mismatch receipts

- [calibration-node22-subset](logs/calibration-node22-subset.log)
- [calibration-replay](logs/calibration-replay.log)
- [calibration-replay-check](logs/calibration-replay-check.log)
- [calibration-v2-full](logs/calibration-v2-full.log)
- [calibration-v2-replay-check](logs/calibration-v2-replay-check.log)
- [calibration-v2-verify](logs/calibration-v2-verify.log)
- [calibration-verify](logs/calibration-verify.log)

## Protected archived evidence

[Baseline protected-file SHA-256 inventory](evidence/baseline-archive-sha256.json): 2000 paths; SHA-256 `61023445f89fc48133ac7c241d26484d24ca0539db6256d4adfdb650fe3462ea`.

Comparison receipt tied to the packaged HEAD and this inventory: **present**. Existing comparisons remain historical when their recorded revision differs.

- [final-protected-archives-published.json](evidence/final-protected-archives-published.json): checked `c737a464c0e2f0330d3c3d44c9e8bb112775cab5`; 0 recorded changed/missing paths; matches packaged HEAD: `true`.
- [final-protected-archives-scalar.json](evidence/final-protected-archives-scalar.json): checked `f80bf2c352e471462d052c8e861d6f82801e879b`; 0 recorded changed/missing paths; matches packaged HEAD: `false`.
- [final-protected-archives-tablet.json](evidence/final-protected-archives-tablet.json): checked `af7af0a91bb4af6229924c04620cdc6783725cd8`; 0 recorded changed/missing paths; matches packaged HEAD: `false`.
- [final-protected-archives.json](evidence/final-protected-archives.json): checked `8c01aaaf882979ceb2b6e18023d4c224c2f51f0e`; 0 recorded changed/missing paths; matches packaged HEAD: `false`.
- [protected-archives.json](evidence/protected-archives.json): checked `ce9816d65e7a454204bcab4c31b0a62ac537daec`; 0 recorded changed/missing paths; matches packaged HEAD: `false`.

## Publication source equivalence

These are preserved publication receipts, not a new remote verification. The table uses each receipt's explicit top-level commit/tree fields. Nested PR objects are dated snapshots: original/container-fix receipts and fields named initial_pr_snapshot preserve initial publication state, while later operation snapshots retain their own observation scope. None is a live assertion of current branch heads, descriptions, mergeability, or CI. Tree equality compares committed file contents; it does not transfer execution-time cleanliness or a successful scientific outcome.

| Receipt | Local commit | Remote commit | Recorded tree | At snapshot tree |
| --- | --- | --- | --- | --- |
| [ablation-ci-fix-remote.json](evidence/ablation-ci-fix-remote.json) | `99afb78268116719afaeb23108ebd37a16edfae6` | `09a1939410a48b328a4387f35964a11ed864cb16` | `ef1b944ae7fe62ca036234b4388ea8a0cf0439f1` | false |
| [ablation-entry-scalar-remote.json](evidence/ablation-entry-scalar-remote.json) | `bdcd494b4150756cab170bd0daa44c04ec2d3d02` | `9849a5c77f471461a2923908b2332398ec78dd19` | `70c40cd5f5ad43ba10493cb1f5cbb97485f8e5ec` | false |
| [ablation-remote.json](evidence/ablation-remote.json) | `23daf0f0bf7161d06e203b6e7736d635998e9350` | `9c3cd15572e9cc14774c39460a5388daa3391924` | `4c1714f541f19fc7e7b7584e2c241f3974fd0005` | false |
| [calibration-entry-scalar-remote.json](evidence/calibration-entry-scalar-remote.json) | `772850cc82ce69305281e4d9828c4f70b0dbb26d` | `b9d2cce9a8935aa8e54c2c53c1b59215bb39ce45` | `b550761b2915a0557327fdb6a81ea0e557aa1cf5` | false |
| [calibration-remote.json](evidence/calibration-remote.json) | `ee1661d00572a4b07317e0ad5ce013b200fbd21d` | `6921f2265648df8c2133ad14fd3ed5ddc9392d2e` | `9f33969e2fde59fc96cfb17620cf2ef0484f949b` | false |
| [claims-entry-scalar-remote.json](evidence/claims-entry-scalar-remote.json) | `4277c29a1819faea9cef47c2eec68edd4910e8b7` | `e92f8a29231d98cbb536306d5e011ca26346ec39` | `ba0f14c16044e5e60748660df4ced957e5bca9ac` | false |
| [claims-remote.json](evidence/claims-remote.json) | `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7` | `9ac7cb7d51725441a9a389718fc9de97f34fcfe1` | `4d930519b5989c77646cf5c7dd461fc302421753` | false |
| [toolchain-container-fix-remote.json](evidence/toolchain-container-fix-remote.json) | `998606139fb0b79055305563c597df115cde92c3` | `b076dde1d7e7fc82c2ad34e23fe5a90eda2d9e3e` | `7f7fe1387fe7d25f7ece05edf7cfad4be4f2c5aa` | false |
| [toolchain-entry-scalar-remote.json](evidence/toolchain-entry-scalar-remote.json) | `095fe1f6fafbd3aa3fd91813cf15bd8b1ae4b7ac` | `5a494da4e5851b31307401c0f796fb62b3281896` | `804da91a8d68c329efc259496531683b736b5a0e` | false |
| [toolchain-remote.json](evidence/toolchain-remote.json) | `55e3e8b450d7279cfa6972f51965b6388b239a4c` | `79886b415e1f1d4c8ce453532d5b6224ef22beac` | `f16e1d7cf0d019a39045353f83dea2016dc410bc` | false |
| [worlds-container-fix-remote.json](evidence/worlds-container-fix-remote.json) | `aa0febb02232c59b3ca7d1c1637e9e1c4213db26` | `197b033f185aab5b3129865abdcb0f23f372fd6a` | `88fe35a7fc0583c553c33edd003c308877b4cc2f` | false |
| [worlds-entry-scalar-remote.json](evidence/worlds-entry-scalar-remote.json) | `f80bf2c352e471462d052c8e861d6f82801e879b` | `f729dd4756e1df4b838713767477fab157c66859` | `55caaefa414b411d978de190fcd7405df5d72aa6` | false |
| [worlds-remote.json](evidence/worlds-remote.json) | `8c01aaaf882979ceb2b6e18023d4c224c2f51f0e` | `21ff006a4f8ed6c73e0a169ccfa013caa65df474` | `d7ce7e254a6ccb5773236803898661ab99bb6c7e` | false |

## Execution index

| Receipt | Exit | Recorded HEAD | Recorded tree | At snapshot tree | Raw evidence |
| --- | ---: | --- | --- | --- | --- |
| ablation-acquisition | 0 | `a9d7259bd22e` | `unknown` | unknown | [log](logs/ablation-acquisition.log) · [metadata](metadata/ablation-acquisition.json) |
| ablation-archived-evidence-preserved | 0 | `a9d7259bd22e` | `unknown` | unknown | [log](logs/ablation-archived-evidence-preserved.log) · [metadata](metadata/ablation-archived-evidence-preserved.json) |
| ablation-ci-complete | unknown | `09a1939410a4` | `unknown` | unknown | [log](logs/ablation-ci-complete.log) · [metadata](metadata/ablation-ci-complete.json) |
| ablation-ci-missing-dependency | unknown | `unknown` | `unknown` | unknown | [log](logs/ablation-ci-missing-dependency.log) |
| ablation-full-replay | 0 | `5dc34312cba1` | `unknown` | unknown | [log](logs/ablation-full-replay.log) · [metadata](metadata/ablation-full-replay.json) |
| ablation-triad-build | 0 | `d1910f94068f` | `unknown` | unknown | [log](logs/ablation-triad-build.log) · [metadata](metadata/ablation-triad-build.json) |
| ablation-unit-before-run | 0 | `d1910f94068f` | `unknown` | unknown | [log](logs/ablation-unit-before-run.log) · [metadata](metadata/ablation-unit-before-run.json) |
| ablation-unit-development | 0 | `d1910f94068f` | `unknown` | unknown | [log](logs/ablation-unit-development.log) · [metadata](metadata/ablation-unit-development.json) |
| ablation-unit-record | 0 | `a9d7259bd22e` | `unknown` | unknown | [log](logs/ablation-unit-record.log) · [metadata](metadata/ablation-unit-record.json) |
| baseline-check | 137 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-check.log) · [metadata](metadata/baseline-check.json) |
| baseline-check-retry | 137 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-check-retry.log) · [metadata](metadata/baseline-check-retry.json) |
| baseline-claims | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-claims.log) · [metadata](metadata/baseline-claims.json) |
| baseline-discovery | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-discovery.log) · [metadata](metadata/baseline-discovery.json) |
| baseline-exit | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-exit.log) · [metadata](metadata/baseline-exit.json) |
| baseline-lint-bounded | -6 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-lint-bounded.log) · [metadata](metadata/baseline-lint-bounded.json) |
| baseline-model | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-model.log) · [metadata](metadata/baseline-model.json) |
| baseline-noeterra | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-noeterra.log) · [metadata](metadata/baseline-noeterra.json) |
| baseline-tests | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-tests.log) · [metadata](metadata/baseline-tests.json) |
| baseline-wasm | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/baseline-wasm.log) · [metadata](metadata/baseline-wasm.json) |
| calibration-adversarial-review-tests | 0 | `cd2417efee91` | `unknown` | unknown | [log](logs/calibration-adversarial-review-tests.log) · [metadata](metadata/calibration-adversarial-review-tests.json) |
| calibration-format | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/calibration-format.log) · [metadata](metadata/calibration-format.json) |
| calibration-format-final | 0 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-format-final.log) · [metadata](metadata/calibration-format-final.json) |
| calibration-independent-replay | 0 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-independent-replay.log) · [metadata](metadata/calibration-independent-replay.json) |
| calibration-lint | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/calibration-lint.log) · [metadata](metadata/calibration-lint.json) |
| calibration-lint-final | -9 | `a66004f67b1b` | `unknown` | unknown | [log](logs/calibration-lint-final.log) · [metadata](metadata/calibration-lint-final.json) |
| calibration-lint-fixed | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/calibration-lint-fixed.log) · [metadata](metadata/calibration-lint-fixed.json) |
| calibration-node22-subset | 1 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-node22-subset.log) · [metadata](metadata/calibration-node22-subset.json) |
| calibration-node24-repeat | 0 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-node24-repeat.log) · [metadata](metadata/calibration-node24-repeat.json) |
| calibration-replay | 1 | `a66004f67b1b` | `unknown` | unknown | [log](logs/calibration-replay.log) · [metadata](metadata/calibration-replay.json) |
| calibration-replay-check | 1 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-replay-check.log) · [metadata](metadata/calibration-replay-check.json) |
| calibration-smoke | 2 | `b99a08e36eb1` | `unknown` | unknown | [log](logs/calibration-smoke.log) · [metadata](metadata/calibration-smoke.json) |
| calibration-smoke-fixed | 0 | `a66004f67b1b` | `unknown` | unknown | [log](logs/calibration-smoke-fixed.log) · [metadata](metadata/calibration-smoke-fixed.json) |
| calibration-smoke-verify | 0 | `a66004f67b1b` | `unknown` | unknown | [log](logs/calibration-smoke-verify.log) · [metadata](metadata/calibration-smoke-verify.json) |
| calibration-tamper | 0 | `a66004f67b1b` | `unknown` | unknown | [log](logs/calibration-tamper.log) · [metadata](metadata/calibration-tamper.json) |
| calibration-tests | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/calibration-tests.log) · [metadata](metadata/calibration-tests.json) |
| calibration-tests-final | 0 | `b99a08e36eb1` | `unknown` | unknown | [log](logs/calibration-tests-final.log) · [metadata](metadata/calibration-tests-final.json) |
| calibration-typecheck | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/calibration-typecheck.log) · [metadata](metadata/calibration-typecheck.json) |
| calibration-v2-artifact-format-check | 0 | `ef545b555a15` | `unknown` | unknown | [log](logs/calibration-v2-artifact-format-check.log) · [metadata](metadata/calibration-v2-artifact-format-check.json) |
| calibration-v2-format-check | 0 | `cd2417efee91` | `unknown` | unknown | [log](logs/calibration-v2-format-check.log) · [metadata](metadata/calibration-v2-format-check.json) |
| calibration-v2-full | 1 | `ef545b555a15` | `unknown` | unknown | [log](logs/calibration-v2-full.log) · [metadata](metadata/calibration-v2-full.json) |
| calibration-v2-replay-check | 1 | `ef545b555a15` | `unknown` | unknown | [log](logs/calibration-v2-replay-check.log) · [metadata](metadata/calibration-v2-replay-check.json) |
| calibration-v2-tamper-check | 0 | `ef545b555a15` | `unknown` | unknown | [log](logs/calibration-v2-tamper-check.log) · [metadata](metadata/calibration-v2-tamper-check.json) |
| calibration-v2-targeted-tests | 0 | `cd2417efee91` | `unknown` | unknown | [log](logs/calibration-v2-targeted-tests.log) · [metadata](metadata/calibration-v2-targeted-tests.json) |
| calibration-v2-verify | 1 | `ef545b555a15` | `unknown` | unknown | [log](logs/calibration-v2-verify.log) · [metadata](metadata/calibration-v2-verify.json) |
| calibration-verify | 1 | `35b8e8461370` | `unknown` | unknown | [log](logs/calibration-verify.log) · [metadata](metadata/calibration-verify.json) |
| claims-baseline | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-baseline.log) · [metadata](metadata/claims-baseline.json) |
| claims-check-bun | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-check-bun.log) · [metadata](metadata/claims-check-bun.json) |
| claims-check-command | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-check-command.log) · [metadata](metadata/claims-check-command.json) |
| claims-check-node | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-check-node.log) · [metadata](metadata/claims-check-node.json) |
| claims-committed-check | 0 | `2bd8d51fbb10` | `unknown` | unknown | [log](logs/claims-committed-check.log) · [metadata](metadata/claims-committed-check.json) |
| claims-entry-scalar-check | 0 | `4277c29a1819` | `ba0f14c16044` | false | [log](logs/claims-entry-scalar-check.log) · [metadata](metadata/claims-entry-scalar-check.json) |
| claims-entry-scalar-format | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-entry-scalar-format.log) · [metadata](metadata/claims-entry-scalar-format.json) |
| claims-entry-scalar-format-final | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-entry-scalar-format-final.log) · [metadata](metadata/claims-entry-scalar-format-final.json) |
| claims-entry-scalar-tests | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-entry-scalar-tests.log) · [metadata](metadata/claims-entry-scalar-tests.json) |
| claims-entry-scalar-write | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-entry-scalar-write.log) · [metadata](metadata/claims-entry-scalar-write.json) |
| claims-entry-scalar-write-final | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-entry-scalar-write-final.log) · [metadata](metadata/claims-entry-scalar-write-final.json) |
| claims-format | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-format.log) · [metadata](metadata/claims-format.json) |
| claims-format-check | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-format-check.log) · [metadata](metadata/claims-format-check.json) |
| claims-scalar-ablation-integration | 0 | `bdcd494b4150` | `70c40cd5f5ad` | false | [log](logs/claims-scalar-ablation-integration.log) · [metadata](metadata/claims-scalar-ablation-integration.json) |
| claims-scalar-calibration-integration | 0 | `772850cc82ce` | `b550761b2915` | false | [log](logs/claims-scalar-calibration-integration.log) · [metadata](metadata/claims-scalar-calibration-integration.json) |
| claims-scalar-toolchain-integration | 0 | `095fe1f6fafb` | `804da91a8d68` | false | [log](logs/claims-scalar-toolchain-integration.log) · [metadata](metadata/claims-scalar-toolchain-integration.json) |
| claims-schema-v2-preservation | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-schema-v2-preservation.log) · [metadata](metadata/claims-schema-v2-preservation.json) |
| claims-schema-v2-preservation-clean | 0 | `4277c29a1819` | `ba0f14c16044` | false | [log](logs/claims-schema-v2-preservation-clean.log) · [metadata](metadata/claims-schema-v2-preservation-clean.json) |
| claims-schema-v2-tamper | 0 | `2bd8d51fbb10` | `4d930519b598` | false | [log](logs/claims-schema-v2-tamper.log) · [metadata](metadata/claims-schema-v2-tamper.json) |
| claims-targeted-tests | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-targeted-tests.log) · [metadata](metadata/claims-targeted-tests.json) |
| claims-targeted-tests-final | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/claims-targeted-tests-final.log) · [metadata](metadata/claims-targeted-tests-final.json) |
| final-build | 0 | `8c01aaaf8829` | `d7ce7e254a6c` | false | [log](logs/final-build.log) · [metadata](metadata/final-build.json) |
| final-check | 1 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-check.log) · [metadata](metadata/final-check.json) |
| final-claims | 0 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-claims.log) · [metadata](metadata/final-claims.json) |
| final-discovery | 0 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-discovery.log) · [metadata](metadata/final-discovery.json) |
| final-exit | 0 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-exit.log) · [metadata](metadata/final-exit.json) |
| final-model | 0 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-model.log) · [metadata](metadata/final-model.json) |
| final-navigation | 0 | `8c01aaaf8829` | `d7ce7e254a6c` | false | [log](logs/final-navigation.log) · [metadata](metadata/final-navigation.json) · [structured result](evidence/final-navigation.results.json) |
| final-noeterra | 0 | `aa0febb02232` | `88fe35a7fc05` | false | [log](logs/final-noeterra.log) · [metadata](metadata/final-noeterra.json) |
| final-published-container-ci | unknown | `e5ac5ece7e20` | `unknown` | unknown | [log](logs/final-published-container-ci.log) · [metadata](metadata/final-published-container-ci.json) |
| final-published-tablet | 0 | `c737a464c0e2` | `8c50af4198e4` | true | [log](logs/final-published-tablet.log) · [metadata](metadata/final-published-tablet.json) · [structured result](evidence/final-published-tablet.results.json) |
| final-published-tablet-server | unknown | `unknown` | `unknown` | unknown | [log](logs/final-published-tablet-server.log) |
| final-published-vite-bundle | 0 | `c737a464c0e2` | `8c50af4198e4` | true | [log](logs/final-published-vite-bundle.log) · [metadata](metadata/final-published-vite-bundle.json) |
| final-scalar-build | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-build.log) · [metadata](metadata/final-scalar-build.json) |
| final-scalar-claims | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-claims.log) · [metadata](metadata/final-scalar-claims.json) |
| final-scalar-discovery | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-discovery.log) · [metadata](metadata/final-scalar-discovery.json) |
| final-scalar-evidence | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-evidence.log) · [metadata](metadata/final-scalar-evidence.json) |
| final-scalar-exit | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-exit.log) · [metadata](metadata/final-scalar-exit.json) |
| final-scalar-model | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-model.log) · [metadata](metadata/final-scalar-model.json) |
| final-scalar-noeterra | 0 | `f80bf2c352e4` | `55caaefa414b` | false | [log](logs/final-scalar-noeterra.log) · [metadata](metadata/final-scalar-noeterra.json) |
| final-source-ci-routes | unknown | `unknown` | `unknown` | unknown | [log](logs/final-source-ci-routes.log) |
| final-source-ci-validation | unknown | `b361f370f69b` | `unknown` | unknown | [log](logs/final-source-ci-validation.log) · [metadata](metadata/final-source-ci-validation.json) |
| integrated-build | 2 | `0a84e2294431` | `unknown` | unknown | [log](logs/integrated-build.log) · [metadata](metadata/integrated-build.json) |
| integrated-check | 137 | `0a84e2294431` | `unknown` | unknown | [log](logs/integrated-check.log) · [metadata](metadata/integrated-check.json) |
| integrated-claims | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-claims.log) · [metadata](metadata/integrated-claims.json) |
| integrated-discovery | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-discovery.log) · [metadata](metadata/integrated-discovery.json) |
| integrated-exit | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-exit.log) · [metadata](metadata/integrated-exit.json) |
| integrated-format-pre-nav | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-format-pre-nav.log) · [metadata](metadata/integrated-format-pre-nav.json) |
| integrated-lint-bun | -9 | `0a84e2294431` | `unknown` | unknown | [log](logs/integrated-lint-bun.log) · [metadata](metadata/integrated-lint-bun.json) |
| integrated-model | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-model.log) · [metadata](metadata/integrated-model.json) |
| integrated-noeterra | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-noeterra.log) · [metadata](metadata/integrated-noeterra.json) |
| integrated-toolchain | 0 | `ce9816d65e7a` | `unknown` | unknown | [log](logs/integrated-toolchain.log) · [metadata](metadata/integrated-toolchain.json) |
| lint-batch4-sixteen | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-batch4-sixteen.log) · [metadata](metadata/lint-batch4-sixteen.json) |
| lint-batches-unit | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-batches-unit.log) · [metadata](metadata/lint-batches-unit.json) |
| lint-batches-unit-child | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-batches-unit-child.log) · [metadata](metadata/lint-batches-unit-child.json) |
| lint-bounded-complete | 2 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-bounded-complete.log) · [metadata](metadata/lint-bounded-complete.json) |
| lint-bounded-discovery-child | 2 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-bounded-discovery-child.log) · [metadata](metadata/lint-bounded-discovery-child.json) |
| lint-child-scope-audit | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-child-scope-audit.log) · [metadata](metadata/lint-child-scope-audit.json) |
| lint-scope-audit | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-scope-audit.log) · [metadata](metadata/lint-scope-audit.json) |
| lint-type-aware-proof | 1 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-type-aware-proof.log) · [metadata](metadata/lint-type-aware-proof.json) |
| lint-type-aware-proof-lean | 0 | `edaa68ca28ba` | `unknown` | unknown | [log](logs/lint-type-aware-proof-lean.log) · [metadata](metadata/lint-type-aware-proof-lean.json) |
| navigation-browser-clean-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-clean-dev.log) · [metadata](metadata/navigation-browser-clean-dev.json) |
| navigation-browser-complete-dev | unknown | `unknown` | `unknown` | unknown | [log](logs/navigation-browser-complete-dev.log) |
| navigation-browser-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-dev.log) · [metadata](metadata/navigation-browser-dev.json) |
| navigation-browser-dev-retry | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-dev-retry.log) · [metadata](metadata/navigation-browser-dev-retry.json) |
| navigation-browser-discovery-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-discovery-dev.log) · [metadata](metadata/navigation-browser-discovery-dev.json) |
| navigation-browser-final-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-final-dev.log) · [metadata](metadata/navigation-browser-final-dev.json) |
| navigation-browser-focus-fixed | unknown | `unknown` | `unknown` | unknown | [log](logs/navigation-browser-focus-fixed.log) |
| navigation-browser-frames-dev | unknown | `unknown` | `unknown` | unknown | [log](logs/navigation-browser-frames-dev.log) |
| navigation-browser-functional-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-functional-dev.log) · [metadata](metadata/navigation-browser-functional-dev.json) |
| navigation-browser-guards | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-guards.log) · [metadata](metadata/navigation-browser-guards.json) |
| navigation-browser-owned-dev | unknown | `unknown` | `unknown` | unknown | [log](logs/navigation-browser-owned-dev.log) |
| navigation-browser-production | 1 | `0a84e2294431` | `unknown` | unknown | [log](logs/navigation-browser-production.log) · [metadata](metadata/navigation-browser-production.json) · [structured result](evidence/navigation-browser-production.results.json) |
| navigation-browser-serial-dev | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-serial-dev.log) · [metadata](metadata/navigation-browser-serial-dev.json) · [structured result](evidence/navigation-browser-serial-dev.results.json) |
| navigation-browser-shell | 1 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-browser-shell.log) · [metadata](metadata/navigation-browser-shell.json) |
| navigation-fallback-guard-rejection | 1 | `bd702eb0e177` | `unknown` | unknown | [log](logs/navigation-fallback-guard-rejection.log) · [metadata](metadata/navigation-fallback-guard-rejection.json) |
| navigation-fallback-production | 1 | `7977e2cbf4bd` | `unknown` | unknown | [log](logs/navigation-fallback-production.log) · [metadata](metadata/navigation-fallback-production.json) · [structured result](evidence/navigation-fallback-production.results.json) |
| navigation-fallback-static | 0 | `bd702eb0e177` | `unknown` | unknown | [log](logs/navigation-fallback-static.log) · [metadata](metadata/navigation-fallback-static.json) |
| navigation-format | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-format.log) · [metadata](metadata/navigation-format.json) |
| navigation-format-final | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-format-final.log) · [metadata](metadata/navigation-format-final.json) |
| navigation-harness-lint | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-harness-lint.log) · [metadata](metadata/navigation-harness-lint.json) |
| navigation-harness-lint-final | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/navigation-harness-lint-final.log) · [metadata](metadata/navigation-harness-lint-final.json) |
| packaging-tree-provenance | 0 | `8c01aaaf8829` | `d7ce7e254a6c` | false | [log](logs/packaging-tree-provenance.log) · [metadata](metadata/packaging-tree-provenance.json) |
| packaging-unit | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/packaging-unit.log) · [metadata](metadata/packaging-unit.json) |
| source-history-portability | 0 | `23daf0f0bf71` | `unknown` | unknown | [log](logs/source-history-portability.log) · [metadata](metadata/source-history-portability.json) |
| tablet-fix-build | 137 | `af7af0a91bb4` | `5689a014d1b7` | false | [log](logs/tablet-fix-build.log) · [metadata](metadata/tablet-fix-build.json) |
| tablet-fix-build-bounded | 137 | `af7af0a91bb4` | `5689a014d1b7` | false | [log](logs/tablet-fix-build-bounded.log) · [metadata](metadata/tablet-fix-build-bounded.json) |
| tablet-fix-format | 0 | `af7af0a91bb4` | `5689a014d1b7` | false | [log](logs/tablet-fix-format.log) · [metadata](metadata/tablet-fix-format.json) |
| tablet-fix-worlds | unknown | `unknown` | `unknown` | unknown | [log](logs/tablet-fix-worlds.log) |
| toolchain-check | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/toolchain-check.log) · [metadata](metadata/toolchain-check.json) |
| toolchain-claims | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/toolchain-claims.log) · [metadata](metadata/toolchain-claims.json) |
| toolchain-claims-write | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/toolchain-claims-write.log) · [metadata](metadata/toolchain-claims-write.json) |
| toolchain-container-first-ci | unknown | `79886b415e1f` | `unknown` | unknown | [log](logs/toolchain-container-first-ci.log) · [metadata](metadata/toolchain-container-first-ci.json) |
| toolchain-container-integrated-ci | unknown | `197b033f185a` | `unknown` | unknown | [log](logs/toolchain-container-integrated-ci.log) · [metadata](metadata/toolchain-container-integrated-ci.json) |
| toolchain-container-scalar-ci | unknown | `b361f370f69b` | `unknown` | unknown | [log](logs/toolchain-container-scalar-ci.log) · [metadata](metadata/toolchain-container-scalar-ci.json) |
| toolchain-integrated-focused | 0 | `55e3e8b450d7` | `f16e1d7cf0d0` | false | [log](logs/toolchain-integrated-focused.log) · [metadata](metadata/toolchain-integrated-focused.json) |
| toolchain-single-lock-final-metadata | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-final-metadata.log) · [metadata](metadata/toolchain-single-lock-final-metadata.json) |
| toolchain-single-lock-final-syntax | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-final-syntax.log) · [metadata](metadata/toolchain-single-lock-final-syntax.json) |
| toolchain-single-lock-final-tests | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-final-tests.log) · [metadata](metadata/toolchain-single-lock-final-tests.json) |
| toolchain-single-lock-metadata | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-metadata.log) · [metadata](metadata/toolchain-single-lock-metadata.json) |
| toolchain-single-lock-release-selection | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-release-selection.log) · [metadata](metadata/toolchain-single-lock-release-selection.json) |
| toolchain-single-lock-syft | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-syft.log) · [metadata](metadata/toolchain-single-lock-syft.json) |
| toolchain-single-lock-syft-coverage | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-syft-coverage.log) · [metadata](metadata/toolchain-single-lock-syft-coverage.json) |
| toolchain-single-lock-syntax | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-syntax.log) · [metadata](metadata/toolchain-single-lock-syntax.json) |
| toolchain-single-lock-tests | 0 | `6f5b03885dbf` | `unknown` | unknown | [log](logs/toolchain-single-lock-tests.log) · [metadata](metadata/toolchain-single-lock-tests.json) |
| toolchain-tests | 0 | `5a2823bcb175` | `unknown` | unknown | [log](logs/toolchain-tests.log) · [metadata](metadata/toolchain-tests.json) |

## Exact commands and result scope

### ablation-acquisition

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a9d7259bd22ec76595138d8474e3c85f8ae7f0c6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env OPENBLAS_NUM_THREADS=1 python experiments/crosslab/component-ablation/run.py /workspace/scratch/960aa8b09a65/lop-nur-ablation-record-v1 --circle /workspace/scratch/960aa8b09a65/circle --triad /workspace/scratch/960aa8b09a65/triad --target /tmp/lop-nur-triad-build
```

Log SHA-256: `36f500ca1f05f67f39ab6a2e4d5fe0abd006fe79b6a65626d807a5b1703f50b7`. [Exact output](logs/ablation-acquisition.log).

### ablation-archived-evidence-preserved

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a9d7259bd22ec76595138d8474e3c85f8ae7f0c6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
git diff --exit-code 5a2823bcb1757d35e36271dd99b8c49e5915c224 -- experiments/crosslab/assumptions experiments/crosslab/replication experiments/crosslab/planning
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/ablation-archived-evidence-preserved.log).

### ablation-ci-complete

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `09a1939410a48b328a4387f35964a11ed864cb16`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **success**; repository: `topherchris420/lop-nur-twin`; run: `49150525366`; job: `151196128292`. The exact remote receipt is linked in the execution index.

Log SHA-256: `db1bba9ac472027458a7a535b70b791d24178a6431c8709aeff00180e49f3ab6`. [Exact output](logs/ablation-ci-complete.log).

Remote CI conclusion and source commit are preserved separately from local process exit codes. Successful reconstruction and replay do not imply that the experiment passed its usefulness criteria.

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### ablation-ci-missing-dependency

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `00196a319a6baff20ab60ad36eea1694e197b603c6718169090a5ca1a3a74bce`. [Exact output](logs/ablation-ci-missing-dependency.log).

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### ablation-full-replay

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5dc34312cba17b5ffdaf00e62574a2f6be20e717`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env OPENBLAS_NUM_THREADS=1 python experiments/crosslab/component-ablation/run.py experiments/crosslab/component-ablation/record --replay --circle /workspace/scratch/960aa8b09a65/circle --triad /workspace/scratch/960aa8b09a65/triad --target /tmp/lop-nur-triad-build
```

Log SHA-256: `6b56c4b2764abd8b0692109e40bd3b42b8ecc46163d5c432daa25d60e7a0e509`. [Exact output](logs/ablation-full-replay.log).

Reproducing the recorded experiment does not imply that the combined arm passed its preregistered usefulness criteria.

### ablation-triad-build

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `d1910f94068f9a939250d5407c2cbcd8d8bc2868`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
cargo build --locked --manifest-path /workspace/scratch/960aa8b09a65/triad/Cargo.toml --target-dir /tmp/lop-nur-triad-build --bin triad
```

Log SHA-256: `6b7ff9312930ddbb1a7b7f5c5537734a808173e309dd6e3eda7a82f2065c1052`. [Exact output](logs/ablation-triad-build.log).

### ablation-unit-before-run

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `d1910f94068f9a939250d5407c2cbcd8d8bc2868`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env OPENBLAS_NUM_THREADS=1 CIRCLE_CHECKOUT=/workspace/scratch/960aa8b09a65/circle python -m unittest discover -s experiments/crosslab/component-ablation -p 'test_*.py' -v
```

Log SHA-256: `48805a96260251c0581b60e68a673ae72256ec151b88ef5da77482f3dbca7cac`. [Exact output](logs/ablation-unit-before-run.log).

### ablation-unit-development

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `d1910f94068f9a939250d5407c2cbcd8d8bc2868`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env OPENBLAS_NUM_THREADS=1 CIRCLE_CHECKOUT=/workspace/scratch/960aa8b09a65/circle python -m unittest discover -s experiments/crosslab/component-ablation -p 'test_*.py' -v
```

Log SHA-256: `9f21e645f8576092a5fd6ff02efc96427b10ec3a4dd312728c7bb0c5e1c85aa0`. [Exact output](logs/ablation-unit-development.log).

### ablation-unit-record

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a9d7259bd22ec76595138d8474e3c85f8ae7f0c6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env OPENBLAS_NUM_THREADS=1 CIRCLE_CHECKOUT=/workspace/scratch/960aa8b09a65/circle python -m unittest discover -s experiments/crosslab/component-ablation -p 'test_*.py' -v
```

Log SHA-256: `a0039ea724d0fff8545834425cb2e5a4a5ef556d5a3b2ed3fc385b869dc2b47c`. [Exact output](logs/ablation-unit-record.log).

### baseline-check

Execution: **nonzero-exit**; exit code: `137`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run check
```

Log SHA-256: `1c55feb6890fc296585e990a192fca681ea5340250a89b812dace132f2e7df78`. [Exact output](logs/baseline-check.log).

### baseline-check-retry

Execution: **nonzero-exit**; exit code: `137`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run check
```

Log SHA-256: `1c55feb6890fc296585e990a192fca681ea5340250a89b812dace132f2e7df78`. [Exact output](logs/baseline-check-retry.log).

### baseline-claims

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `4af872055944f71d3882e0360f25c4967a4b568bf5e9263f10a46f656c53c2ba`. [Exact output](logs/baseline-claims.log).

### baseline-discovery

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation
```

Log SHA-256: `f5276d044190f1f581df70db3c1eefd049850bfe22a30e709885f3e931b7edd9`. [Exact output](logs/baseline-discovery.log).

### baseline-exit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check
```

Log SHA-256: `7d41e0701719278073c941e209f43265e4e101e380f677f72d536f16f8ef3dec`. [Exact output](logs/baseline-exit.log).

### baseline-lint-bounded

Execution: **nonzero-exit**; exit code: `-6`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run lint
```

Log SHA-256: `ca57ff9cb78f8576ff2dd98e3433385152dd81e5df8def5393bd26dc5c346f1a`. [Exact output](logs/baseline-lint-bounded.log).

### baseline-model

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run model:verify
```

Log SHA-256: `0faa1b99e1beb0259ad545144dc51c7ac7854239c19e2b1d86a7442ec8b3a6be`. [Exact output](logs/baseline-model.log).

### baseline-noeterra

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run noeterra:test
```

Log SHA-256: `59aa47ead3f0319b4975a471bf52d65d0c7a7269b49534f1bf219a522d43dacd`. [Exact output](logs/baseline-noeterra.log).

### baseline-tests

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env VITEST_MAX_WORKERS=2 NODE_OPTIONS=--max-old-space-size=2048 bun run test:run
```

Log SHA-256: `742f892f5fd879d482a96a1fdc0582a36c9b06d8848d22f97c4a476b6e15aa11`. [Exact output](logs/baseline-tests.log).

### baseline-wasm

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run noeterra:wasm
```

Log SHA-256: `183e919aaf585818d9f2c7681b14f99c7253124bcd90321e98ed71fa1c7cc2be`. [Exact output](logs/baseline-wasm.log).

### calibration-adversarial-review-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `cd2417efee915bbac0b1dc3c8d536b5160e5aa17`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration/artifact.test.ts scripts/echo-calibration/cli.test.ts --maxWorkers=1
```

Log SHA-256: `ab2eb14476d85a369f42863c4e6dbe60ee26f2e2c5ee280cf5b533068f3a49cf`. [Exact output](logs/calibration-adversarial-review-tests.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-format

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x prettier --check src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration.ts scripts/echo-calibration/artifact.ts scripts/echo-calibration/artifact.test.ts docs/ECHO_CALIBRATION_AUDIT.md package.json
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/calibration-format.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-format-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x prettier --check src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration.ts scripts/echo-calibration docs/ECHO_CALIBRATION_AUDIT.md docs/research/echo-calibration-replay docs/benchmarks/fly-echo-calibration-v1 docs/benchmarks/fly-echo-calibration-node22-subset package.json
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/calibration-format-final.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-independent-replay

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-replay-diagnostic.mjs docs/benchmarks/fly-echo-calibration-v1/events.json
```

Log SHA-256: `81ceb9e6ee23800347cbab643a277eb70b94a17d24e4e80479d5e997df8718df`. [Exact output](logs/calibration-independent-replay.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

This compares the newly exported event records with a fresh repeat. It does not repair or supersede the historical state-hash mismatches.

### calibration-lint

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x eslint src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration.ts scripts/echo-calibration/artifact.ts scripts/echo-calibration/artifact.test.ts
```

Log SHA-256: `feb32138dbbd42d9fcb9ae7672adf0949ed9a5ffb153a4998ff4d329cd78e439`. [Exact output](logs/calibration-lint.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-lint-final

Execution: **nonzero-exit**; exit code: `-9`. Recorded HEAD: `a66004f67b1b3e56590112c544fbee2058dae76f`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x eslint src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration.ts scripts/echo-calibration
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/calibration-lint-final.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-lint-fixed

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x eslint src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration.ts scripts/echo-calibration/artifact.ts scripts/echo-calibration/artifact.test.ts
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/calibration-lint-fixed.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-node22-subset

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-node22/node_modules/node-linux-x64/bin/node scripts/run-ts.mjs scripts/echo-calibration.ts --replay --output /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-node22-subset --cells development --arms full --seeds 4
```

Log SHA-256: `d00713992a33225cb7a65082ecbb17fbf69d1b07ecbd9c8c27ef622cbd2cf1f4`. [Exact output](logs/calibration-node22-subset.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-node24-repeat

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-replay-diagnostic.mjs docs/benchmarks/fly-echo-calibration-v1/events.json 4
```

Log SHA-256: `88b2630e60d8e95a982a47cb749f4a72e71f30204858bd44fe9c612e1060e009`. [Exact output](logs/calibration-node24-repeat.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

This is a limited fresh-repeat diagnostic, not a complete historical archive comparison.

### calibration-replay

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `a66004f67b1b3e56590112c544fbee2058dae76f`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --replay --output docs/benchmarks/fly-echo-calibration-v1
```

Log SHA-256: `ae7c3a4fd948e3aaf3656e2fdc1fc1d7eb9ae085cd0c65ed5fabba2bd0db7a79`. [Exact output](logs/calibration-replay.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-replay-check

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --replay-check docs/benchmarks/fly-echo-calibration-v1
```

Log SHA-256: `6dfc0e62cc94695917d3d752e8d3d8741881ac3071e93e9152dbb4eb180e1d34`. [Exact output](logs/calibration-replay-check.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-smoke

Execution: **nonzero-exit**; exit code: `2`. Recorded HEAD: `b99a08e36eb16296112daa1f1495727d6dffb787`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --replay --output /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-smoke --cells development --arms full --seeds 1
```

Log SHA-256: `b5147cb45cae7ef989c36fd6c3d3548e060346f90d85794793b35ad961c6e8be`. [Exact output](logs/calibration-smoke.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

This is a limited smoke run. Its selected population must not be substituted for the complete archived evaluation.

### calibration-smoke-fixed

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a66004f67b1b3e56590112c544fbee2058dae76f`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --replay --output /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-smoke --cells development --arms full --seeds 1
```

Log SHA-256: `85ccd3548b939e7b5d04241d120e6eb8f48adc9a59ab21305db3e79b1777540b`. [Exact output](logs/calibration-smoke-fixed.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

This is a limited smoke run. Its selected population must not be substituted for the complete archived evaluation.

### calibration-smoke-verify

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a66004f67b1b3e56590112c544fbee2058dae76f`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --verify /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-smoke
```

Log SHA-256: `e62344d67553f3289b5cfb8f8da38305ca71b3a1ce33a2e1616721b87fe7d6f1`. [Exact output](logs/calibration-smoke-verify.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

This is a limited smoke run. Its selected population must not be substituted for the complete archived evaluation.

### calibration-tamper

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `a66004f67b1b3e56590112c544fbee2058dae76f`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-tamper-check.py /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-smoke
```

Log SHA-256: `7b4bb2c9f72d4f09c955d29c99b19dbe80473873944707cca9d3502432f3a57b`. [Exact output](logs/calibration-tamper.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

An exit-zero negative-case test means its rejection assertions succeeded; it does not mean the underlying scientific archive replay agrees.

### calibration-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration/artifact.test.ts --maxWorkers=2
```

Log SHA-256: `356339e77444d126a64cecd7168a6b24bd04ceccc628f55493512a7d15c081ec`. [Exact output](logs/calibration-tests.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-tests-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `b99a08e36eb16296112daa1f1495727d6dffb787`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration --maxWorkers=2
```

Log SHA-256: `445fb1cdfdcb6d1ec3e23ad82aad20bbe86484a04ee17c07ac424933813c4d0f`. [Exact output](logs/calibration-tests-final.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-typecheck

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x tsc --noEmit
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/calibration-typecheck.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-artifact-format-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ef545b555a156a26da898128d866bc9aa2e929b6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun x --no-install prettier --check docs/ECHO_CALIBRATION_AUDIT.md docs/benchmarks/fly-echo-calibration-v2
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/calibration-v2-artifact-format-check.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-format-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `cd2417efee915bbac0b1dc3c8d536b5160e5aa17`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun x --no-install prettier --check scripts/echo-calibration.ts scripts/echo-calibration/artifact.ts scripts/echo-calibration/artifact.test.ts src/rain/scientific/flyEchoCalibration.ts src/rain/scientific/flyEchoCalibration.test.ts docs/ECHO_CALIBRATION_AUDIT.md
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/calibration-v2-format-check.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-full

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `ef545b555a156a26da898128d866bc9aa2e929b6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-calibration.ts --replay --output docs/benchmarks/fly-echo-calibration-v2
```

Log SHA-256: `308e549a676797b69b090b04cd6243eaba1e6393ad1a5dc6a18febf1024947f6`. [Exact output](logs/calibration-v2-full.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-replay-check

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `ef545b555a156a26da898128d866bc9aa2e929b6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-calibration.ts --replay-check docs/benchmarks/fly-echo-calibration-v2
```

Log SHA-256: `8312048f913c30bef7935eadabaf205ff4e07afce1f4499ba780c54ca7255129`. [Exact output](logs/calibration-v2-replay-check.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-tamper-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ef545b555a156a26da898128d866bc9aa2e929b6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/calibration-v2-tamper-check.py
```

Log SHA-256: `83fd3a191a24df85b5f69fbf1808461a720b58894ae40cd675082c18a2de0cb1`. [Exact output](logs/calibration-v2-tamper-check.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

An exit-zero negative-case test means its rejection assertions succeeded; it does not mean the underlying scientific archive replay agrees.

### calibration-v2-targeted-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `cd2417efee915bbac0b1dc3c8d536b5160e5aa17`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun x --no-install vitest run src/rain/scientific/flyEchoCalibration.test.ts scripts/echo-calibration/artifact.test.ts scripts/echo-calibration/cli.test.ts --maxWorkers=1
```

Log SHA-256: `b5f2498c540847888eea48b24ca9e3d95e1afd00841ba7ccce71ae0c99a75f63`. [Exact output](logs/calibration-v2-targeted-tests.log).

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-v2-verify

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `ef545b555a156a26da898128d866bc9aa2e929b6`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-calibration.ts --verify docs/benchmarks/fly-echo-calibration-v2
```

Log SHA-256: `8312048f913c30bef7935eadabaf205ff4e07afce1f4499ba780c54ca7255129`. [Exact output](logs/calibration-v2-verify.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### calibration-verify

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `35b8e8461370f0afcf2b88573e00e411ec781b5c`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run echo:calibration -- --verify docs/benchmarks/fly-echo-calibration-v1
```

Log SHA-256: `7994445c14b0a7f9b2d0e4800532adaa28cc3c01d7339e693d9c362136b70a77`. [Exact output](logs/calibration-verify.log).

**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.

Tooling, unit-test, format, smoke, and fresh-repeat outcomes do not establish agreement with the historical ECHO archive. Historical comparison remains a separate scientific gate.

### claims-baseline

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/claim-bindings.ts --check
```

Log SHA-256: `9f47245d110d12fe3cc1a97b4cd9dd6075dd51d2ab45e51b6dae37592655c966`. [Exact output](logs/claims-baseline.log).

### claims-check-bun

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun scripts/claim-bindings.ts --check
```

Log SHA-256: `7b0c403b48be96039d074bc8de7f1ca7584c4898efb5452f4e59a40f2237ba86`. [Exact output](logs/claims-check-bun.log).

### claims-check-command

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `eb8a43b4e4a3a7c95a550448d3fe2c40c313df435779a04833ddf9aa83855d34`. [Exact output](logs/claims-check-command.log).

### claims-check-node

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/claim-bindings.ts --check
```

Log SHA-256: `7b0c403b48be96039d074bc8de7f1ca7584c4898efb5452f4e59a40f2237ba86`. [Exact output](logs/claims-check-node.log).

### claims-committed-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `eb8a43b4e4a3a7c95a550448d3fe2c40c313df435779a04833ddf9aa83855d34`. [Exact output](logs/claims-committed-check.log).

### claims-entry-scalar-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `4277c29a1819faea9cef47c2eec68edd4910e8b7`.

Recorded source tree: `ba0f14c16044e5e60748660df4ced957e5bca9ac`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `f5f117384befc4c9a5a8347990b19c8d2412dd79a6c832471fb956f4230139ba`. [Exact output](logs/claims-entry-scalar-check.log).

### claims-entry-scalar-format

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun x --no-install prettier --write scripts/claims/verification.ts scripts/claims/verification-report.ts scripts/claims/verification.test.ts docs/RESEARCH_CLAIMS.md
```

Log SHA-256: `5fbb0b96ae9b0560f1bd57a7996dbd56f9ea507d4fc5e9217e1ef7d7bf8fe477`. [Exact output](logs/claims-entry-scalar-format.log).

### claims-entry-scalar-format-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun x --no-install prettier --write scripts/claim-bindings.ts scripts/claims/verification.ts scripts/claims/verification-report.ts scripts/claims/verification.test.ts docs/RESEARCH_CLAIMS.md
```

Log SHA-256: `7efc8005a42fa4aba43b45e16dbbf9b5e4a21976d6a1686133c314e1e9a98e84`. [Exact output](logs/claims-entry-scalar-format-final.log).

### claims-entry-scalar-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun x --no-install vitest run scripts/claims/claims.test.ts scripts/claims/verification.test.ts scripts/docs-links.test.ts --maxWorkers=1
```

Log SHA-256: `abf06f97955c0419ec1574a06fdd32a5edc39f8b5f13e7ce874881e1c4b942b1`. [Exact output](logs/claims-entry-scalar-tests.log).

### claims-entry-scalar-write

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run claims:write
```

Log SHA-256: `ba0fa7f32f2f9b56e80895bf7ee2fdb45b9193322b76f41d6c1a24683bd7d0f7`. [Exact output](logs/claims-entry-scalar-write.log).

### claims-entry-scalar-write-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run claims:write
```

Log SHA-256: `fe916d2965f3aa73fcb7347097f888b9c7c3bbeb696b19941076b20eb64f6a14`. [Exact output](logs/claims-entry-scalar-write-final.log).

### claims-format

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/prettier/bin/prettier.cjs --write scripts/claim-bindings.ts scripts/claims/check.ts scripts/claims/bindings.ts scripts/claims/records.ts scripts/claims/report.ts scripts/claims/verification.ts scripts/claims/verification-report.ts scripts/claims/verification.test.ts scripts/claims/bound/coverage-gaps.ts scripts/claims/bound/neural.ts scripts/claims/bound/research.ts scripts/claims/bound/worlds.ts scripts/claims/bound/collision.ts scripts/claims/annotations.json
```

Log SHA-256: `c87949647d9ddc81c47e9ea95f7106f01038406ca15d359eb46f7341a55a9246`. [Exact output](logs/claims-format.log).

### claims-format-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/prettier/bin/prettier.cjs --check scripts/claims scripts/claim-bindings.ts README.md docs/RESEARCH_CLAIMS.md
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/claims-format-check.log).

### claims-scalar-ablation-integration

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `bdcd494b4150756cab170bd0daa44c04ec2d3d02`.

Recorded source tree: `70c40cd5f5ad43ba10493cb1f5cbb97485f8e5ec`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun run claims:check
```

Log SHA-256: `f5f117384befc4c9a5a8347990b19c8d2412dd79a6c832471fb956f4230139ba`. [Exact output](logs/claims-scalar-ablation-integration.log).

### claims-scalar-calibration-integration

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `772850cc82ce69305281e4d9828c4f70b0dbb26d`.

Recorded source tree: `b550761b2915a0557327fdb6a81ea0e557aa1cf5`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun run claims:check
```

Log SHA-256: `f5f117384befc4c9a5a8347990b19c8d2412dd79a6c832471fb956f4230139ba`. [Exact output](logs/claims-scalar-calibration-integration.log).

### claims-scalar-toolchain-integration

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `095fe1f6fafbd3aa3fd91813cf15bd8b1ae4b7ac`.

Recorded source tree: `804da91a8d68c329efc259496531683b736b5a0e`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
/tmp/lop-nur-tools/node_modules/.bin/bun run claims:check
```

Log SHA-256: `f5f117384befc4c9a5a8347990b19c8d2412dd79a6c832471fb956f4230139ba`. [Exact output](logs/claims-scalar-toolchain-integration.log).

### claims-schema-v2-preservation

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-claims-schema-v2.py /workspace/scratch/960aa8b09a65/lop-nur-claims
```

Log SHA-256: `d3a2f205f61749a47fa935d9b3d32713a60443ae12d783e1eec6e5665c940e3b`. [Exact output](logs/claims-schema-v2-preservation.log).

### claims-schema-v2-preservation-clean

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `4277c29a1819faea9cef47c2eec68edd4910e8b7`.

Recorded source tree: `ba0f14c16044e5e60748660df4ced957e5bca9ac`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-claims-schema-v2.py /workspace/scratch/960aa8b09a65/lop-nur-claims
```

Log SHA-256: `cd083f050062f20e4f861848b629dc9e447ca8078961333bc2950f22ec061061`. [Exact output](logs/claims-schema-v2-preservation-clean.log).

### claims-schema-v2-tamper

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `2bd8d51fbb1003159229a82ff14d42aaf1f49ec7`.

Recorded source tree: `4d930519b5989c77646cf5c7dd461fc302421753`. Working-tree state at start: `dirty`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-claims-schema-v2-tamper.py /workspace/scratch/960aa8b09a65/lop-nur-claims
```

Log SHA-256: `4453c31656e5db03a2da0cb5e3d1a9dc5e8225aad77fad391a138d4af711776f`. [Exact output](logs/claims-schema-v2-tamper.log).

### claims-targeted-tests

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run scripts/claims/claims.test.ts scripts/claims/verification.test.ts scripts/docs-links.test.ts --maxWorkers=1
```

Log SHA-256: `cd18a9ff5cc3763700faefc918683fb60d34ff501974c781be7e0e04244a616d`. [Exact output](logs/claims-targeted-tests.log).

### claims-targeted-tests-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run scripts/claims/claims.test.ts scripts/claims/verification.test.ts scripts/docs-links.test.ts --maxWorkers=1
```

Log SHA-256: `0bf7f3b439e93bc2e704b0a1d68ac12cccdc36a72b11888a9baba9d5e5aa8391`. [Exact output](logs/claims-targeted-tests-final.log).

### final-build

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `8c01aaaf882979ceb2b6e18023d4c224c2f51f0e`.

Recorded source tree: `d7ce7e254a6ccb5773236803898661ab99bb6c7e`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run build
```

Log SHA-256: `700cf6e72a6d117ce8573964c09221ed20bd78e91feeaffb38558e4f6911850c`. [Exact output](logs/final-build.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-check

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run check
```

Log SHA-256: `02c77101f1bddd0ee3c80aad55c2080255f18dbb3ce2f11ea16b1c03205215b7`. [Exact output](logs/final-check.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-claims

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `eb8a43b4e4a3a7c95a550448d3fe2c40c313df435779a04833ddf9aa83855d34`. [Exact output](logs/final-claims.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-discovery

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation
```

Log SHA-256: `f5276d044190f1f581df70db3c1eefd049850bfe22a30e709885f3e931b7edd9`. [Exact output](logs/final-discovery.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-exit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check
```

Log SHA-256: `7d41e0701719278073c941e209f43265e4e101e380f677f72d536f16f8ef3dec`. [Exact output](logs/final-exit.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-model

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run model:verify
```

Log SHA-256: `0faa1b99e1beb0259ad545144dc51c7ac7854239c19e2b1d86a7442ec8b3a6be`. [Exact output](logs/final-model.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-navigation

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `8c01aaaf882979ceb2b6e18023d4c224c2f51f0e`.

Recorded source tree: `d7ce7e254a6ccb5773236803898661ab99bb6c7e`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 600s bun run verify:worlds
```

Log SHA-256: `2f1659429be40181c40e639039be94a5ba582b495e115cb107a063c4b18c38b7`. [Exact output](logs/final-navigation.log).

Structured browser scope: `all`; mode: `preview`; WebGL: `software`; completed: `True`; recorded assertions: 48.

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-noeterra

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `aa0febb02232c59b3ca7d1c1637e9e1c4213db26`.

Recorded source tree: `88fe35a7fc0583c553c33edd003c308877b4cc2f`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run noeterra:test
```

Log SHA-256: `7322d07189f4a9cee1ecdb4a7481867d4b5488852ac580893f08b54f4242298f`. [Exact output](logs/final-noeterra.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-published-container-ci

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `e5ac5ece7e20bf3b8a83c1b9892b4fc243bded51`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **success**; repository: `topherchris420/lop-nur-twin`; run: `49157092164`; job: `151217201170`. The exact remote receipt is linked in the execution index.

Log SHA-256: `32a993add6ee6d41203279e9002c62631384e84146b45d0d4c42b2540094a852`. [Exact output](logs/final-published-container-ci.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### final-published-tablet

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `c737a464c0e2f0330d3c3d44c9e8bb112775cab5`.

Recorded source tree: `8c50af4198e40d5c9a31061fbd21d543bc5d548b`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 120s node /workspace/scratch/960aa8b09a65/lop-nur-verification/final-published-tablet-probe.mjs
```

Log SHA-256: `4c49e0700029f1dce5fa9dc7874936885bd83e8212955c4ea63820de36c6533c`. [Exact output](logs/final-published-tablet.log).

Structured browser scope: `original HUD overlap predicate and focused keyboard/V menu regression; not the full 48-check Worlds suite`; mode: `not-recorded`; WebGL: `not-recorded`; completed: `not-recorded`; recorded assertions: 9.

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-published-tablet-server

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `f6501653a0ce9aa4f7f79561337792d1177534eb4778c50a38da77646f0443bb`. [Exact output](logs/final-published-tablet-server.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### final-published-vite-bundle

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `c737a464c0e2f0330d3c3d44c9e8bb112775cab5`.

Recorded source tree: `8c50af4198e40d5c9a31061fbd21d543bc5d548b`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 120s node node_modules/vite/bin/vite.js build
```

Log SHA-256: `1734bcc3c46f91622ac05e3d9561d0a70c34ccbb07e4374632dbd0a42c342b22`. [Exact output](logs/final-published-vite-bundle.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-build

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run build
```

Log SHA-256: `797c834bb38862987928bfbaa6013c575e39357cac6105cd6000e383b5e0a0ce`. [Exact output](logs/final-scalar-build.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-claims

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `f5f117384befc4c9a5a8347990b19c8d2412dd79a6c832471fb956f4230139ba`. [Exact output](logs/final-scalar-claims.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-discovery

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation
```

Log SHA-256: `f5276d044190f1f581df70db3c1eefd049850bfe22a30e709885f3e931b7edd9`. [Exact output](logs/final-scalar-discovery.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-evidence

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run test:evidence
```

Log SHA-256: `57e77a39ed0be5f80052622064859df2d78a676f917c29006ed30bc31de85274`. [Exact output](logs/final-scalar-evidence.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-exit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check
```

Log SHA-256: `7d41e0701719278073c941e209f43265e4e101e380f677f72d536f16f8ef3dec`. [Exact output](logs/final-scalar-exit.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-model

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run model:verify
```

Log SHA-256: `0faa1b99e1beb0259ad545144dc51c7ac7854239c19e2b1d86a7442ec8b3a6be`. [Exact output](logs/final-scalar-model.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-scalar-noeterra

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `f80bf2c352e471462d052c8e861d6f82801e879b`.

Recorded source tree: `55caaefa414b411d978de190fcd7405df5d72aa6`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun run noeterra:test
```

Log SHA-256: `630f4972d94202c417e916e516fd53f042cb7ccf62e8fc53dc82bbeb0653d4d9`. [Exact output](logs/final-scalar-noeterra.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

### final-source-ci-routes

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `7857fd7d6aea920e5a281b0b86271abc3430af13285dd69a34e46d53ddff1b71`. [Exact output](logs/final-source-ci-routes.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

The paired original lop-nur-ci-receipt/v1 metadata is preserved as an explicit evidence attachment. The remote broad browser/routes job failed: Worlds passed 48/48, routes passed 182/183 with tablet top-bar/telemetry overlap and route-step exit 1. No local process argv or exit is inferred.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### final-source-ci-validation

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `b361f370f69bf0f82c1d6919c3d44843243d3b66`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **success**; repository: `topherchris420/lop-nur-twin`; run: `49153739937`; job: `151207194351`. The exact remote receipt is linked in the execution index.

Log SHA-256: `64ead903905f64e6b6ee91583c556a3baa6a931b8cd6ec4b8424566d6d67fb15`. [Exact output](logs/final-source-ci-validation.log).

The filename is a scheduling label. Use the recorded commit and source-state caveat, not the word final, to assess applicability to the packaged revision.

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### integrated-build

Execution: **nonzero-exit**; exit code: `2`. Recorded HEAD: `0a84e2294431978f3a83fa82adb094a9919ca1eb`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run build
```

Log SHA-256: `f9e64419db8ac74f13323d94f206d41b764477f967778e64655527cef0135fce`. [Exact output](logs/integrated-build.log).

### integrated-check

Execution: **nonzero-exit**; exit code: `137`. Recorded HEAD: `0a84e2294431978f3a83fa82adb094a9919ca1eb`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run check
```

Log SHA-256: `f89e2141e9223cf3d61002e8e05f1e8b48df5bafef6cfc0d704631a34c4a3e08`. [Exact output](logs/integrated-check.log).

### integrated-claims

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `eb8a43b4e4a3a7c95a550448d3fe2c40c313df435779a04833ddf9aa83855d34`. [Exact output](logs/integrated-claims.log).

### integrated-discovery

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run rain:discovery-demo -- --verify docs/benchmarks/rain-discovery-validation
```

Log SHA-256: `f5276d044190f1f581df70db3c1eefd049850bfe22a30e709885f3e931b7edd9`. [Exact output](logs/integrated-discovery.log).

### integrated-exit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node scripts/run-ts.mjs scripts/echo-exit-figure.ts --check
```

Log SHA-256: `7d41e0701719278073c941e209f43265e4e101e380f677f72d536f16f8ef3dec`. [Exact output](logs/integrated-exit.log).

### integrated-format-pre-nav

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run format:check
```

Log SHA-256: `1d66faad74f5e8709353f7288592866bd3a9095da1174a916e7aa632949971e2`. [Exact output](logs/integrated-format-pre-nav.log).

### integrated-lint-bun

Execution: **nonzero-exit**; exit code: `-9`. Recorded HEAD: `0a84e2294431978f3a83fa82adb094a9919ca1eb`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run --bun eslint .
```

Log SHA-256: `adc5f8610f626a16412fd4cdf2f61e9c79e3b98444b36a67b401415a32ca247e`. [Exact output](logs/integrated-lint-bun.log).

### integrated-model

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run model:verify
```

Log SHA-256: `0faa1b99e1beb0259ad545144dc51c7ac7854239c19e2b1d86a7442ec8b3a6be`. [Exact output](logs/integrated-model.log).

### integrated-noeterra

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run noeterra:test
```

Log SHA-256: `e19ddb328414ab9b06bd84d2831cb364f3c82fdb0519138fd102906f11ec099c`. [Exact output](logs/integrated-noeterra.log).

### integrated-toolchain

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `ce9816d65e7a454204bcab4c31b0a62ac537daec`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run toolchain:check
```

Log SHA-256: `b36bb951265d45862b65e1941db4eed52b0f25119a49c71d70d585c6b1f7338c`. [Exact output](logs/integrated-toolchain.log).

### lint-batch4-sixteen

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=2048 node /workspace/scratch/960aa8b09a65/lop-nur-verification/lint-batch4-proof.mjs /workspace/scratch/960aa8b09a65/lop-nur-twin
```

Log SHA-256: `3d7b4158e38eb85771945558cbedc09df9439b276ca1f77e5840aa235476a0a7`. [Exact output](logs/lint-batch4-sixteen.log).

### lint-batches-unit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env VITEST_MAX_WORKERS=1 NODE_OPTIONS=--max-old-space-size=1024 bun run test:run -- scripts/lint-batches.test.ts scripts/toolchain.test.ts
```

Log SHA-256: `70cdb86bd0b67ef9cdabcb11037950fdca664a8f93de54283504003f9b052ac5`. [Exact output](logs/lint-batches-unit.log).

### lint-batches-unit-child

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env VITEST_MAX_WORKERS=1 NODE_OPTIONS=--max-old-space-size=1024 bun run test:run -- scripts/lint-batches.test.ts scripts/toolchain.test.ts
```

Log SHA-256: `562cae5674d7f57671e3db23e543950b05e7c359466d431b02b6de535313f5f7`. [Exact output](logs/lint-batches-unit-child.log).

### lint-bounded-complete

Execution: **nonzero-exit**; exit code: `2`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=2048 bun run lint
```

Log SHA-256: `5edfbc74ab8148180837aac75134467f895e9a58a1dbadc671250f45a2534d3a`. [Exact output](logs/lint-bounded-complete.log).

### lint-bounded-discovery-child

Execution: **nonzero-exit**; exit code: `2`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=2048 bun run lint
```

Log SHA-256: `6f1e2048aecb713e0c911d3bb67ef24850153d59403fafa4648b5761ea514d5e`. [Exact output](logs/lint-bounded-discovery-child.log).

### lint-child-scope-audit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=1024 python /workspace/scratch/960aa8b09a65/lop-nur-verification/lint-child-scope-proof.py /workspace/scratch/960aa8b09a65/lop-nur-twin
```

Log SHA-256: `84737f9c3d07bf94fcb222e55daff91b4fa741a1056417b7799ea5ed0c67753e`. [Exact output](logs/lint-child-scope-audit.log).

### lint-scope-audit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=1024 node /workspace/scratch/960aa8b09a65/lop-nur-verification/lint-scope-proof.mjs /workspace/scratch/960aa8b09a65/lop-nur-twin
```

Log SHA-256: `4d468847ef4270874671187f55e9c2a8550b0cc27facf5b3dcdf3fb5e2ddbe80`. [Exact output](logs/lint-scope-audit.log).

### lint-type-aware-proof

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=2048 node /workspace/scratch/960aa8b09a65/lop-nur-verification/lint-scope-proof.mjs /workspace/scratch/960aa8b09a65/lop-nur-twin --probe-rule
```

Log SHA-256: `8c88fc1adcdefa479914489c12fff061556c636b30e631f8e4995d2a67596d37`. [Exact output](logs/lint-type-aware-proof.log).

### lint-type-aware-proof-lean

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `edaa68ca28ba50eb569a0b124c68636ef25bebd5`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env NODE_OPTIONS=--max-old-space-size=2048 python /workspace/scratch/960aa8b09a65/lop-nur-verification/lint-diagnostic-proof.py /workspace/scratch/960aa8b09a65/lop-nur-twin
```

Log SHA-256: `718f7fc4419579fd66d1b5da63c4dbab0a69d784afc594ca1aeb16c0106b90cc`. [Exact output](logs/lint-type-aware-proof-lean.log).

### navigation-browser-clean-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `e1219c5f5321076e67165a2008b60429cb71ca401223aa9b6b6b02d1731c4c63`. [Exact output](logs/navigation-browser-clean-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-complete-dev

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `2389159866abdbb978061caaeb588be4bf234dd7f8695133c73c622ffcad2d0c`. [Exact output](logs/navigation-browser-complete-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### navigation-browser-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs http://127.0.0.1:4194
```

Log SHA-256: `8c3ec5a85202f29257dfb35a3884f6e78b894a780afcd55ce42c3148894e4d20`. [Exact output](logs/navigation-browser-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-dev-retry

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `5dcedecee7e4d28890680c8246c825da3d851747cf9ce00e8470a084f23415e2`. [Exact output](logs/navigation-browser-dev-retry.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-discovery-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev --discovery-only
```

Log SHA-256: `30a91fb9445edfbf7a4a31f8be51be1d146a490b04d6927f83d610edba2e3981`. [Exact output](logs/navigation-browser-discovery-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-final-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `7cefc11ffcbbffb03953f8b681949e87d9613da4ac9a51b24dc1d73689b5c6b0`. [Exact output](logs/navigation-browser-final-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-focus-fixed

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `b59deac1e110e396304c81fec290d0169fc21b3969d1f614ba33f17ca371144f`. [Exact output](logs/navigation-browser-focus-fixed.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### navigation-browser-frames-dev

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `eb32970e3e2c16d97658383fa8bdf9493012382336a166e56e68bf07f7bbf3a2`. [Exact output](logs/navigation-browser-frames-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### navigation-browser-functional-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `b65416dcd71264fe5e7e03033770eba69f6d091751aef48f664bfaa200ab83a2`. [Exact output](logs/navigation-browser-functional-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-guards

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `d905e7c79a45381df9f5103af133a888d98d66bb9ee740f913da7f03e254a0ed`. [Exact output](logs/navigation-browser-guards.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-owned-dev

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `6a1af256503ffbd4e8ecd84707a2cab3a3472a4af28c77e344766299fe992155`. [Exact output](logs/navigation-browser-owned-dev.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### navigation-browser-production

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `0a84e2294431978f3a83fa82adb094a9919ca1eb`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run verify:worlds
```

Log SHA-256: `120c0db44222ea138a3e0850ca5ca6d56df265cd97733c635f1120e8fdbf20a0`. [Exact output](logs/navigation-browser-production.log).

Structured browser scope: `all`; mode: `preview`; WebGL: `not-recorded`; completed: `False`; recorded assertions: 34.

Recorded failure: ProtocolError: Runtime.callFunctionOn timed out. Increase the 'protocolTimeout' setting in launch/connect calls for a higher timeout if needed.

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-serial-dev

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --dev
```

Log SHA-256: `da1c352031b7185e15bd76e946f3a04fd427632db794f69313fc19ed809b6cef`. [Exact output](logs/navigation-browser-serial-dev.log).

Structured browser scope: `not-recorded`; mode: `not-recorded`; WebGL: `not-recorded`; completed: `not-recorded`; recorded assertions: 43.

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-browser-shell

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs http://127.0.0.1:4194
```

Log SHA-256: `96030a39acaabfa0c8f718a65366b1a23c63201fe7f8009efe9cc5983d110890`. [Exact output](logs/navigation-browser-shell.log).

Completed individual assertions are partial evidence. An incomplete browser run does not establish a complete browser gate pass.

### navigation-fallback-guard-rejection

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `bd702eb0e177bd13dd15c9913082e41d400cc804`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node tools/world-navigation.mjs --no-webgl
```

Log SHA-256: `cdd542fcd89729d6015574a41b231483852442abac0828761852f7098bf3f6a6`. [Exact output](logs/navigation-fallback-guard-rejection.log).

The intentionally invalid flag combination is expected to be rejected. Its recorded nonzero exit remains nonzero in this package.

### navigation-fallback-production

Execution: **nonzero-exit**; exit code: `1`. Recorded HEAD: `7977e2cbf4bd238769952094c3c24d992bd778bf`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 150s bun run verify:worlds -- --discovery-only --no-webgl
```

Log SHA-256: `264d3095ee875eae6901dd43c9fd61636c489e9df2e282faa2404d9f118bddc3`. [Exact output](logs/navigation-fallback-production.log).

Structured browser scope: `discovery-only`; mode: `preview`; WebGL: `disabled`; completed: `False`; recorded assertions: 4.

Recorded failure: Error: Waiting for selector `[data-bethesda="active"]` failed

- Supplemental semantic fallback only; this does not establish a pass of the normal WebGL gate.
- The twin intentionally omits Site Index when WebGL is unavailable; coordinates are checked through the telemetry resolver instead.

Supplemental no-WebGL discovery probe. Its scope excludes the normal renderer gate and the twin Site Index; preserve the recorded limitations and completion state.

### navigation-fallback-static

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `bd702eb0e177bd13dd15c9913082e41d400cc804`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/eslint/bin/eslint.js tools/world-navigation.mjs
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/navigation-fallback-static.log).

### navigation-format

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/prettier/bin/prettier.cjs --check AGENTS.md docs/BETHESDA_ANOMALY.md docs/CONTROLS.md docs/RAIN_LAB_BETHESDA.md docs/README.md docs/VALIDATION.md src/bethesda/App.tsx src/components/AnomalyGate.tsx src/components/WorldSwitcher.tsx src/components/hud/HelpOverlay.tsx src/components/hud/Hud.tsx src/components/hud/TopBar.tsx src/components/scene/CameraRigs.tsx src/lib/useKeyboardShortcuts.ts src/routes/live.tsx src/styles.css tools/world-navigation.mjs package.json
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/navigation-format.log).

### navigation-format-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/prettier/bin/prettier.cjs --check AGENTS.md README.md docs/BETHESDA_ANOMALY.md docs/CONTROLS.md docs/RAIN_LAB_BETHESDA.md docs/README.md docs/VALIDATION.md src/bethesda/App.tsx src/components/AnomalyGate.tsx src/components/WorldSwitcher.tsx src/components/hud/HelpOverlay.tsx src/components/hud/Hud.tsx src/components/hud/TopBar.tsx src/components/scene/CameraRigs.tsx src/lib/useKeyboardShortcuts.ts src/routes/live.tsx src/styles.css tools/world-navigation.mjs package.json
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/navigation-format-final.log).

### navigation-harness-lint

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/eslint/bin/eslint.js tools/world-navigation.mjs
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/navigation-harness-lint.log).

### navigation-harness-lint-final

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
node node_modules/eslint/bin/eslint.js tools/world-navigation.mjs
```

Log SHA-256: `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. [Exact output](logs/navigation-harness-lint-final.log).

### packaging-tree-provenance

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `8c01aaaf882979ceb2b6e18023d4c224c2f51f0e`.

Recorded source tree: `d7ce7e254a6ccb5773236803898661ab99bb6c7e`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
python -m unittest discover -s /workspace/scratch/960aa8b09a65/lop-nur-verification -p test_package_verification_receipts.py -v
```

Log SHA-256: `297fd6ad38e04f2ed9df802683794736e66569e322336e29c8ee7368fde61ba2`. [Exact output](logs/packaging-tree-provenance.log).

### packaging-unit

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python -m unittest discover -s /workspace/scratch/960aa8b09a65/lop-nur-verification -p test_package_verification_receipts.py -v
```

Log SHA-256: `02a6e7d63cf15cdf75ae7f166297862f4eee2aa69adc72a486588ddef7b15284`. [Exact output](logs/packaging-unit.log).

### source-history-portability

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `23daf0f0bf7161d06e203b6e7736d635998e9350`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-source-history-portability.py
```

Log SHA-256: `97e5cd667742af6cea3163aad53b4afd21ec797da26a23bb7d36503d81aafb61`. [Exact output](logs/source-history-portability.log).

This checks source-history transport and producer-file recovery, not scientific agreement with archived state hashes or experiment usefulness.

### tablet-fix-build

Execution: **nonzero-exit**; exit code: `137`. Recorded HEAD: `af7af0a91bb4af6229924c04620cdc6783725cd8`.

Recorded source tree: `5689a014d1b75388910c31a11d462b437f430778`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 300s bun run build
```

Log SHA-256: `2a349316eee1745fb541504923ebc9a0bd01afe02cd97f8fb6f80c0bd05a0d79`. [Exact output](logs/tablet-fix-build.log).

Tablet toolbar correction verification. Preserve each producing source, completed exit and browser scope. Partial logs or successful build stages do not establish a completed route/navigation gate or whole CI workflow.

### tablet-fix-build-bounded

Execution: **nonzero-exit**; exit code: `137`. Recorded HEAD: `af7af0a91bb4af6229924c04620cdc6783725cd8`.

Recorded source tree: `5689a014d1b75388910c31a11d462b437f430778`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
timeout --kill-after=10s 300s bun run build
```

Log SHA-256: `6c27e5dcad27c636104ecf23c36257876b130d8ea79b107f8cc661e6c0626dd5`. [Exact output](logs/tablet-fix-build-bounded.log).

Tablet toolbar correction verification. Preserve each producing source, completed exit and browser scope. Partial logs or successful build stages do not establish a completed route/navigation gate or whole CI workflow.

### tablet-fix-format

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `af7af0a91bb4af6229924c04620cdc6783725cd8`.

Recorded source tree: `5689a014d1b75388910c31a11d462b437f430778`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
node node_modules/prettier/bin/prettier.cjs --check src/styles.css
```

Log SHA-256: `17aa973d3f004560237d9a95171210b0671deff23d61628eecf7322ff5938f20`. [Exact output](logs/tablet-fix-format.log).

Tablet toolbar correction verification. Preserve each producing source, completed exit and browser scope. Partial logs or successful build stages do not establish a completed route/navigation gate or whole CI workflow.

### tablet-fix-worlds

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `unknown`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Log SHA-256: `f59a85eb3dfa1aed6b087b7035c84a8c53e6a78d917db82138b178174f456899`. [Exact output](logs/tablet-fix-worlds.log).

Tablet toolbar correction verification. Preserve each producing source, completed exit and browser scope. Partial logs or successful build stages do not establish a completed route/navigation gate or whole CI workflow.

Superseded local af7 navigation run was interrupted after 12 observed passing checks, outer exit130. The separate interruption attachment records this scope. It is not a full48-check pass and is not current-c737 verification.

Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.

### toolchain-check

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run toolchain:check
```

Log SHA-256: `b36bb951265d45862b65e1941db4eed52b0f25119a49c71d70d585c6b1f7338c`. [Exact output](logs/toolchain-check.log).

### toolchain-claims

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:check
```

Log SHA-256: `4af872055944f71d3882e0360f25c4967a4b568bf5e9263f10a46f656c53c2ba`. [Exact output](logs/toolchain-claims.log).

### toolchain-claims-write

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run claims:write
```

Log SHA-256: `d0f0805b6c096bd1e47420d01ddc7c8ad470917c55d0690adf4f309dc5f0b429`. [Exact output](logs/toolchain-claims-write.log).

### toolchain-container-first-ci

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `79886b415e1f1d4c8ce453532d5b6224ef22beac`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **failure**; repository: `topherchris420/lop-nur-twin`; run: `49151848953`; job: `151200338527`. The exact remote receipt is linked in the execution index.

Log SHA-256: `401030d2617513b09194e9cdadb469f704e22008c6d0028ab714847708a11c7e`. [Exact output](logs/toolchain-container-first-ci.log).

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### toolchain-container-integrated-ci

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `197b033f185aab5b3129865abdcb0f23f372fd6a`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **success**; repository: `topherchris420/lop-nur-twin`; run: `49152302520`; job: `151201862250`. The exact remote receipt is linked in the execution index.

Log SHA-256: `c72354f1b684131381687e759aa438856439a73a22469b6da8f35599400e5e5a`. [Exact output](logs/toolchain-container-integrated-ci.log).

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### toolchain-container-scalar-ci

Execution: **not-recorded**; exit code: `unknown`. Recorded HEAD: `b361f370f69bf0f82c1d6919c3d44843243d3b66`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

Command and execution metadata were not recorded.

Remote CI conclusion: **success**; repository: `topherchris420/lop-nur-twin`; run: `49153739937`; job: `151207194412`. The exact remote receipt is linked in the execution index.

Log SHA-256: `3c1413bd30d28a11144ecfa4fc9aa398020494c69ab01da48b11e26231d7df9e`. [Exact output](logs/toolchain-container-scalar-ci.log).

Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.

### toolchain-integrated-focused

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `55e3e8b450d7279cfa6972f51965b6388b239a4c`.

Recorded source tree: `f16e1d7cf0d019a39045353f83dea2016dc410bc`. Working-tree state at start: `clean`. Before/after status fields: `recorded` / `recorded`; exact values remain in metadata and the manifest.

```sh
bun x vitest run scripts/toolchain.test.ts scripts/lint-batches.test.ts --maxWorkers=1
```

Log SHA-256: `2d713e74202a3747c54ddcd9095d87a0f6bc204f93024a8a9e5686f85966c586`. [Exact output](logs/toolchain-integrated-focused.log).

### toolchain-single-lock-final-metadata

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run toolchain:check
```

Log SHA-256: `6b64dd9e07b940b9af88ad81a5c55059bf6df56325ef45dd7b404e6c9d29fa8e`. [Exact output](logs/toolchain-single-lock-final-metadata.log).

### toolchain-single-lock-final-syntax

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-single-lock-migration.py
```

Log SHA-256: `a1bc11354ea72e97a8d20712e348e161eb77943d3aa009e69e5ea823aaf7a8c3`. [Exact output](logs/toolchain-single-lock-final-syntax.log).

### toolchain-single-lock-final-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x --no-install vitest run scripts/toolchain.test.ts --maxWorkers=1
```

Log SHA-256: `cab0689e070fe7cb4582857af606c13b2259200511eb124094db64b5deb13d08`. [Exact output](logs/toolchain-single-lock-final-tests.log).

### toolchain-single-lock-metadata

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun run toolchain:check
```

Log SHA-256: `a2a83231c9cbd7492e6f568cc96aa04d5242b80e69221ccd0180e4786933cc78`. [Exact output](logs/toolchain-single-lock-metadata.log).

### toolchain-single-lock-release-selection

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-release-installer-selection.py
```

Log SHA-256: `d0321e63d95ca8caeff43808e6e49433f5aa46b80a7b16c3d8301631a2356c30`. [Exact output](logs/toolchain-single-lock-release-selection.log).

### toolchain-single-lock-syft

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
env SYFT_JAVASCRIPT_INCLUDE_DEV_DEPENDENCIES=true SYFT_CHECK_FOR_APP_UPDATE=false SYFT_JAVASCRIPT_SEARCH_REMOTE_LICENSES=false SYFT_PARALLELISM=2 SYFT_CACHE_DIR=/tmp/lop-nur-syft-1.57.2/cache /tmp/lop-nur-syft-1.57.2/syft scan dir:. -o cyclonedx-json=/workspace/scratch/960aa8b09a65/lop-nur-verification/single-lock-sbom.cyclonedx.json -o spdx-json=/workspace/scratch/960aa8b09a65/lop-nur-verification/single-lock-sbom.spdx.json
```

Log SHA-256: `d099d170723bfedbe19305be6d7c33f292791663a2291826925ae43c74ba9fdc`. [Exact output](logs/toolchain-single-lock-syft.log).

### toolchain-single-lock-syft-coverage

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-single-lock-syft.py
```

Log SHA-256: `59ac393b33b8543605784d187e0910488bc1b6eee1e4e30f6932a85f189e6b36`. [Exact output](logs/toolchain-single-lock-syft-coverage.log).

### toolchain-single-lock-syntax

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
python /workspace/scratch/960aa8b09a65/lop-nur-verification/verify-single-lock-migration.py
```

Log SHA-256: `67b1699be552e86dfc014279decd22976ac7b60faed3acd9c97337c44a36fca3`. [Exact output](logs/toolchain-single-lock-syntax.log).

### toolchain-single-lock-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `6f5b03885dbf58c5808a9346394ee6ccb3430879`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x --no-install vitest run scripts/toolchain.test.ts --maxWorkers=1
```

Log SHA-256: `5c62a7b511b24ba848531ee53baf6550f9406686c466b1de592a40e1117f8c97`. [Exact output](logs/toolchain-single-lock-tests.log).

### toolchain-tests

Execution: **exit-zero**; exit code: `0`. Recorded HEAD: `5a2823bcb1757d35e36271dd99b8c49e5915c224`.

Recorded source tree: `unknown`. Working-tree state at start: `not-recorded`. Before/after status fields: `unknown` / `unknown`; exact values remain in metadata and the manifest.

```sh
bun x vitest run scripts/toolchain.test.ts --maxWorkers=2
```

Log SHA-256: `6550721d586c135f22a60ea80002464bc4dcfd987bed21bd7701eb5d9fe06bc1`. [Exact output](logs/toolchain-tests.log).

## Supplemental evidence

| Evidence | Role | SHA-256 |
| --- | --- | --- |
| [ablation-ci-full-success.json](evidence/ablation-ci-full-success.json) | remote-ci-job-snapshot | `d862fd26cf09e0a6506083902cd52b6281150f98e5996298bf9c0be6496ac7c3` |
| [baseline-archive-sha256.json](evidence/baseline-archive-sha256.json) | protected-file-inventory | `61023445f89fc48133ac7c241d26484d24ca0539db6256d4adfdb650fe3462ea` |
| [claims-schema-v2-preservation-results.json](evidence/claims-schema-v2-preservation-results.json) | claims-scalar-schema-preservation | `a96bf6b5dadd6242c0e3b13c3af61cf467e4a247925c0226491a73edf2fce801` |
| [claims-schema-v2-tamper-results.json](evidence/claims-schema-v2-tamper-results.json) | claims-scalar-schema-negative-cases | `6d5b0d963ac31ed7c7540ecc731e46047f85d3d9eb12d26502d739095527288b` |
| [final-concurrent-publication-state.json](evidence/final-concurrent-publication-state.json) | current-concurrent-publication-state | `aaf98345dbc5cd5cc74e6345aa3b043adebf7a5103df1fe19cb1d1db670b36ea` |
| [final-concurrent-source-delta.json](evidence/final-concurrent-source-delta.json) | current-concurrent-source-delta | `6b72fe0476d45f2fcd13f9dfc1309a9bdf67c267fe528b2f6fd22cd6bce17a9a` |
| [final-lower-phase-ci-status.json](evidence/final-lower-phase-ci-status.json) | lower-phase-ci-dated-snapshot | `24bcb1793801a07ca92a2a55591e9a0670428361d76b601a24194de5ea1fe7d3` |
| [final-phase-ci-handoff.json](evidence/final-phase-ci-handoff.json) | completed-lower-phase-ci-handoff | `6fbda83d27241e8e7487f01062c5254bf805683950f6ce2b6b9766bacfd4ff23` |
| [final-protected-archives-published.json](evidence/final-protected-archives-published.json) | protected-file-comparison | `371e5775d1b93529abee51821a82594ebed1368ac6e379254da506a088fada65` |
| [final-protected-archives-scalar.json](evidence/final-protected-archives-scalar.json) | protected-file-comparison | `d0f7b8103033917b1c73992d4747589caebe8e664e112f311887bdfb7d1124fb` |
| [final-protected-archives-tablet.json](evidence/final-protected-archives-tablet.json) | protected-file-comparison | `cb5011914e30d4f4c82377ab6abebd7cafba4328e051fb9321fc650d859ff0e9` |
| [final-protected-archives.json](evidence/final-protected-archives.json) | protected-file-comparison | `f640b8c243292faa09cbdfd2ada49210e4f5ef50d51c371b6d3331912a042f4e` |
| [final-published-ci-snapshot.json](evidence/final-published-ci-snapshot.json) | current-source-partial-ci-snapshot | `853024a38fa5c8534c2c6f503760bef93d5bede64df0511b92d3e4d922f90382` |
| [final-published-tablet-probe-source.json](evidence/final-published-tablet-probe-source.json) | exact-browser-probe-source-archive | `51126bb938fafe20997c139125af1fd30878abd2e497ec47ad6552f8423d1905` |
| [final-published-tablet.results.json](evidence/final-published-tablet.results.json) | structured-command-result | `4375410e2727a19b0647a9d1af36036127682ae6e510eeef3284e63dac10c959` |
| [final-review-checks.json](evidence/final-review-checks.json) | authored-review-check-inventory | `e32d52d7d47e9f9d0d6955eaa892a4dd5e55daf56bd2ebb3b27170e121a10d9e` |
| [final-source-ci-completed.json](evidence/final-source-ci-completed.json) | completed-pre-correction-ci-workflow-snapshot | `b5bf30c8bcf4350990e6e250772a122fd8d4141dbf2b02cfdc425f24e4d71462` |
| [final-source-ci-routes.json](evidence/final-source-ci-routes.json) | remote-ci-route-failure-evidence | `286ad67784ce974f5c7f163ab43ebae99bb08aa581b6d339a76a3fb4e8b36355` |
| [final-source-ci-snapshot.json](evidence/final-source-ci-snapshot.json) | remote-ci-job-snapshot | `842c47d0aa690b080e5496a3c1f824a0a97aad20b34ee27aac18e42fae456043` |
| [final-source-publication-state.json](evidence/final-source-publication-state.json) | final-publication-state-snapshot | `18c40573f131ade5f391d3fbda103af64a02d1bd527fd4eb043d272009236d22` |
| [lint-child-selected-files.json](evidence/lint-child-selected-files.json) | lint-file-scope | `6bbe7ff316377d342f673626d26304bdab34d7300bb8523a439b07fc265640c4` |
| [lint-selected-files.json](evidence/lint-selected-files.json) | lint-file-scope | `6bbe7ff316377d342f673626d26304bdab34d7300bb8523a439b07fc265640c4` |
| [protected-archives.json](evidence/protected-archives.json) | protected-file-comparison | `cffafc2953afff939ba5ecba43ccc022fc0b8dd40515fc8955aae805df8bab23` |
| [ablation-ci-fix-remote.json](evidence/ablation-ci-fix-remote.json) | remote-publication-provenance | `23725ab2b3d737a81185589caa6b4360275e47f8d3de712d527fb585243677ef` |
| [ablation-entry-scalar-remote.json](evidence/ablation-entry-scalar-remote.json) | remote-publication-provenance | `5287e39c65e79d1628dca0ee3a28d70a665ca1670474cc147d50b604428d3b27` |
| [ablation-remote.json](evidence/ablation-remote.json) | remote-publication-provenance | `108e248a4380d22c854a2f8b137d222af205469b464caac48d0539fa04634a30` |
| [calibration-entry-scalar-remote.json](evidence/calibration-entry-scalar-remote.json) | remote-publication-provenance | `9aa4d8a122009c23b0d5665c27ce4cd87fd5ac0029c572294e2e8c476aa877d8` |
| [calibration-remote.json](evidence/calibration-remote.json) | remote-publication-provenance | `4480914120e5a3b97dddc49c8ac41951239fdb2b8ba78b57607588329bc8c2d7` |
| [claims-entry-scalar-remote.json](evidence/claims-entry-scalar-remote.json) | remote-publication-provenance | `671b38a1d1b4121ef7a7c44801203b2d45095ec3d77ff918f518b5aaa1bae95c` |
| [claims-remote.json](evidence/claims-remote.json) | remote-publication-provenance | `d7cffe5172744ce66401ae41cca67687971cb982a8dfb618f84f4f51cd24d3f6` |
| [toolchain-container-fix-remote.json](evidence/toolchain-container-fix-remote.json) | remote-publication-provenance | `00d4b5cdd22a8e31e47620b2b91e53694b4ebf87b40cbb1de191c73611dc0f6d` |
| [toolchain-entry-scalar-remote.json](evidence/toolchain-entry-scalar-remote.json) | remote-publication-provenance | `01f511ad16b01208d98feacf61efeab1c0d6225e2ec77899a8eab675e115ed2a` |
| [toolchain-remote.json](evidence/toolchain-remote.json) | remote-publication-provenance | `91561a7f291dcdee9e51d51fc7486f09bbf246330430e926c2a7adc1c2b68cfd` |
| [worlds-container-fix-remote.json](evidence/worlds-container-fix-remote.json) | remote-publication-provenance | `bf1710d1480ac258a9462b3eb595d5418c5f25d67e559390f6984020d2e2cf4b` |
| [worlds-entry-scalar-remote.json](evidence/worlds-entry-scalar-remote.json) | remote-publication-provenance | `49c9eab2ae440fe0cd00cda835214fbfea2c764583b543fc53b8f9b8ae45aefd` |
| [worlds-remote.json](evidence/worlds-remote.json) | remote-publication-provenance | `a809015ece62579389931e39462a9a7b18c254cbb1b1f0e0a4e59372b4f8c2f5` |
| [single-lock-sbom.cyclonedx.json](evidence/single-lock-sbom.cyclonedx.json) | measured-sbom-cyclonedx | `a5ad22b1509574195b774c27be17bb691cbda112d8925664b613b1128d30e31a` |
| [single-lock-sbom.spdx.json](evidence/single-lock-sbom.spdx.json) | measured-sbom-spdx | `45b232a54b56e2cb795e7d78589a453c96e48c01f260e62c21eb80a20bee0e51` |
| [source-history-portability-results.json](evidence/source-history-portability-results.json) | source-history-recovery | `213b93b1db579b900a5ef39142d871612bef15e8b24cd5a98bc2a7d52b653bf9` |
| [tablet-fix-worlds.interrupted.json](evidence/tablet-fix-worlds.interrupted.json) | superseded-browser-interruption-receipt | `887bb63a62674fd7c2c0b04696d05c474e93493fbf0d850f7b1934a4f53ba4fa` |
| [toolchain-ci-container-success.json](evidence/toolchain-ci-container-success.json) | remote-ci-job-snapshot | `8c78fb81ee27d0ab5e4479cd3c020aca51b1f0d59f730cc3e1655faf9d676fe5` |
| [worlds-ci-container-success.json](evidence/worlds-ci-container-success.json) | remote-ci-job-snapshot | `88c18772210f6a3aa574c242a622442ef58a6c290e4998f38998a448ab0894df` |

## Changed committed files

128 paths differ from baseline. Git blob/object IDs and modes are recorded in [changed-files.json](changed-files.json).

| Status | Path |
| --- | --- |
| M | .dockerignore |
| M | .github/dependabot.yml |
| M | .github/workflows/ci.yml |
| D | .github/workflows/dependabot-lockfile.yml |
| M | .github/workflows/deploy-production.yml |
| M | .github/workflows/echo-collision-flies.yml |
| M | .github/workflows/echo-collision-procedure.yml |
| M | .github/workflows/echo-collision-rehearsal.yml |
| M | .github/workflows/echo-habit-candidate.yml |
| M | .github/workflows/echo-plasticity-rehearsal.yml |
| M | .github/workflows/originals-neural-observe.yml |
| M | .github/workflows/rain-crosslab.yml |
| M | .prettierignore |
| M | AGENTS.md |
| M | CONTRIBUTING.md |
| M | Dockerfile |
| M | README.md |
| M | SECURITY.md |
| M | deploy/bethesda-life/install.sh |
| M | deploy/bethesda-life/replay-release.sh |
| M | docs/BETHESDA_ANOMALY.md |
| M | docs/CONTROLS.md |
| A | docs/DECISION_HIGHLIGHTS.md |
| M | docs/DEPLOYMENT.md |
| A | docs/ECHO_CALIBRATION_AUDIT.md |
| M | docs/GETTING_STARTED.md |
| M | docs/JEV_BLACKSITE.md |
| M | docs/RAIN_LAB_BETHESDA.md |
| M | docs/README.md |
| M | docs/RESEARCH_CLAIMS.md |
| A | docs/TOOLCHAIN.md |
| M | docs/VALIDATION.md |
| A | docs/architecture-workspaces.md |
| A | docs/benchmarks/fly-echo-calibration-node22-subset/README.md |
| A | docs/benchmarks/fly-echo-calibration-node22-subset/events.json |
| A | docs/benchmarks/fly-echo-calibration-node22-subset/manifest.json |
| A | docs/benchmarks/fly-echo-calibration-node22-subset/report.json |
| A | docs/benchmarks/fly-echo-calibration-v1/README.md |
| A | docs/benchmarks/fly-echo-calibration-v1/events.json |
| A | docs/benchmarks/fly-echo-calibration-v1/manifest.json |
| A | docs/benchmarks/fly-echo-calibration-v1/report.json |
| A | docs/benchmarks/fly-echo-calibration-v2/README.md |
| A | docs/benchmarks/fly-echo-calibration-v2/events.json |
| A | docs/benchmarks/fly-echo-calibration-v2/manifest.json |
| A | docs/benchmarks/fly-echo-calibration-v2/report.json |
| M | docs/claims/README.md |
| M | docs/claims/bindings.json |
| A | docs/claims/coverage-baseline.json |
| A | docs/claims/verification.json |
| A | docs/claims/verification.md |
| A | docs/research/echo-calibration-replay/README.md |
| A | docs/research/echo-calibration-replay/diagnostic.mjs |
| A | docs/research/echo-calibration-replay/node24-repeat.jsonl |
| A | docs/research/echo-calibration-replay/source-history.bundle |
| A | docs/research/echo-calibration-replay/source-history.json |
| A | experiments/crosslab/component-ablation/README.md |
| A | experiments/crosslab/component-ablation/acquire.py |
| A | experiments/crosslab/component-ablation/analysis.py |
| A | experiments/crosslab/component-ablation/protocol.json |
| A | experiments/crosslab/component-ablation/record/REPORT.md |
| A | experiments/crosslab/component-ablation/record/circle-motion_masked-input.json |
| A | experiments/crosslab/component-ablation/record/circle-motion_masked-triad.json |
| A | experiments/crosslab/component-ablation/record/circle-motion_masked-triad.md |
| A | experiments/crosslab/component-ablation/record/circle-unmasked-input.json |
| A | experiments/crosslab/component-ablation/record/circle-unmasked-triad.json |
| A | experiments/crosslab/component-ablation/record/circle-unmasked-triad.md |
| A | experiments/crosslab/component-ablation/record/independent_pulse-motion_masked-input.json |
| A | experiments/crosslab/component-ablation/record/independent_pulse-motion_masked-triad.json |
| A | experiments/crosslab/component-ablation/record/independent_pulse-motion_masked-triad.md |
| A | experiments/crosslab/component-ablation/record/independent_pulse-unmasked-input.json |
| A | experiments/crosslab/component-ablation/record/independent_pulse-unmasked-triad.json |
| A | experiments/crosslab/component-ablation/record/independent_pulse-unmasked-triad.md |
| A | experiments/crosslab/component-ablation/record/measurements.jsonl |
| A | experiments/crosslab/component-ablation/record/registration.json |
| A | experiments/crosslab/component-ablation/record/result.json |
| A | experiments/crosslab/component-ablation/record/sha256.json |
| A | experiments/crosslab/component-ablation/run.py |
| A | experiments/crosslab/component-ablation/source-history.bundle |
| A | experiments/crosslab/component-ablation/source-history.json |
| A | experiments/crosslab/component-ablation/test_components.py |
| D | package-lock.json |
| M | package.json |
| A | scripts/check-toolchain.ts |
| M | scripts/claim-bindings.ts |
| A | scripts/claims/annotations.json |
| M | scripts/claims/bindings.ts |
| M | scripts/claims/bound/collision.ts |
| A | scripts/claims/bound/coverage-gaps.ts |
| A | scripts/claims/bound/neural.ts |
| M | scripts/claims/bound/research.ts |
| M | scripts/claims/bound/worlds.ts |
| M | scripts/claims/check.ts |
| M | scripts/claims/records.ts |
| M | scripts/claims/report.ts |
| A | scripts/claims/verification-report.ts |
| A | scripts/claims/verification.test.ts |
| A | scripts/claims/verification.ts |
| A | scripts/echo-calibration.ts |
| A | scripts/echo-calibration/artifact.test.ts |
| A | scripts/echo-calibration/artifact.ts |
| A | scripts/echo-calibration/cli.test.ts |
| A | scripts/lint-batches.test.ts |
| A | scripts/lint-batches.ts |
| A | scripts/lint.ts |
| A | scripts/run-pinned-bun.sh |
| A | scripts/toolchain.test.ts |
| A | scripts/toolchain.ts |
| M | scripts/vercel-build.sh |
| M | src/bethesda/App.tsx |
| M | src/components/AnomalyGate.tsx |
| A | src/components/WorldSwitcher.tsx |
| M | src/components/hud/HelpOverlay.tsx |
| M | src/components/hud/Hud.tsx |
| M | src/components/hud/TopBar.tsx |
| M | src/components/scene/CameraRigs.tsx |
| A | src/game/eval/highlights.test.ts |
| A | src/game/eval/highlights.ts |
| A | src/game/eval/ui/DecisionHighlights.tsx |
| M | src/game/eval/ui/DecisionTrace.tsx |
| M | src/lib/useKeyboardShortcuts.ts |
| A | src/rain/scientific/flyEchoCalibration.test.ts |
| A | src/rain/scientific/flyEchoCalibration.ts |
| M | src/routes/evaluation.tsx |
| M | src/routes/live.tsx |
| M | src/styles.css |
| A | tools/decision-highlights.mjs |
| A | tools/world-navigation.mjs |
| M | vercel.json |
