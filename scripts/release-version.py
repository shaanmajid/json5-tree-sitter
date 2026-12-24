#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""Validate package versions and emit the GitHub Actions release tag."""

import json
import os
import re
import subprocess
import tomllib
from pathlib import Path

version = json.loads(Path("tree-sitter.json").read_bytes())["metadata"]["version"]
if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+(?:-rc\.[1-9][0-9]*)?", version):
    raise SystemExit(f"Expected X.Y.Z or X.Y.Z-rc.N, got {version}")

packages = {
    "package.json": json.loads(Path("package.json").read_bytes()),
    "Cargo.toml": tomllib.loads(Path("Cargo.toml").read_text())["package"],
    "pyproject.toml": tomllib.loads(Path("pyproject.toml").read_text())["project"],
}
for filename, package in packages.items():
    expected = version.replace("-rc.", "rc") if filename == "pyproject.toml" else version
    if package["name"] != "json5-tree-sitter" or package["version"] != expected:
        raise SystemExit(f"{filename} must declare json5-tree-sitter {expected}")

if f'set(JSON5_VERSION "{version}")' not in Path("CMakeLists.txt").read_text():
    raise SystemExit(f"CMakeLists.txt must declare version {version}")
if f"VERSION := {version}" not in Path("Makefile").read_text().splitlines():
    raise SystemExit(f"Makefile must declare version {version}")

tag = f"v{version}"
if os.environ.get("DRY_RUN", "true") == "false":
    if os.environ.get("GITHUB_REF") != "refs/heads/main":
        raise SystemExit("Releases must be dispatched from main")
    if subprocess.check_output(["git", "tag", "--list", tag]):
        raise SystemExit(f"Tag {tag} already exists")

print(f"tag={tag}")
