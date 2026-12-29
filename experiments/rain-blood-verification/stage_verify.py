"""Copy the enumerated, verified Blood sources into an empty scratch output. No network."""
import argparse
import hashlib
import json
from pathlib import Path


MANIFEST = Path(__file__).with_name("verify-sources.json")
LICENSE_SHA256 = "b1fe69afe2f6fe0884efc8936dab69bbdf3a319b3828a965ee1304fbd6a60021"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="local upstream pkg/verify directory")
    parser.add_argument("license", type=Path, help="local upstream MIT LICENSE")
    parser.add_argument("output", type=Path, help="new scratch output, usually verify/")
    args = parser.parse_args()
    if args.output.exists() or args.output.is_symlink():
        parser.error("output already exists; use a fresh scratch directory")
    root = args.source.resolve(strict=True)
    verified = {}
    rows = json.loads(MANIFEST.read_text(encoding="utf-8"))
    for row in rows:
        rel = Path(row["path"]).relative_to("pkg/verify")
        if rel.is_absolute() or ".." in rel.parts or rel in verified:
            parser.error("invalid manifest path")
        src = root / rel
        if src.is_symlink() or not src.is_file() or not src.resolve().is_relative_to(root):
            parser.error(f"unsafe or missing source: {rel}")
        data = src.read_bytes()
        blob = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
        if len(data) != row["size"] or blob != row["sha"]:
            parser.error(f"source digest mismatch: {rel}")
        verified[rel] = data
    license_bytes = args.license.read_bytes()
    if hashlib.sha256(license_bytes).hexdigest() != LICENSE_SHA256:
        parser.error("license digest mismatch")
    verified[Path("LICENSE")] = license_bytes
    args.output.mkdir(mode=0o700)
    for rel, data in verified.items():
        out = args.output / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open("xb") as f:
            f.write(data)
    print(f"verified and staged {len(rows)} source files and the MIT license")


if __name__ == "__main__":
    main()
