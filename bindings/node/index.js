const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..", "..");

const binding =
  typeof process.versions.bun === "string" && Bun.isStandaloneExecutable
    // Support `bun build --compile` by keeping the prebuild path statically analyzable.
    ? process.platform === "linux"
      ? require(`../../prebuilds/linux-${process.arch}/json5-tree-sitter.glibc.node`)
      : require(`../../prebuilds/${process.platform}-${process.arch}/json5-tree-sitter.node`)
    : require("node-gyp-build")(root);

try {
  binding.nodeTypeInfo = require("../../src/node-types.json");
} catch (_) {}

Object.defineProperty(binding, "HIGHLIGHTS_QUERY", {
  configurable: true,
  enumerable: true,
  get() {
    delete binding.HIGHLIGHTS_QUERY;
    try {
      binding.HIGHLIGHTS_QUERY = fs.readFileSync(
        path.join(root, "queries", "highlights.scm"),
        "utf8",
      );
    } catch (_) {}
    return binding.HIGHLIGHTS_QUERY;
  },
});

module.exports = binding;
