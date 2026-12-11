"""Compile the two reviewed Codex archive members into a new, private research data root."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys
import tempfile
import zipfile

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fly_neural import banc, codex, persistent


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("archive", type=Path)
    ap.add_argument("data_root", type=Path, help="new directory under an existing parent")
    args = ap.parse_args()
    root = args.data_root.resolve()
    if root.exists():
        ap.error("choose a new data root")
    with tempfile.TemporaryDirectory(dir=root.parent) as temp:
        stage = Path(temp) / "data"
        tables = stage / "codex" / banc.DATASET
        tables.mkdir(parents=True)
        files = {}
        with zipfile.ZipFile(args.archive) as archive:
            for role, expected in banc.REVIEWED["files"].items():
                name = expected["file"]
                member = archive.getinfo("BANC_v888_Codex/" + name)
                if member.file_size != expected["size"]:
                    raise ValueError(f"{name}: wrong reviewed size")
                dest = tables / name
                with archive.open(member) as src, dest.open("xb") as target:
                    shutil.copyfileobj(src, target)
                with dest.open("rb") as stream:
                    if hashlib.file_digest(stream, "sha256").hexdigest() != expected["sha256"]:
                        raise ValueError(f"{name}: wrong reviewed SHA-256")
                files[role] = dest
        pin = banc.REVIEWED
        codex.pin(banc.DATASET, files, pin["terms"], pin["cite"], pin["retrieved"], stage)
        graph = banc.import_banc(stage / "compiled" / banc.COMPILED_NAME, root=stage)
        model = persistent.Model(stage)
        stage.rename(root)
        print(json.dumps({"model_pin": model.pin, "counts": graph.manifest["counts"], "reviewed": True}))


if __name__ == "__main__":
    main()
