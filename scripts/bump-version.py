#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Bump package versions and regenerate the JSON5 parser."""

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("version", help="X.Y.Z or X.Y.Z-rc.N")
version = parser.parse_args().version

cli = shutil.which("tree-sitter", path=str(Path("node_modules/.bin").resolve()))
package = json.loads(Path("package.json").read_bytes())
pin = package["devDependencies"]["tree-sitter-cli"]
if not cli or subprocess.check_output([cli, "--version"], text=True).split()[1] != pin:
    parser.error(f"run npm ci to install tree-sitter {pin}")

old = json.loads(Path("tree-sitter.json").read_bytes())["metadata"]["version"]
fields = {
    "tree-sitter.json": '"version": "{}"',
    "package.json": '"version": "{}"',
    "Cargo.toml": 'version = "{}"',
    "Cargo.lock": 'name = "json5-tree-sitter"\nversion = "{}"',
    "pyproject.toml": 'version = "{}"',
    "CMakeLists.txt": 'set(JSON5_VERSION "{}")',
    "Makefile": "VERSION := {}\n",
}

# Validate and regenerate before touching the checkout.
with TemporaryDirectory() as directory:
    tmp = Path(directory)
    for filename, field in fields.items():
        text = Path(filename).read_text()
        before, after = old, version
        if filename == "pyproject.toml":
            before, after = old.replace("-rc.", "rc"), version.replace("-rc.", "rc")
        if text.count(field.format(before)) != 1:
            parser.error(f"expected one project version in {filename}")
        (tmp / filename).write_text(
            text.replace(field.format(before), field.format(after))
        )

    lock = json.loads(Path("package-lock.json").read_bytes())
    lock["version"] = lock["packages"][""]["version"] = version
    (tmp / "package-lock.json").write_text(json.dumps(lock, indent=2) + "\n")

    check = Path("scripts/release-version.py").resolve()
    subprocess.run([sys.executable, check], cwd=tmp, check=True)
    shutil.copy("grammar.js", tmp)
    shutil.copytree("grammar", tmp / "grammar")
    subprocess.run([cli, "generate", "--abi=15"], cwd=tmp, check=True)

    for filename in (*fields, "package-lock.json", "src/parser.c"):
        shutil.copyfile(tmp / filename, filename)
