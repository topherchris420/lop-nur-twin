"""Test the unmodified PR 226 body CLIs in fresh processes and private research files."""
import argparse
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import uuid
from unittest.mock import patch

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
sys.path[:0] = [str(REPO / "scripts"), str(REPO / "fly-neural")]
from eva_persistent_connectome import World, body_marker
from integrator_check import digest_state


def run(cmd, cwd):
    env = dict(os.environ, PYTHONPATH=str(cwd / "fly-neural"), FLY_NEURAL_PYTHON=sys.executable)
    return subprocess.check_output(cmd, cwd=cwd, env=env, text=True).strip()


def city_fixture(mode, path):
    return run(["node", "scripts/run-ts.mjs", HERE / "city_fixture.ts", mode, path], REPO)


def garden_fixture(path):
    ids = [uuid.UUID(int=n) for n in (226, 251)]
    with patch.object(uuid, "uuid4", side_effect=ids):
        world = World(path, now=1784044800)
    world.close()
    return str(ids[0])


def snapshot(host, path):
    if host == "garden":
        with sqlite3.connect(path.as_uri() + "?mode=ro", uri=True) as db:
            body = json.loads(db.execute("SELECT value FROM world WHERE id=1").fetchone()[0])
            moments = db.execute("SELECT id,at,words FROM moments ORDER BY id").fetchall()
            entry = json.loads(db.execute("SELECT payload FROM neural_state WHERE id=1").fetchone()[0])
        marker = body_marker([body, entry["plasticity"], entry["eye"]])
        physical = [body, moments, entry["plasticity"], entry["eye"]]
        package = entry["neural"]
    else:
        pair = json.loads(path.read_text())
        marker = city_fixture("verify", path)
        # An extra save changes lineage metadata and therefore the body's seal.
        # Verify that seal above and compare every physical/clock field below.
        physical = [{k:v for k,v in pair["checkpoint"].items() if k not in ("parent", "sequence", "digest")},
                    pair["schema"], pair["clock"]]
        package = pair["neural"]
    raw = base64.b64decode(package["data"], validate=True)
    if hashlib.sha256(raw).hexdigest() != package["sha256"]:
        raise ValueError(f"corrupt neural archive in {path.name}")
    with np.load(io.BytesIO(raw), allow_pickle=False) as z:
        schema, model, who, binding, history = json.loads(z["binding"].tobytes())
        if binding != marker:
            raise ValueError(f"invalid body binding in {path.name}")
        return {"physical_sha256": body_marker(physical), "readout_history_sha256": body_marker(history),
                "state_sha256": digest_state({k:z[k] for k in z.files if k != "binding"}),
                "schema": schema, "model_pin": model, "individual": who, "neural_steps": int(z["step"])}


def compare(host, start, individual, steps, base, data):
    def advance(repo, src, name, ticks):
        dest = start.with_name(name + start.suffix)
        mode = "attach" if src == start else "resume"
        if host == "garden":
            cmd = [sys.executable, "scripts/eva_persistent_connectome.py", "--db", src, "--out", dest,
                   "--individual", individual, "--model-root", data, "--ticks", str(ticks)]
            if mode == "attach":
                cmd.append("--attach")
        else:
            cmd = ["node", "scripts/run-ts.mjs", "scripts/echo-persistent-connectome.ts",
                   mode, src, dest, individual, data, str(ticks)]
        run(cmd, repo)
        return dest

    full = advance(base, start, "base-full", 2 * steps)
    expected = snapshot(host, full)
    outcomes = {}
    def check(label, file, want):
        actual = snapshot(host, file)
        outcomes[label] = actual == want
        if not outcomes[label]:
            raise ValueError(f"{host} {label} differs: {[k for k in want if actual[k] != want[k]]}")
    check("candidate_uninterrupted", advance(REPO, start, "candidate-full", 2 * steps), expected)
    mid = advance(base, start, "base-half", steps)
    alt = advance(REPO, start, "candidate-half", steps)
    check("midpoints", alt, snapshot(host, mid))
    for name, engine, source in [("candidate_from_baseline", REPO, mid), ("baseline_from_candidate", base, alt),
                                 ("candidate_from_candidate", REPO, alt)]:
        check(name, advance(engine, source, name, steps), expected)
    if expected["individual"] != individual or expected["neural_steps"] <= 0:
        raise ValueError("wrong identity or empty replay")
    return {"ticks": steps * 2, "uninterrupted": expected, "exact": outcomes}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--baseline-tree", type=Path, required=True)
    ap.add_argument("--host", choices=["garden", "city"], required=True)
    ap.add_argument("--out", type=Path, required=True)
    args = ap.parse_args()
    base = args.baseline_tree.resolve()
    if run(["git", "rev-parse", "HEAD"], base) != "9edc52d5f4372270b97a56a6df5104fb60ff6624" or run(
            ["git", "status", "--porcelain", "--untracked-files=no"], base):
        raise ValueError("baseline must be the clean pinned PR 226 worktree")
    data = Path(os.environ["FLY_NEURAL_DATA"]).resolve()
    with tempfile.TemporaryDirectory(prefix="banc-body-") as temp:
        garden = args.host == "garden"
        start = Path(temp) / ("start.sqlite" if garden else "start.json")
        who = garden_fixture(start) if garden else city_fixture("create", start)
        record = compare(args.host, start, who, 1 if garden else 10, base, data)
    args.out.write_text(json.dumps(record, indent=2) + "\n")


if __name__ == "__main__":
    main()
