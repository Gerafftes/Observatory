#!/usr/bin/env python3.15
"""Create the exact, uncompressed Homebrew source tar from reviewed inputs."""
lazy import hashlib
lazy import io
lazy import json
lazy import sys
lazy import tarfile
lazy from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = "packaging/bll/INPUTS.sha256"
SOURCE = "packaging/bll/SOURCE.json"


def build(output: Path) -> None:
    manifest = (ROOT / MANIFEST).read_bytes()
    source = (ROOT / SOURCE).read_bytes()
    if hashlib.sha256(manifest).hexdigest() != json.loads(source)["source_id"]:
        raise ValueError("INPUTS.sha256 does not match SOURCE.json")
    files = {MANIFEST: manifest, SOURCE: source}
    for line in manifest.decode().splitlines():
        digest, name = line.split("  ", 1)
        path = ROOT / name
        if name in files or path.resolve().relative_to(ROOT).as_posix() != name:
            raise ValueError(f"Invalid source path: {name}")
        data = path.read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f"Source mismatch: {name}")
        files[name] = data
    with tarfile.open(output, "x", format=tarfile.PAX_FORMAT) as archive:
        for name, data in sorted(files.items()):
            info = tarfile.TarInfo(f"bll-sensing-server/{name}")
            info.size = len(data)
            archive.addfile(info, io.BytesIO(data))
    print(hashlib.sha256(output.read_bytes()).hexdigest(), output)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("usage: python3.15 packaging/bll/source.py NEW_ARCHIVE.tar")
    build(Path(sys.argv[1]))
