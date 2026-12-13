#!/usr/bin/env python3
"""Package exact local receipts without turning execution success into scientific success.

Standard library only. Reads Git and receipt files; never runs checks, fetches, or
changes source. Refuses an existing destination and, by default, a dirty worktree.
See PACKAGING.md beside this script for examples and the metadata limitations.
"""

from __future__ import annotations

import argparse
from collections import Counter
import datetime as dt
import fnmatch
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shlex
import shutil
import stat
import subprocess
import sys


DEFAULT_BASELINE = "5a2823bcb1757d35e36271dd99b8c49e5915c224"
DEFAULT_DESTINATION = "docs/research/verification-navigation-2026-12-13"
MAX_FILE_BYTES = 8 * 1024 * 1024
MAX_PACKAGE_BYTES = 32 * 1024 * 1024
METADATA_KEYS = {"command", "cwd", "commit", "exit_code"}
SHA256 = re.compile(r"^[0-9a-f]{64}$")
COMMIT = re.compile(r"^[0-9a-f]{40}(?:[0-9a-f]{24})?$")
SAFE_NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]*$")
ARCHIVE_MARKERS = (
    "archive agreement: false",
    "A replayed state or legacy metric differs from the archived evaluation",
)
SECRET_PATTERNS = (
    ("private key", rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----"),
    ("GitHub token", rb"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b"),
    ("bearer token", rb"(?i)authorization\s*[:=]\s*[\"']?bearer\s+[A-Za-z0-9_./+-]{16,}"),
    (
        "credential assignment",
        rb"(?i)\b(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[\"']?\s*[:=]\s*[\"']?[A-Za-z0-9_./+-]{20,}",
    ),
    ("URL credential", rb"https?://[^/\s:@]+:[^/\s@]{6,}@"),
    ("signed download URL", rb"(?i)[?&](?:x-amz-signature|sig)=[A-Za-z0-9%+/]{24,}"),
)


class PackagingError(Exception):
    """An input cannot be copied or described faithfully."""


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def json_bytes(value: object) -> bytes:
    return (json.dumps(value, indent=2, ensure_ascii=True, allow_nan=False) + "\n").encode()


def load_json(data: bytes, name: str) -> object:
    def reject_constant(value: str) -> None:
        raise ValueError(f"non-finite number: {value}")

    def unique_keys(pairs: list[tuple[str, object]]) -> dict:
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError(f"duplicate object key: {key}")
            result[key] = value
        return result

    try:
        return json.loads(data, parse_constant=reject_constant, object_pairs_hook=unique_keys)
    except (ValueError, UnicodeDecodeError) as error:
        raise PackagingError(f"Invalid JSON in {name}: {error}") from error


def check_name(name: str) -> None:
    if not isinstance(name, str) or not SAFE_NAME.fullmatch(name):
        raise PackagingError(f"Expected a flat, portable receipt filename: {name!r}")


def check_relative(path: str) -> None:
    parts = PurePosixPath(path).parts
    if not parts or PurePosixPath(path).is_absolute() or any(p in {".", ".."} for p in parts) or str(PurePosixPath(path)) != path:
        raise PackagingError(f"Unsafe package path: {path!r}")
    if "\\" in path or "\n" in path or "\r" in path:
        raise PackagingError(f"Unsafe package path: {path!r}")


def screen_secrets(data: bytes, name: str) -> None:
    for description, pattern in SECRET_PATTERNS:
        if re.search(pattern, data):
            # Never echo the matched bytes, or silently redact the original output.
            raise PackagingError(f"Refusing {name}: possible {description}; inspect the source privately")


class Inputs:
    def __init__(self, directory: Path):
        self.directory = directory.resolve(strict=True)
        self.cache: dict[str, bytes] = {}
        self.fingerprints: dict[str, tuple] = {}

    def read(self, name: str) -> bytes:
        check_relative(name)
        for part in PurePosixPath(name).parts:
            check_name(part)
        if name in self.cache:
            return self.cache[name]
        path = self.directory / name
        if any(parent.is_symlink() for parent in path.parents if parent != self.directory and self.directory in parent.parents):
            raise PackagingError(f"Refusing a symlink in the receipt path: {name}")
        try:
            fd = os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
            with os.fdopen(fd, "rb") as stream:
                before = os.fstat(stream.fileno())
                if not stat.S_ISREG(before.st_mode) or before.st_size > MAX_FILE_BYTES:
                    raise PackagingError(f"Not an eligible small regular file: {name}")
                data = stream.read(MAX_FILE_BYTES + 1)
                after = os.fstat(stream.fileno())
            current = path.stat(follow_symlinks=False)
        except OSError as error:
            raise PackagingError(f"Cannot read {name}: {error.strerror}") from error
        identity = lambda info: (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)
        if len(data) > MAX_FILE_BYTES or identity(before) != identity(after) or identity(after) != identity(current):
            raise PackagingError(f"Receipt changed during packaging: {name}; wait for its writer to finish")
        screen_secrets(data, name)
        self.cache[name] = data
        self.fingerprints[name] = identity(current)
        return data

    def check_unchanged(self) -> None:
        for name, previous in self.fingerprints.items():
            info = (self.directory / name).stat(follow_symlinks=False)
            current = (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)
            if current != previous:
                raise PackagingError(f"Receipt changed during packaging: {name}")


def git(repo: Path, *arguments: str) -> bytes:
    result = subprocess.run(["git", "-C", str(repo), *arguments], capture_output=True, check=False)
    if result.returncode:
        raise PackagingError(f"Read-only Git command failed: git {shlex.join(arguments)}")
    return result.stdout


def commit_for(repo: Path, ref: str) -> str:
    value = git(repo, "rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}").decode().strip()
    if not COMMIT.fullmatch(value):
        raise PackagingError(f"Git returned an invalid commit for {ref!r}")
    return value


def tree_for(repo: Path, ref: str) -> str:
    value = git(repo, "rev-parse", "--verify", "--end-of-options", f"{ref}^{{tree}}").decode().strip()
    if not COMMIT.fullmatch(value):
        raise PackagingError(f"Git returned an invalid tree for {ref!r}")
    return value


def changed_files(repo: Path, baseline: str, head: str) -> list[dict]:
    # Disable rename inference: additions/deletions remain explicit and reproducible.
    fields = git(repo, "diff", "--raw", "--no-abbrev", "--no-renames", "-z", baseline, head, "--").split(b"\0")
    changes = []
    index = 0
    while index < len(fields) and fields[index]:
        header = fields[index].decode("ascii").split()
        if len(header) != 5 or not header[0].startswith(":") or index + 1 >= len(fields):
            raise PackagingError("Unexpected Git raw-diff record")
        path = fields[index + 1].decode("utf-8", errors="surrogateescape")
        changes.append({
            "path": path,
            "status": header[4],
            "baseline_mode": header[0][1:],
            "head_mode": header[1],
            "baseline_object": header[2],
            "head_object": header[3],
        })
        index += 2
    return changes


def validate_metadata(value: object, name: str) -> dict:
    if not isinstance(value, dict) or not METADATA_KEYS <= value.keys():
        raise PackagingError(f"Incomplete execution metadata: {name}")
    command = value["command"]
    if not isinstance(command, list) or not command or any(not isinstance(item, str) for item in command):
        raise PackagingError(f"Expected a nonempty exact argv array: {name}")
    if not isinstance(value["cwd"], str) or not isinstance(value["commit"], str) or not COMMIT.fullmatch(value["commit"]):
        raise PackagingError(f"Invalid cwd or recorded commit: {name}")
    if type(value["exit_code"]) is not int:
        raise PackagingError(f"Expected an integer exit code: {name}")
    if "source_tree" in value and (not isinstance(value["source_tree"], str) or not COMMIT.fullmatch(value["source_tree"])):
        raise PackagingError(f"Invalid recorded source tree: {name}")
    for key in ("working_tree_at_execution", "working_tree_status_before", "working_tree_status_after"):
        if key in value and not isinstance(value[key], str):
            raise PackagingError(f"Invalid recorded {key}: {name}")
    return value


def validate_remote_ci(value: object, name: str) -> dict:
    required = {"schema", "repository", "commit", "run_id", "job_id", "conclusion", "url", "log"}
    if not isinstance(value, dict) or value.get("schema") != "lop-nur-remote-ci-receipt/v1" or not required <= value.keys():
        raise PackagingError(f"Incomplete remote CI receipt: {name}")
    if not isinstance(value["commit"], str) or not COMMIT.fullmatch(value["commit"]) or value["log"] != f"{Path(name).stem}.log":
        raise PackagingError(f"Invalid remote CI commit/log association: {name}")
    return value


def description(path: str, data: bytes, role: str) -> dict:
    return {"path": path, "sha256": sha256(data), "bytes": len(data), "role": role}


def browser_summary(value: object, command: list[str] | None) -> dict:
    if not isinstance(value, dict) or not isinstance(value.get("checks"), list):
        return {}
    result = {key: value[key] for key in ("scope", "mode", "webgl", "limitations", "completed", "failure") if key in value}
    result["recorded_assertion_count"] = len(value["checks"])
    result["completed_recorded"] = "completed" in value
    if "webgl" not in result and command and "--no-webgl" in command:
        result["webgl"] = "disabled-by-command-flag"
    result["interpretation"] = "Individual assertions and fallback probes are not substitutes for a complete normal-renderer gate."
    return result


def archive_flags(log: bytes) -> list[str]:
    text = log.decode("utf-8", errors="replace")
    return [marker for marker in ARCHIVE_MARKERS if marker in text]


def assemble(source: Path, repo: Path, baseline_ref: str, head_ref: str, config_path: Path, allow_dirty: bool) -> tuple[dict[str, bytes], dict]:
    inputs = Inputs(source)
    config_source = Inputs(config_path.parent)
    config_data = config_source.read(config_path.name)
    config = load_json(config_data, config_path.name)
    if not isinstance(config, dict) or config.get("schema") != "lop-nur-receipt-selection/v1":
        raise PackagingError("Unsupported receipt-selection schema")
    prefixes = config.get("receipt_prefixes")
    if not isinstance(prefixes, list) or not prefixes or any(not isinstance(p, str) or not p for p in prefixes):
        raise PackagingError("receipt_prefixes must be a nonempty string list")
    baseline = commit_for(repo, baseline_ref)
    head = commit_for(repo, head_ref)
    baseline_tree = tree_for(repo, baseline)
    head_tree = tree_for(repo, head)
    worktree_head = commit_for(repo, "HEAD")
    dirty = git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=normal")
    if dirty and not allow_dirty:
        raise PackagingError("Worktree is dirty; commit the final source first, or use --allow-dirty for an explicitly limited preview")
    files: dict[str, bytes] = {}
    receipts = []
    attachments = []

    def add(name: str, directory: str, role: str) -> dict:
        data = inputs.read(name)
        path = f"{directory}/{PurePosixPath(name).name}"
        if path in files and files[path] != data:
            raise PackagingError(f"Two different input files map to {path}")
        files[path] = data
        return {**description(path, data, role), "source_relative_path": name}

    candidates = sorted(path.name for path in inputs.directory.iterdir() if path.name.startswith(tuple(prefixes)))
    logs = {name[:-4] for name in candidates if name.endswith(".log")}
    execution = {}
    remote_ci = {}
    explicit_attachments = {item["name"] for item in config.get("attachments", [])}
    for name in candidates:
        if not name.endswith(".json") or name.endswith(".results.json") or name in explicit_attachments:
            continue
        value = load_json(inputs.read(name), name)
        if isinstance(value, dict) and value.get("schema") == "lop-nur-remote-ci-receipt/v1":
            remote_ci[name[:-5]] = validate_remote_ci(value, name)
        elif isinstance(value, dict) and {"command", "cwd", "exit_code"}.intersection(value):
            execution[name[:-5]] = validate_metadata(value, name)
    missing_logs = sorted((set(execution) | set(remote_ci)) - logs)
    if missing_logs:
        raise PackagingError("Execution metadata without exact logs: " + ", ".join(missing_logs))
    missing_required = sorted(set(config.get("required_receipts", [])) - set(execution))
    if missing_required:
        raise PackagingError("Required historical execution receipts are missing: " + ", ".join(missing_required))
    missing_required_logs = sorted(set(config.get("required_logs", [])) - logs)
    if missing_required_logs:
        raise PackagingError("Required historical logs are missing: " + ", ".join(missing_required_logs))
    for label in sorted(logs):
        metadata = execution.get(label)
        remote = remote_ci.get(label)
        log_entry = add(f"{label}.log", "logs", "combined-process-output")
        metadata_entry = add(f"{label}.json", "metadata", "exact-execution-metadata" if metadata else "exact-remote-ci-metadata") if metadata or remote else None
        exit_code = metadata["exit_code"] if metadata else None
        command = metadata["command"] if metadata else None
        markers = archive_flags(inputs.read(f"{label}.log"))
        recorded_head = metadata["commit"] if metadata else remote["commit"] if remote else None
        recorded_tree = metadata.get("source_tree") if metadata else None
        receipt = {
            "id": label,
            "log": log_entry,
            "metadata": metadata_entry,
            "metadata_kind": "local-execution" if metadata else "remote-ci" if remote else "not-recorded",
            "command_argv": command,
            "command_shell_rendering": shlex.join(command) if command else None,
            "recorded_cwd": metadata["cwd"] if metadata else None,
            "recorded_head": recorded_head,
            "recorded_head_matches_packaged_head": recorded_head == head if recorded_head else None,
            "recorded_source_tree": recorded_tree,
            "recorded_tree_matches_packaged_tree": recorded_tree == head_tree if recorded_tree else None,
            "working_tree_at_execution": metadata.get("working_tree_at_execution", "not-recorded") if metadata else "not-recorded",
            "working_tree_status_before": metadata.get("working_tree_status_before") if metadata else None,
            "working_tree_status_after": metadata.get("working_tree_status_after") if metadata else None,
            "started": metadata.get("started") if metadata else None,
            "exit_code": exit_code,
            "execution_outcome": "not-recorded" if metadata is None else "exit-zero" if exit_code == 0 else "nonzero-exit",
            "scientific_outcome": "archive-mismatch-evidence-present" if markers else "not-adjudicated-by-packager",
            "archive_mismatch_markers": markers,
            "annotations": [item["note"] for item in config.get("annotations", []) if fnmatch.fnmatchcase(label, item["pattern"])],
        }
        if remote:
            receipt["remote_ci"] = remote
            receipt["annotations"].append("Remote CI metadata records its own conclusion and source revision. No local command argv or local process exit code was captured in this receipt.")
        elif metadata is None:
            receipt["annotations"].append("Log has no completed execution metadata. Command, source HEAD, and exit code remain unknown; partial PASS lines are not a completed check.")
        companion = f"{label}.results.json"
        if companion in candidates:
            receipt["result_attachment"] = add(companion, "evidence", "structured-command-result")
            receipt["browser_result"] = browser_summary(load_json(inputs.read(companion), companion), command)
        receipts.append(receipt)

    roles: dict[str, tuple[str, bool]] = {}
    for item in config.get("attachments", []):
        check_relative(item["name"])
        roles[item["name"]] = (item["role"], item.get("required", False))
    for path in inputs.directory.iterdir():
        if any(fnmatch.fnmatchcase(path.name, pattern) for pattern in config.get("comparison_patterns", [])):
            # Execution records can use these prefixes too; do not misclassify them.
            if path.stem in execution or path.stem in remote_ci:
                continue
            value = load_json(inputs.read(path.name), path.name)
            if isinstance(value, dict) and {"baseline", "checked_commit", "protected_files", "baseline_inventory_sha256", "changed_or_missing"} <= value.keys():
                roles[path.name] = ("protected-file-comparison", True)
    inventory = None
    comparisons = []
    for name, (role, required) in sorted(roles.items()):
        if not (inputs.directory / name).exists():
            if required:
                raise PackagingError(f"Required evidence attachment is missing: {name}")
            continue
        item = add(name, "evidence", role)
        value = load_json(inputs.read(name), name)
        if role == "protected-file-inventory":
            if not isinstance(value, dict) or not value or any(not isinstance(p, str) or not isinstance(d, str) or not SHA256.fullmatch(d) for p, d in value.items()):
                raise PackagingError(f"Invalid protected-file inventory: {name}")
            if inventory:
                raise PackagingError("Only one baseline protected-file inventory can be selected")
            item["protected_file_count"] = len(value)
            inventory = item
        elif role == "protected-file-comparison":
            if not isinstance(value, dict) or not {"baseline", "checked_commit", "protected_files", "baseline_inventory_sha256", "changed_or_missing"} <= value.keys():
                raise PackagingError(f"Invalid protected-file comparison: {name}")
            if type(value["protected_files"]) is not int or not isinstance(value["changed_or_missing"], list):
                raise PackagingError(f"Invalid protected-file comparison population: {name}")
            item["comparison"] = value
            item["checked_commit_matches_packaged_head"] = value["checked_commit"] == head
            comparisons.append(item)
        elif role == "remote-publication-provenance":
            if not isinstance(value, dict) or any(not isinstance(value.get(key), str) or not COMMIT.fullmatch(value[key]) for key in ("local_sha", "remote_sha", "tree")):
                raise PackagingError(f"Invalid public source-equivalence receipt: {name}")
            item["publication"] = {key: value[key] for key in ("phase", "local_sha", "remote_sha", "tree") if key in value}
            item["recorded_tree_matches_packaged_tree"] = value["tree"] == head_tree
        attachments.append(item)
    for item in comparisons:
        comparison = item["comparison"]
        item["baseline_matches_requested_baseline"] = comparison["baseline"] == baseline
        item["inventory_hash_matches_copied_inventory"] = bool(inventory and comparison["baseline_inventory_sha256"] == inventory["sha256"])
        item["inventory_count_matches"] = bool(inventory and comparison["protected_files"] == inventory["protected_file_count"])
    matching_comparisons = [item for item in comparisons if item["checked_commit_matches_packaged_head"] and item["baseline_matches_requested_baseline"] and item["inventory_hash_matches_copied_inventory"] and item["inventory_count_matches"]]

    changes = changed_files(repo, baseline, head)
    changed_inventory = {
        "schema": "lop-nur-changed-files/v1",
        "baseline_commit": baseline,
        "baseline_tree": baseline_tree,
        "head_commit": head,
        "head_tree": head_tree,
        "scope": "Committed tree difference only. Rename detection is disabled; moves appear as deletion plus addition. Packaging files written after this snapshot are not included.",
        "changed_file_count": len(changes),
        "files": changes,
    }
    files["changed-files.json"] = json_bytes(changed_inventory)
    files["packaging/receipt-selection.json"] = config_data
    script_inputs = Inputs(Path(__file__).parent)
    script_data = script_inputs.read(Path(__file__).name)
    files["packaging/package_verification_receipts.py"] = script_data
    packager_support = []
    for name in ("test_package_verification_receipts.py", "PACKAGING.md"):
        if (script_inputs.directory / name).exists():
            data = script_inputs.read(name)
            path = f"packaging/{name}"
            files[path] = data
            packager_support.append(description(path, data, "packager-fixtures-or-instructions"))
    counts = dict(sorted(Counter(receipt["execution_outcome"] for receipt in receipts).items()))
    manifest = {
        "schema": "lop-nur-verification-receipts/v1",
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "status_policy": {
            "overall_pass": "not-computed",
            "execution_exit_zero_is_not_scientific_success": True,
            "archive_mismatch_cannot_be_overridden_by_test_or_format_success": True,
            "recorded_head_note": "Recorded HEAD and its committed tree do not identify uncommitted changes used during execution. Original helper receipts generally omitted source-tree and worktree-state fields. Newer fields are preserved when recorded; missing fields remain unknown. Tree equality connects identical committed content across different commit IDs, but does not establish execution-time worktree cleanliness.",
            "log_note": "Original logs and JSON are copied byte-for-byte. Command argv is authoritative; shell rendering is for reading. Runtime versions and omitted environment values are not inferred.",
            "scope_note": "This is an evidence inventory, not a new test run or a release approval. Earlier failures remain present even when later runs succeed.",
        },
        "source_snapshot": {
            "baseline_commit": baseline,
            "baseline_tree": baseline_tree,
            "packaged_head": head,
            "packaged_head_tree": head_tree,
            "worktree_head_at_packaging": worktree_head,
            "packaging_worktree_clean": not bool(dirty),
            "working_tree_status_porcelain_v1_z": dirty.decode("utf-8", errors="surrogateescape"),
            "inventory_scope": "Committed source only; explicit dirty previews do not validate pending changes.",
        },
        "execution_counts": counts,
        "remote_ci_conclusions": dict(sorted(Counter(value["conclusion"] for value in remote_ci.values()).items())),
        "archive_mismatch_receipts": [receipt["id"] for receipt in receipts if receipt["archive_mismatch_markers"]],
        "final_label_receipts": [receipt["id"] for receipt in receipts if receipt["id"].startswith("final-")],
        "protected_archive_evidence": {
            "baseline_inventory": inventory,
            "comparisons": comparisons,
            "comparison_for_packaged_head": "present" if matching_comparisons else "not-recorded",
            "matching_comparison_paths": [item["path"] for item in matching_comparisons],
            "note": "Comparison outcomes are retained verbatim. Presence is not an independent revalidation. An older checked_commit is historical evidence, not a final-tree comparison.",
        },
        "changed_file_inventory": description("changed-files.json", files["changed-files.json"], "committed-source-diff"),
        "receipts": receipts,
        "attachments": attachments,
        "packager": description("packaging/package_verification_receipts.py", script_data, "packaging-program"),
        "packager_supporting_files": packager_support,
        "selection_policy": description("packaging/receipt-selection.json", config_data, "reviewed-selection-policy"),
    }
    if commit_for(repo, "HEAD") != worktree_head or git(repo, "status", "--porcelain=v1", "-z", "--untracked-files=normal") != dirty:
        raise PackagingError("Repository changed during snapshot; run packaging again after source work settles")
    if sorted(path.name for path in inputs.directory.iterdir() if path.name.startswith(tuple(prefixes))) != candidates:
        raise PackagingError("Receipt selection changed during packaging; wait for writers to finish")
    inputs.check_unchanged()
    config_source.check_unchanged()
    script_inputs.check_unchanged()
    files["manifest.json"] = json_bytes(manifest)
    files["INDEX.md"] = render_index(manifest, changes).encode()
    files["SHA256SUMS"] = "".join(f"{sha256(data)}  {path}\n" for path, data in sorted(files.items())).encode()
    if sum(map(len, files.values())) > MAX_PACKAGE_BYTES:
        raise PackagingError("Package exceeds the small-receipt size cap; do not duplicate raw research exports")
    return files, manifest


def markdown_cell(value: object) -> str:
    return str(value).replace("|", "\\|").replace("\n", " ").replace("\r", " ")


def render_index(manifest: dict, changes: list[dict]) -> str:
    snapshot = manifest["source_snapshot"]
    lines = [
        "# Verification execution receipts", "",
        f"Generated at {manifest['generated_at']}.", "",
        f"Committed source snapshot: `{snapshot['packaged_head']}`. Baseline: `{snapshot['baseline_commit']}`.", "",
        f"Snapshot tree: `{snapshot['packaged_head_tree']}`. Baseline tree: `{snapshot['baseline_tree']}`.", "",
        "This package inventories exact recorded executions. It does **not** compute an overall pass, rerun checks, approve a release, or treat successful tooling tests as scientific success. All links are relative; original commands retain their recorded paths.", "",
        "[Machine-readable manifest](manifest.json) · [SHA-256 inventory](SHA256SUMS) · [Changed-file inventory](changed-files.json) · [Packaging script](packaging/package_verification_receipts.py) · [Selection policy](packaging/receipt-selection.json)", "",
        "## Interpretation limits", "",
        "- Recorded HEAD and its tree are not a capture of uncommitted source. Tree equality identifies identical committed content even when local and published commit IDs differ. Newer receipts preserve source-tree and before/after worktree status; older missing fields remain unknown.",
        "- Exit codes, including negative signal return codes, are preserved. Exit zero records process completion; nonzero outcomes and orphan logs are never relabelled as passes.",
        "- Calibration archive mismatch evidence remains a scientific negative even if unit tests, fresh-repeat diagnostics, tamper rejection, source-history recovery, or formatting finish successfully.",
        "- Browser assertions from incomplete runs remain partial evidence. A no-WebGL discovery probe cannot establish the normal renderer or Site Index gate.",
        "- The changed-file inventory compares the two committed trees. It excludes later packaging files and any uncommitted source.", "",
        f"Packaging worktree clean: **{str(snapshot['packaging_worktree_clean']).lower()}**. Execution counts: `{json.dumps(manifest['execution_counts'], sort_keys=True)}`.", "",
        "## Scientific archive mismatch receipts", "",
    ]
    if manifest["archive_mismatch_receipts"]:
        lines.extend(f"- [{label}](logs/{label}.log)" for label in manifest["archive_mismatch_receipts"])
    else:
        lines.append("No configured mismatch marker was found. This is not a finding that the scientific archive agrees.")
    lines += ["", "## Protected archived evidence", ""]
    archive = manifest["protected_archive_evidence"]
    inventory = archive["baseline_inventory"]
    if inventory:
        lines += [f"[Baseline protected-file SHA-256 inventory]({inventory['path']}): {inventory['protected_file_count']} paths; SHA-256 `{inventory['sha256']}`.", ""]
    lines += [f"Comparison receipt tied to the packaged HEAD and this inventory: **{archive['comparison_for_packaged_head']}**. Existing comparisons remain historical when their recorded revision differs.", ""]
    for item in archive["comparisons"]:
        comparison = item["comparison"]
        lines += [f"- [{Path(item['path']).name}]({item['path']}): checked `{comparison['checked_commit']}`; {len(comparison['changed_or_missing'])} recorded changed/missing paths; matches packaged HEAD: `{str(item['checked_commit_matches_packaged_head']).lower()}`."]
    publications = [item for item in manifest["attachments"] if item.get("publication")]
    if publications:
        lines += ["", "## Publication source equivalence", "", "These are preserved publication receipts, not a new remote verification. The table uses each receipt's explicit top-level commit/tree fields. Nested PR objects are dated snapshots: original/container-fix receipts and fields named initial_pr_snapshot preserve initial publication state, while later operation snapshots retain their own observation scope. None is a live assertion of current branch heads, descriptions, mergeability, or CI. Tree equality compares committed file contents; it does not transfer execution-time cleanliness or a successful scientific outcome.", "", "| Receipt | Local commit | Remote commit | Recorded tree | At snapshot tree |", "| --- | --- | --- | --- | --- |"]
        for item in publications:
            publication = item["publication"]
            lines.append(f"| [{Path(item['path']).name}]({item['path']}) | `{publication['local_sha']}` | `{publication['remote_sha']}` | `{publication['tree']}` | {str(item['recorded_tree_matches_packaged_tree']).lower()} |")
    lines += ["", "## Execution index", "", "| Receipt | Exit | Recorded HEAD | Recorded tree | At snapshot tree | Raw evidence |", "| --- | ---: | --- | --- | --- | --- |"]
    for receipt in manifest["receipts"]:
        source_head = receipt["recorded_head"]
        links = f"[log]({receipt['log']['path']})"
        if receipt["metadata"]:
            links += f" · [metadata]({receipt['metadata']['path']})"
        if receipt.get("result_attachment"):
            links += f" · [structured result]({receipt['result_attachment']['path']})"
        source_tree = receipt["recorded_source_tree"]
        lines.append(f"| {receipt['id']} | {receipt['exit_code'] if receipt['exit_code'] is not None else 'unknown'} | `{source_head[:12] if source_head else 'unknown'}` | `{source_tree[:12] if source_tree else 'unknown'}` | {str(receipt['recorded_tree_matches_packaged_tree']).lower() if source_tree else 'unknown'} | {links} |")
    lines += ["", "## Exact commands and result scope", ""]
    for receipt in manifest["receipts"]:
        lines += [f"### {receipt['id']}", "", f"Execution: **{receipt['execution_outcome']}**; exit code: `{receipt['exit_code'] if receipt['exit_code'] is not None else 'unknown'}`. Recorded HEAD: `{receipt['recorded_head'] or 'unknown'}`.", ""]
        lines += [f"Recorded source tree: `{receipt['recorded_source_tree'] or 'unknown'}`. Working-tree state at start: `{receipt['working_tree_at_execution']}`. Before/after status fields: `{'recorded' if receipt['working_tree_status_before'] is not None else 'unknown'}` / `{'recorded' if receipt['working_tree_status_after'] is not None else 'unknown'}`; exact values remain in metadata and the manifest.", ""]
        if receipt["command_shell_rendering"]:
            # A long fence cannot be closed by command text containing shorter fences.
            fence = "`" * max(3, max((len(m.group()) for m in re.finditer(r"`+", receipt["command_shell_rendering"])), default=0) + 1)
            lines += [f"{fence}sh", receipt["command_shell_rendering"], fence, ""]
        else:
            lines += ["Command and execution metadata were not recorded.", ""]
        if receipt.get("remote_ci"):
            remote = receipt["remote_ci"]
            lines += [f"Remote CI conclusion: **{remote['conclusion']}**; repository: `{remote['repository']}`; run: `{remote['run_id']}`; job: `{remote['job_id']}`. The exact remote receipt is linked in the execution index.", ""]
        lines += [f"Log SHA-256: `{receipt['log']['sha256']}`. [Exact output]({receipt['log']['path']}).", ""]
        if receipt["archive_mismatch_markers"]:
            lines += ["**Historical archive mismatch evidence is present in this output.** No successful auxiliary check overrides it.", ""]
        if receipt.get("browser_result"):
            value = receipt["browser_result"]
            lines += [f"Structured browser scope: `{value.get('scope', 'not-recorded')}`; mode: `{value.get('mode', 'not-recorded')}`; WebGL: `{value.get('webgl', 'not-recorded')}`; completed: `{value.get('completed', 'not-recorded')}`; recorded assertions: {value['recorded_assertion_count']}.", ""]
            if value.get("failure"):
                lines += ["Recorded failure: " + markdown_cell(value["failure"]), ""]
            for limitation in value.get("limitations", []):
                lines += ["- " + markdown_cell(limitation)]
            if value.get("limitations"):
                lines.append("")
        for note in receipt["annotations"]:
            lines += [note, ""]
    lines += ["## Supplemental evidence", "", "| Evidence | Role | SHA-256 |", "| --- | --- | --- |"]
    for item in manifest["attachments"]:
        lines += [f"| [{Path(item['path']).name}]({item['path']}) | {item['role']} | `{item['sha256']}` |"]
    lines += ["", "## Changed committed files", "", f"{len(changes)} paths differ from baseline. Git blob/object IDs and modes are recorded in [changed-files.json](changed-files.json).", "", "| Status | Path |", "| --- | --- |"]
    lines += [f"| {item['status']} | {markdown_cell(item['path'])} |" for item in changes]
    return "\n".join(lines) + "\n"


def write_package(output: Path, files: dict[str, bytes]) -> None:
    if output.exists() or output.is_symlink():
        raise PackagingError(f"Destination already exists; refusing to overwrite archived receipts: {output}")
    for path in files:
        check_relative(path)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.mkdir()
    try:
        for path, data in files.items():
            target = output / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
    except BaseException:
        shutil.rmtree(output)
        raise


def verify_package(directory: Path) -> dict:
    if directory.is_symlink():
        raise PackagingError("Package directory must not be a symlink")
    inventory = (directory / "SHA256SUMS").read_text().splitlines()
    expected = {}
    for line in inventory:
        digest, separator, path = line.partition("  ")
        check_relative(path)
        if not separator or not SHA256.fullmatch(digest) or path in expected:
            raise PackagingError("Invalid or duplicate SHA256SUMS entry")
        expected[path] = digest
    actual = set()
    for path in directory.rglob("*"):
        if path.is_symlink():
            raise PackagingError(f"Package contains a symlink: {path.name}")
        relative = path.relative_to(directory).as_posix()
        if path.is_file() and relative != "SHA256SUMS":
            actual.add(relative)
    if actual != set(expected):
        raise PackagingError("Package file set differs from SHA256SUMS")
    for path, digest in expected.items():
        if sha256((directory / path).read_bytes()) != digest:
            raise PackagingError(f"Package checksum mismatch: {path}")
    manifest = load_json((directory / "manifest.json").read_bytes(), "manifest.json")
    if not isinstance(manifest, dict) or manifest.get("schema") != "lop-nur-verification-receipts/v1":
        raise PackagingError("Unsupported receipt package schema")
    if manifest["status_policy"]["overall_pass"] != "not-computed":
        raise PackagingError("Receipt packaging cannot assert an overall scientific pass")

    def validate_reference(reference: dict) -> None:
        path = reference["path"]
        check_relative(path)
        if path not in expected or reference["sha256"] != expected[path] or reference["bytes"] != (directory / path).stat().st_size:
            raise PackagingError(f"Manifest reference differs from copied bytes: {path}")

    for reference in [manifest["changed_file_inventory"], manifest["packager"], manifest["selection_policy"], *manifest.get("packager_supporting_files", []), *manifest["attachments"]]:
        validate_reference(reference)
        if reference.get("role") == "remote-publication-provenance" and reference.get("publication"):
            original = load_json((directory / reference["path"]).read_bytes(), reference["path"])
            expected_publication = {key: original[key] for key in ("phase", "local_sha", "remote_sha", "tree") if key in original}
            if reference["publication"] != expected_publication or reference["recorded_tree_matches_packaged_tree"] != (original["tree"] == manifest["source_snapshot"]["packaged_head_tree"]):
                raise PackagingError(f"Publication tree equivalence differs from exact receipt: {reference['path']}")
    for receipt in manifest["receipts"]:
        validate_reference(receipt["log"])
        if receipt.get("result_attachment"):
            validate_reference(receipt["result_attachment"])
        log = (directory / receipt["log"]["path"]).read_bytes()
        if archive_flags(log) != receipt["archive_mismatch_markers"]:
            raise PackagingError(f"Archive mismatch evidence lost from manifest: {receipt['id']}")
        scientific_outcome = "archive-mismatch-evidence-present" if receipt["archive_mismatch_markers"] else "not-adjudicated-by-packager"
        if receipt["scientific_outcome"] != scientific_outcome:
            raise PackagingError(f"Scientific evidence was misclassified: {receipt['id']}")
        metadata_entry = receipt["metadata"]
        if metadata_entry:
            validate_reference(metadata_entry)
        if metadata_entry and receipt["metadata_kind"] == "local-execution":
            metadata = validate_metadata(load_json((directory / metadata_entry["path"]).read_bytes(), metadata_entry["path"]), metadata_entry["path"])
            for manifest_key, source_key in (("exit_code", "exit_code"), ("recorded_head", "commit"), ("command_argv", "command")):
                if receipt[manifest_key] != metadata[source_key]:
                    raise PackagingError(f"Derived receipt differs from exact metadata: {receipt['id']} ({manifest_key})")
            for manifest_key, source_key in (("recorded_source_tree", "source_tree"), ("working_tree_status_before", "working_tree_status_before"), ("working_tree_status_after", "working_tree_status_after")):
                if receipt.get(manifest_key) != metadata.get(source_key):
                    raise PackagingError(f"Derived source state differs from exact metadata: {receipt['id']} ({manifest_key})")
            if receipt["working_tree_at_execution"] != metadata.get("working_tree_at_execution", "not-recorded"):
                raise PackagingError(f"Execution-time worktree state differs from exact metadata: {receipt['id']}")
            expected_outcome = "exit-zero" if metadata["exit_code"] == 0 else "nonzero-exit"
            if receipt["execution_outcome"] != expected_outcome:
                raise PackagingError(f"Execution outcome differs from exact exit code: {receipt['id']}")
        elif metadata_entry and receipt["metadata_kind"] == "remote-ci":
            remote = validate_remote_ci(load_json((directory / metadata_entry["path"]).read_bytes(), metadata_entry["path"]), metadata_entry["path"])
            if receipt["remote_ci"] != remote or receipt["recorded_head"] != remote["commit"] or receipt["exit_code"] is not None or receipt["command_argv"] is not None:
                raise PackagingError(f"Derived remote receipt differs from exact metadata: {receipt['id']}")
        elif metadata_entry is not None or receipt["recorded_head"] is not None or receipt["exit_code"] is not None or receipt["command_argv"] is not None:
            raise PackagingError(f"Invented metadata for an unrecorded execution: {receipt['id']}")
        if receipt["metadata_kind"] != "local-execution" and receipt["execution_outcome"] != "not-recorded":
            raise PackagingError(f"Invented local process outcome: {receipt['id']}")
        if receipt["metadata_kind"] != "local-execution" and any(receipt.get(key) is not None for key in ("recorded_source_tree", "working_tree_status_before", "working_tree_status_after")):
            raise PackagingError(f"Invented local source state: {receipt['id']}")
        expected_head_match = receipt["recorded_head"] == manifest["source_snapshot"]["packaged_head"] if receipt["recorded_head"] else None
        if receipt["recorded_head_matches_packaged_head"] != expected_head_match:
            raise PackagingError(f"Recorded source-head match was misclassified: {receipt['id']}")
        recorded_tree = receipt.get("recorded_source_tree")
        expected_tree_match = recorded_tree == manifest["source_snapshot"].get("packaged_head_tree") if recorded_tree else None
        if receipt.get("recorded_tree_matches_packaged_tree") != expected_tree_match:
            raise PackagingError(f"Recorded source-tree match was misclassified: {receipt['id']}")
    expected_mismatches = [receipt["id"] for receipt in manifest["receipts"] if receipt["archive_mismatch_markers"]]
    if manifest["archive_mismatch_receipts"] != expected_mismatches:
        raise PackagingError("Scientific archive mismatch inventory differs from individual receipts")
    if manifest["execution_counts"] != dict(Counter(receipt["execution_outcome"] for receipt in manifest["receipts"])):
        raise PackagingError("Execution totals differ from individual receipts")
    return {"integrity": "verified", "file_count": len(expected), "scientific_result": "not-adjudicated", "packaged_head": manifest["source_snapshot"]["packaged_head"], "packaged_head_tree": manifest["source_snapshot"].get("packaged_head_tree")}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=Path(__file__).parent)
    parser.add_argument("--repo", type=Path, help="Existing repository; read-only Git access")
    parser.add_argument("--baseline", default=DEFAULT_BASELINE)
    parser.add_argument("--head", default="HEAD", help="Committed source revision to inventory")
    parser.add_argument("--config", type=Path, default=Path(__file__).with_name("receipt-selection.template.json"))
    parser.add_argument("--output", type=Path, help=f"New destination; default REPO/{DEFAULT_DESTINATION}")
    parser.add_argument("--allow-dirty", action="store_true", help="Explicit preview only; retain a dirty-worktree limitation")
    parser.add_argument("--dry-run", action="store_true", help="Validate and describe the package without writing it")
    parser.add_argument("--verify", type=Path, metavar="PACKAGE", help="Verify package integrity only; does not rerun scientific checks")
    args = parser.parse_args(argv)
    try:
        if args.verify:
            print(json.dumps(verify_package(args.verify), indent=2))
            return 0
        if not args.repo:
            parser.error("--repo is required when assembling a package")
        repo = args.repo.resolve(strict=True)
        output = args.output or repo / DEFAULT_DESTINATION
        if output.exists() or output.is_symlink():
            raise PackagingError(f"Destination already exists: {output}")
        files, manifest = assemble(args.source, repo, args.baseline, args.head, args.config, args.allow_dirty)
        summary = {
            "action": "dry-run" if args.dry_run else "packaged",
            "destination": str(output),
            "packaged_head": manifest["source_snapshot"]["packaged_head"],
            "packaged_head_tree": manifest["source_snapshot"]["packaged_head_tree"],
            "file_count": len(files),
            "bytes": sum(map(len, files.values())),
            "execution_counts": manifest["execution_counts"],
            "remote_ci_conclusions": manifest["remote_ci_conclusions"],
            "archive_mismatch_receipts": manifest["archive_mismatch_receipts"],
            "comparison_for_packaged_head": manifest["protected_archive_evidence"]["comparison_for_packaged_head"],
            "final_label_receipts": manifest["final_label_receipts"],
            "scientific_result": "not-adjudicated",
        }
        if not args.dry_run:
            write_package(output, files)
            verify_package(output)
        print(json.dumps(summary, indent=2))
        return 0
    except (PackagingError, OSError, ValueError, KeyError, TypeError) as error:
        print(f"Receipt packaging failed: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
