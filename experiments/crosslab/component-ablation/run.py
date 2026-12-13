"""Run or verify the prospectively fixed, simulation-only component study."""

import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import platform
import subprocess
import tempfile

import numpy as np

from acquire import acquire, SHARED_PATH
from analysis import RECONSTRUCTIONS, calibration_threshold, counts, render, summarize, validate_rows

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parents[2]
SOURCE_FILES = [ROOT / name for name in ("acquire.py", "analysis.py", "run.py", "protocol.json")]
SOURCE_FILES.append(SHARED_PATH)


def load(path):
    return json.loads(path.read_text(encoding="utf-8"))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def write_json(path, value):
    with path.open("x", encoding="utf-8") as stream:
        json.dump(value, stream, indent=2, sort_keys=True, allow_nan=False)
        stream.write("\n")


def git(path, *args):
    return subprocess.check_output(["git", "-C", str(path), *args], text=True, timeout=30).strip()


def check_checkout(path, revision):
    if (Path(git(path, "rev-parse", "--show-toplevel")).resolve() != path.resolve()
            or git(path, "rev-parse", "HEAD") != revision or git(path, "status", "--porcelain")):
        raise ValueError(f"Expected a clean {path.name} checkout at {revision}")


def source_hashes():
    return {str(path.relative_to(REPO)): digest(path) for path in SOURCE_FILES}


def triad_input(rows, generator, reconstruction, protocol):
    return {
        "schema_version": "triad-metrology-1", "model_id": f"{generator}/{reconstruction}",
        "experiment_id": "rain-component-ablation-v1", "loss": "euclidean",
        "tolerance": protocol["error_bpm"], "target_coverage": protocol["calibration_target"],
        "calibration_scenario": "clean", "bootstrap_replicates": protocol["bootstrap_replicates"],
        "bootstrap_seed": protocol["bootstrap_seed"], "reliability_bins": 5,
        "evidence": {"numerical_required": False, "checks": {}, "evidence_resources": [],
                     "evaluated_scenarios": protocol["test_families"],
                     "prospective_power_supported": False, "independent_replication": False},
        "records": [
            {"id": row["id"], "split": row["split"], "scenario": row["scenario"],
             "sequence": row["sequence"], "spatial_cluster": None,
             "prediction": [row["reconstructions"][reconstruction]["estimate_bpm"]],
             "truth": [row["truth_bpm"]] if row["truth_bpm"] is not None else None,
             "uncertainty": round(1 - row["reconstructions"][reconstruction]["beat_coverage"], 6),
             "error_probability": None}
            for row in rows if row["generator"] == generator
            and row["reconstructions"][reconstruction]["estimate_bpm"] is not None],
    }


def native_receipts(workspace, rows, protocol, registration, binary=None):
    """Native TRIAD is required. A Python score is never a substitute receipt."""
    checked = []
    for generator in protocol["generators"]:
        generated = [row for row in rows if row["generator"] == generator]
        thresholds = {r: calibration_threshold(generated, r, protocol["calibration_target"])
                      for r in RECONSTRUCTIONS}
        for reconstruction in RECONSTRUCTIONS:
            name = f"{generator}-{reconstruction}"
            infile, outfile = workspace / f"{name}-input.json", workspace / f"{name}-triad.json"
            source = triad_input(rows, generator, reconstruction, protocol)
            if binary:
                write_json(infile, source)
                subprocess.run([str(binary), "metrology", "evaluate", "--input", str(infile),
                                "--output", str(outfile)], check=True, timeout=120)
                subprocess.run([str(binary), "metrology", "validate", "--input", str(outfile)],
                               check=True, timeout=120)
            envelope = load(outfile)
            native = envelope["report"]
            if (load(infile) != source or native["input"] != source
                    or envelope["execution"]["input_bytes_sha256"] != digest(infile)
                    or native["evaluator_source_sha256"] != registration["triad_source_sha256"]
                    or native["dependency_lock_sha256"] != registration["triad_lock_sha256"]
                    or native["threshold"] != thresholds[reconstruction]):
                raise ValueError("Native TRIAD source, inputs, lock, or threshold disagree")
            arm = "r1g1f0" if reconstruction == "motion_masked" else "r0g1f0"
            for family in protocol["test_families"]:
                cell = [row for row in generated if row["split"] == "test" and row["scenario"] == family]
                ours = counts(cell, arm, thresholds, protocol)
                actual = native["scenarios"].get(family, {}).get("operational")
                if actual is None:
                    if ours["available"] != 0:
                        raise ValueError("Native report omitted available estimates")
                    continue
                expected = (ours["available"], ours["accepted"], ours["accepted_errors"] or 0,
                            ours["accepted_error_risk"])
                measured = tuple(actual[key] for key in
                                 ("count", "accepted", "accepted_errors", "selective_error_risk"))
                if measured != expected:
                    raise ValueError(f"Native TRIAD arithmetic differs for {name}/{family}")
            checked.append({"name": name, "input_sha256": digest(infile), "report_sha256": digest(outfile)})
    return checked


def hashes(workspace):
    return {path.name: digest(path) for path in sorted(workspace.iterdir())
            if path.is_file() and path.name != "sha256.json"}


def read_rows(workspace):
    return [json.loads(line) for line in (workspace / "measurements.jsonl").read_text().splitlines()]


def verify(workspace):
    protocol = load(ROOT / "protocol.json")
    registration = load(workspace / "registration.json")
    if (load(workspace / "sha256.json") != hashes(workspace)
            or registration["protocol"] != protocol
            or registration["protocol_sha256"] != digest(ROOT / "protocol.json")
            or registration["source_files"] != source_hashes()):
        raise ValueError("Protocol, source, or evidence bytes changed")
    rows = read_rows(workspace)
    validate_rows(rows, protocol)
    receipts = native_receipts(workspace, rows, protocol, registration)
    result = summarize(rows, protocol)
    result["native_triad_verified"] = True
    result["native_receipts"] = receipts
    if load(workspace / "result.json") != result:
        raise ValueError("Stored results do not recompute from measurements")
    if (workspace / "REPORT.md").read_text() != render(result, protocol):
        raise ValueError("The report does not follow the measured results")
    print(f"verified {len(rows)} scheduled records, {len(receipts)} native TRIAD receipts, {len(result['strata'])} strata")
    return result


def run(workspace, circle, triad, target, cargo):
    protocol = load(ROOT / "protocol.json")
    for path, name in ((circle, "circle"), (triad, "triad")):
        check_checkout(path, protocol["revisions"][name])
    if git(REPO, "status", "--porcelain", "--", str(ROOT), str(SHARED_PATH)):
        raise ValueError("Commit the protocol and study source before collecting outcomes")
    workspace.mkdir(parents=True, exist_ok=False)
    registration = {
        "schema": "rain-component-ablation-registration/v1",
        "registered_at": datetime.now(timezone.utc).isoformat(),
        "registration_scope": "Local Git protocol commit before execution; not admission to the R.A.I.N. runtime registry",
        "protocol_commit": git(REPO, "log", "-1", "--format=%H", "--", str(ROOT / "protocol.json")),
        "runner_commit": git(REPO, "rev-parse", "HEAD"),
        "protocol": protocol, "protocol_sha256": digest(ROOT / "protocol.json"),
        "source_files": source_hashes(), "python": platform.python_version(), "numpy": np.__version__,
        "platform": platform.platform(),
        "triad_source_sha256": digest(triad / "src/metrology.rs"),
        "triad_lock_sha256": digest(triad / "Cargo.lock"),
        "cargo": subprocess.check_output([cargo, "--version"], text=True).strip(),
    }
    write_json(workspace / "registration.json", registration)
    subprocess.run([cargo, "build", "--locked", "--manifest-path", str(triad / "Cargo.toml"),
                    "--target-dir", str(target), "--bin", "triad"], check=True, timeout=1200)
    rows = acquire(circle, protocol)
    validate_rows(rows, protocol)
    with (workspace / "measurements.jsonl").open("x") as stream:
        for row in rows:
            stream.write(json.dumps(row, sort_keys=True, allow_nan=False, separators=(",", ":")) + "\n")
    receipts = native_receipts(workspace, rows, protocol, registration, target / "debug/triad")
    result = summarize(rows, protocol)
    result["native_triad_verified"] = True
    result["native_receipts"] = receipts
    write_json(workspace / "result.json", result)
    with (workspace / "REPORT.md").open("x") as stream:
        stream.write(render(result, protocol))
    write_json(workspace / "sha256.json", hashes(workspace))
    verify(workspace)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workspace", type=Path)
    parser.add_argument("--circle", type=Path)
    parser.add_argument("--triad", type=Path)
    parser.add_argument("--target", type=Path)
    parser.add_argument("--cargo", default="cargo")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true")
    mode.add_argument("--replay", action="store_true")
    args = parser.parse_args()
    workspace = args.workspace.resolve()
    if args.verify:
        verify(workspace)
    else:
        if not (args.circle and args.triad and args.target):
            parser.error("Execution requires pinned --circle, --triad and a separate --target build directory")
        circle, triad, target = args.circle.resolve(), args.triad.resolve(), args.target.resolve()
        if args.replay:
            reference = verify(workspace)
            with tempfile.TemporaryDirectory(prefix="rain-components-replay-") as directory:
                destination = Path(directory) / "record"
                run(destination, circle, triad, target, args.cargo)
                # Native metadata records a real execution time; compare scientific values and input bytes.
                repeated = load(destination / "result.json")
                for result in (reference, repeated):
                    result.pop("native_receipts")
                if (read_rows(destination) != read_rows(workspace) or repeated != reference):
                    raise ValueError("Replay differs from the committed measurements or factorial results")
                print("full causal acquisition and factorial replay matches")
        else:
            run(workspace, circle, triad, target, args.cargo)


if __name__ == "__main__":
    main()
