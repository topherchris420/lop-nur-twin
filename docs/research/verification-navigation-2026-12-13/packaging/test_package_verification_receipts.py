"""Small fixtures for evidence-preservation and false-green failure modes."""

import json
from pathlib import Path
import subprocess
import tempfile
import unittest

import package_verification_receipts as pack


class ReceiptPackagingTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="lop-nur-receipt-fixture-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.repo = self.root / "repo"
        self.source = self.root / "receipts"
        self.output = self.root / "package"
        self.repo.mkdir()
        self.source.mkdir()
        self.git("init", "--quiet")
        self.git("config", "user.name", "Receipt fixture")
        self.git("config", "user.email", "fixture@example.invalid")
        (self.repo / "source.txt").write_text("baseline\n")
        (self.repo / "LICENSE").write_text("preserved license fixture\n")
        self.git("add", "source.txt", "LICENSE")
        self.git("commit", "--quiet", "-m", "baseline fixture")
        self.baseline = self.git("rev-parse", "HEAD").strip()
        (self.repo / "source.txt").write_text("changed\n")
        self.git("commit", "--quiet", "-am", "changed fixture")
        self.head = self.git("rev-parse", "HEAD").strip()
        self.config = self.root / "selection.json"
        self.policy = {
            "schema": "lop-nur-receipt-selection/v1",
            "receipt_prefixes": ["baseline-", "calibration-", "final-", "navigation-", "ablation-"],
            "required_receipts": ["baseline-check", "calibration-v2-full"],
            "attachments": [
                {"name": "baseline-archive-sha256.json", "role": "protected-file-inventory", "required": True},
                {"name": "protected-archives.json", "role": "protected-file-comparison", "required": True},
            ],
            "comparison_patterns": ["final-protected*.json"],
            "annotations": [],
        }
        self.config.write_bytes(pack.json_bytes(self.policy))
        self.receipt("baseline-check", 137, b"process interrupted\r\n", self.baseline)
        self.receipt("calibration-v2-full", 1, b"144 trials; archive agreement: false\n")
        self.receipt("calibration-tamper", 0, b"PASS: malformed records rejected\n")
        self.receipt("final-check", 0, b"finished\n", command=["node", "path with spaces/test.mjs", "--literal", "a'b"])
        self.receipt("navigation-fallback", 1, b"browser failed\n", command=["node", "browser.mjs", "--discovery-only", "--no-webgl"])
        self.json("navigation-fallback.results.json", {"scope": "discovery-only", "mode": "preview", "webgl": "disabled", "limitations": ["Site Index not covered"], "completed": False, "failure": "browser terminated", "checks": ["one completed assertion"]})
        (self.source / "navigation-orphan.log").write_bytes(b"PASS: one partial assertion\n")
        self.json("ablation-ci-complete.json", {"schema": "lop-nur-remote-ci-receipt/v1", "repository": "owner/repo", "commit": self.baseline, "run_id": 42, "job_id": 7, "conclusion": "success", "url": "https://github.com/owner/repo/actions/runs/42", "log": "ablation-ci-complete.log"})
        (self.source / "ablation-ci-complete.log").write_bytes(b"remote job output\n")
        self.inventory_data = pack.json_bytes({"LICENSE": pack.sha256((self.repo / "LICENSE").read_bytes())})
        (self.source / "baseline-archive-sha256.json").write_bytes(self.inventory_data)
        self.comparison = {"baseline": self.baseline, "checked_commit": self.baseline, "protected_files": 1, "baseline_inventory_sha256": pack.sha256(self.inventory_data), "changed_or_missing": []}
        self.json("protected-archives.json", self.comparison)

    def git(self, *arguments):
        return subprocess.check_output(["git", "-C", str(self.repo), *arguments], text=True, stderr=subprocess.PIPE)

    def json(self, name, value):
        (self.source / name).write_bytes(pack.json_bytes(value))

    def receipt(self, label, code, log, head=None, command=None):
        self.json(f"{label}.json", {"command": command or ["node", "check.mjs"], "cwd": "/original/worktree", "commit": head or self.head, "exit_code": code})
        (self.source / f"{label}.log").write_bytes(log)

    def assemble(self, allow_dirty=False):
        return pack.assemble(self.source, self.repo, self.baseline, "HEAD", self.config, allow_dirty)

    def written(self):
        files, manifest = self.assemble()
        pack.write_package(self.output, files)
        return files, manifest

    def rehash(self):
        content = "".join(f"{pack.sha256(path.read_bytes())}  {path.relative_to(self.output).as_posix()}\n" for path in sorted(self.output.rglob("*")) if path.is_file() and path.name != "SHA256SUMS")
        (self.output / "SHA256SUMS").write_text(content)

    def test_exact_receipts_final_discovery_and_committed_inventory(self):
        files, manifest = self.written()
        receipts = {entry["id"]: entry for entry in manifest["receipts"]}
        self.assertEqual(files["logs/baseline-check.log"], b"process interrupted\r\n")
        self.assertEqual(files["metadata/final-check.json"], (self.source / "final-check.json").read_bytes())
        self.assertEqual(receipts["baseline-check"]["exit_code"], 137)
        self.assertEqual(receipts["calibration-v2-full"]["scientific_outcome"], "archive-mismatch-evidence-present")
        self.assertEqual(receipts["calibration-tamper"]["scientific_outcome"], "not-adjudicated-by-packager")
        self.assertEqual(manifest["final_label_receipts"], ["final-check"])
        self.assertEqual(json.loads(files["changed-files.json"])["files"][0]["path"], "source.txt")
        self.assertEqual(pack.verify_package(self.output)["scientific_result"], "not-adjudicated")
        self.assertNotIn("/workspace/", files["INDEX.md"].decode())

    def test_archive_mismatch_is_not_green_when_wrapper_exits_zero(self):
        self.receipt("calibration-v2-full", 0, b"archive agreement: false\n")
        _, manifest = self.assemble()
        receipt = next(item for item in manifest["receipts"] if item["id"] == "calibration-v2-full")
        self.assertEqual(receipt["execution_outcome"], "exit-zero")
        self.assertEqual(receipt["scientific_outcome"], "archive-mismatch-evidence-present")
        self.assertEqual(manifest["status_policy"]["overall_pass"], "not-computed")

    def test_browser_scope_and_orphan_outcomes_remain_explicit(self):
        _, manifest = self.assemble()
        receipts = {entry["id"]: entry for entry in manifest["receipts"]}
        browser = receipts["navigation-fallback"]["browser_result"]
        self.assertFalse(browser["completed"])
        self.assertEqual(browser["webgl"], "disabled")
        self.assertEqual(browser["limitations"], ["Site Index not covered"])
        orphan = receipts["navigation-orphan"]
        self.assertEqual(orphan["execution_outcome"], "not-recorded")
        for field in ["exit_code", "command_argv", "recorded_head"]:
            self.assertIsNone(orphan[field])

    def test_remote_ci_does_not_invent_local_exit_or_command(self):
        self.written()
        manifest = json.loads((self.output / "manifest.json").read_bytes())
        remote = next(item for item in manifest["receipts"] if item["id"] == "ablation-ci-complete")
        self.assertEqual(remote["recorded_head"], self.baseline)
        self.assertEqual(remote["remote_ci"]["conclusion"], "success")
        self.assertIsNone(remote["exit_code"])
        self.assertIsNone(remote["command_argv"])
        self.assertEqual(pack.verify_package(self.output)["integrity"], "verified")

    def test_intermediate_comparison_not_promoted_to_final(self):
        _, manifest = self.assemble()
        self.assertEqual(manifest["protected_archive_evidence"]["comparison_for_packaged_head"], "not-recorded")
        self.json("final-protected-archives.json", {**self.comparison, "checked_commit": self.head})
        _, manifest = self.assemble()
        self.assertEqual(manifest["protected_archive_evidence"]["comparison_for_packaged_head"], "present")
        self.json("final-protected-archives.json", {**self.comparison, "checked_commit": self.head, "baseline_inventory_sha256": "0" * 64})
        _, manifest = self.assemble()
        self.assertEqual(manifest["protected_archive_evidence"]["comparison_for_packaged_head"], "not-recorded")

    def test_missing_failure_receipt_and_dirty_worktree_refused(self):
        (self.source / "baseline-check.json").unlink()
        with self.assertRaisesRegex(pack.PackagingError, "Required historical"):
            self.assemble()
        self.receipt("baseline-check", 137, b"interrupted\n", self.baseline)
        (self.repo / "source.txt").write_text("uncommitted source\n")
        with self.assertRaisesRegex(pack.PackagingError, "Worktree is dirty"):
            self.assemble()
        _, preview = self.assemble(allow_dirty=True)
        self.assertFalse(preview["source_snapshot"]["packaging_worktree_clean"])

    def test_secret_symlink_and_traversal_refused(self):
        (self.source / "final-secret.log").write_bytes(b"Authorization: Bearer " + b"a" * 30)
        with self.assertRaisesRegex(pack.PackagingError, "possible bearer token"):
            self.assemble()
        (self.source / "final-secret.log").unlink()
        (self.source / "final-link.log").symlink_to(self.source / "baseline-check.log")
        with self.assertRaises(pack.PackagingError):
            self.assemble()
        with self.assertRaises(pack.PackagingError):
            pack.Inputs(self.source).read("../selection.json")

    def test_package_overwrite_and_log_tamper_refused(self):
        files, _ = self.written()
        with self.assertRaisesRegex(pack.PackagingError, "refusing to overwrite"):
            pack.write_package(self.output, files)
        (self.output / "logs/calibration-v2-full.log").write_bytes(b"all good\n")
        with self.assertRaisesRegex(pack.PackagingError, "checksum mismatch"):
            pack.verify_package(self.output)

    def test_false_green_manifest_rejected_even_with_updated_checksum(self):
        _, manifest = self.written()
        mismatch = next(item for item in manifest["receipts"] if item["id"] == "calibration-v2-full")
        mismatch["scientific_outcome"] = "passed"
        (self.output / "manifest.json").write_bytes(pack.json_bytes(manifest))
        self.rehash()
        with self.assertRaisesRegex(pack.PackagingError, "Scientific evidence was misclassified"):
            pack.verify_package(self.output)

    def test_false_green_exit_rejected_even_with_updated_checksum(self):
        _, manifest = self.written()
        mismatch = next(item for item in manifest["receipts"] if item["id"] == "calibration-v2-full")
        mismatch["execution_outcome"] = "exit-zero"
        (self.output / "manifest.json").write_bytes(pack.json_bytes(manifest))
        self.rehash()
        with self.assertRaisesRegex(pack.PackagingError, "Execution outcome differs"):
            pack.verify_package(self.output)

    def test_omitted_negative_summary_rejected_even_with_updated_checksum(self):
        _, manifest = self.written()
        manifest["archive_mismatch_receipts"] = []
        (self.output / "manifest.json").write_bytes(pack.json_bytes(manifest))
        self.rehash()
        with self.assertRaisesRegex(pack.PackagingError, "mismatch inventory differs"):
            pack.verify_package(self.output)

    def test_uncatalogued_nested_checksum_file_rejected(self):
        self.written()
        (self.output / "logs/SHA256SUMS").write_text("unlisted extra file\n")
        with self.assertRaisesRegex(pack.PackagingError, "file set differs"):
            pack.verify_package(self.output)

    def test_tree_equivalence_and_execution_state_are_explicit(self):
        tree = self.git("rev-parse", "HEAD^{tree}").strip()
        baseline_tree = self.git("rev-parse", f"{self.baseline}^{{tree}}").strip()
        remote_head = self.git("commit-tree", tree, "-p", self.baseline, "-m", "connector-created fixture").strip()
        self.assertNotEqual(remote_head, self.head)
        self.receipt("final-tree-aware", 0, b"completed\n", remote_head)
        original = json.loads((self.source / "final-tree-aware.json").read_bytes())
        original.update({"source_tree": tree, "working_tree_at_execution": "clean", "working_tree_status_before": "", "working_tree_status_after": "?? generated-receipt.json\n"})
        self.json("final-tree-aware.json", original)
        (self.source / "publish").mkdir()
        self.json("publish/worlds-remote.json", {"phase": "worlds", "local_sha": self.head, "remote_sha": remote_head, "tree": tree})
        self.policy["attachments"].append({"name": "publish/worlds-remote.json", "role": "remote-publication-provenance", "required": True})
        self.config.write_bytes(pack.json_bytes(self.policy))
        files, manifest = self.written()
        snapshot = manifest["source_snapshot"]
        self.assertEqual(snapshot["packaged_head_tree"], tree)
        self.assertEqual(snapshot["baseline_tree"], baseline_tree)
        receipt = next(item for item in manifest["receipts"] if item["id"] == "final-tree-aware")
        self.assertFalse(receipt["recorded_head_matches_packaged_head"])
        self.assertTrue(receipt["recorded_tree_matches_packaged_tree"])
        self.assertEqual(receipt["working_tree_at_execution"], "clean")
        self.assertEqual(receipt["working_tree_status_before"], "")
        self.assertEqual(receipt["working_tree_status_after"], "?? generated-receipt.json\n")
        old = next(item for item in manifest["receipts"] if item["id"] == "baseline-check")
        self.assertIsNone(old["recorded_source_tree"])
        self.assertEqual(old["working_tree_at_execution"], "not-recorded")
        publication = next(item for item in manifest["attachments"] if item["role"] == "remote-publication-provenance")
        self.assertTrue(publication["recorded_tree_matches_packaged_tree"])
        self.assertIn(tree, files["INDEX.md"].decode())
        self.assertIn(baseline_tree, files["INDEX.md"].decode())
        self.assertEqual(pack.verify_package(self.output)["packaged_head_tree"], tree)
        receipt["working_tree_status_after"] = ""
        (self.output / "manifest.json").write_bytes(pack.json_bytes(manifest))
        self.rehash()
        with self.assertRaisesRegex(pack.PackagingError, "source state differs"):
            pack.verify_package(self.output)

    def test_command_bearing_result_attachment_is_not_execution_metadata(self):
        name = "final-negative-cases-results.json"
        self.json(name, {"schema": "negative-cases/v1", "command": ["node", "check.mjs"], "cases": [{"exit_code": 1, "expected_rejection": True}]})
        self.policy["attachments"].append({"name": name, "role": "negative-case-results", "required": True})
        self.config.write_bytes(pack.json_bytes(self.policy))
        _, manifest = self.written()
        self.assertIn(f"evidence/{name}", [item["path"] for item in manifest["attachments"]])
        self.assertNotIn(name[:-5], [item["id"] for item in manifest["receipts"]])
        self.assertEqual(pack.verify_package(self.output)["scientific_result"], "not-adjudicated")


if __name__ == "__main__":
    unittest.main()
