#!/usr/bin/env node

"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const JSON5 = require("json5");

const root = path.resolve(__dirname, "..");

function findTreeSitterCli() {
  const exe = process.platform === "win32" ? "tree-sitter.exe" : "tree-sitter";
  const candidates = process.env.TREE_SITTER
    ? [process.env.TREE_SITTER]
    : [
        path.join(root, "node_modules", "tree-sitter-cli", exe),
        ...process.env.PATH.split(path.delimiter).filter(Boolean).map(dir => path.join(dir, exe)),
      ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const res = spawnSync(file, ["--version"], { encoding: "utf8" });
    if (res.status === 0) return file;
  }
  throw new Error("Could not find a working tree-sitter CLI on PATH or in node_modules (or set TREE_SITTER).");
}

function parseBatch(cli, inputs) {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "ts-json5-"));
  try {
    const files = inputs.map((buf, i) => {
      const name = `${i}.json5`;
      fs.writeFileSync(path.join(cwd, name), buf);
      return name;
    });
    const res = spawnSync(cli, [
      "parse", "--grammar-path", root, "--json-summary", "--timeout", "1000000", ...files,
    ], { cwd, encoding: "utf8" });
    if (res.error) throw res.error;
    assert.ok([0, 1].includes(res.status), res.stderr);
    const start = res.stdout.indexOf("{");
    assert.ok(start >= 0, res.stderr);
    const { parse_summaries: summaries } = JSON.parse(res.stdout.slice(start));
    assert.equal(summaries.length, inputs.length);
    return summaries.map(({ file, bytes, successful }, i) => {
      assert.equal(file, files[i]);
      assert.equal(bytes, Buffer.byteLength(inputs[i]), file);
      return successful;
    });
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true });
  }
}

function collectJson5Tests() {
  const dir = path.join(root, "test", "fixtures", "json5-tests");
  const names = fs.readdirSync(dir, { recursive: true })
    .filter(name => /\.(json5?|js|txt)$/.test(name))
    .map(name => name.split(path.sep).join("/"))
    .sort();
  const digest = createHash("sha256");
  const cases = names.map(name => {
    const bytes = fs.readFileSync(path.join(dir, name));
    digest.update(name).update("\0").update(bytes).update("\0");
    return {
      label: `json5-tests/${name}`,
      input: bytes,
      expect: /\.json5?$/.test(name),
    };
  });
  // Pinned to json5/json5-tests @ ceb24d4080137d70833f86c25659c1331b80a387
  assert.equal(
    digest.digest("hex"),
    "cb3870fb8ae980b4d320e70d160a10f75097c14196bd38f7f1138b10788e5a2f",
    "Upstream json5-tests snapshot bytes changed",
  );
  return cases;
}

function collectCorpusCases() {
  const dir = path.join(root, "test", "corpus");
  const cases = [];
  for (const file of fs.readdirSync(dir).filter(n => n.endsWith(".txt")).sort()) {
    const text = fs.readFileSync(path.join(dir, file), "utf8").replace(/\r\n/g, "\n");
    const [preamble, ...sections] = text.split(/^={3,}[ \t]*\n/m);
    assert.ok(!preamble.trim() && sections.length > 0 && sections.length % 2 === 0, file);
    for (let i = 0; i < sections.length; i += 2) {
      const title = sections[i].trim();
      const parts = sections[i + 1].split(/^-{3,}[ \t]*\n/m);
      assert.equal(parts.length, 2, `${file}#${title}`);
      const input = parts[0].replace(/^\n/, "").replace(/\n$/, "");
      const hasError = /\((?:ERROR|MISSING|UNEXPECTED)\b/.test(parts[1]);
      cases.push({ label: `corpus/${file}#${title}`, input, expect: !hasError });
    }
  }
  return cases;
}

function collectLineEndingCases() {
  const cases = [];
  for (const end of ["\n", "\r", "\r\n"]) {
    for (const input of [`"abc${end}"`, `'abc${end}'`, `"abc\\n${end}"`, `{"key${end}": 1}`, `"abc${end}`]) {
      cases.push({ label: `eol:${JSON.stringify(input)}`, input, expect: false });
    }
    cases.push({ label: `eol-cont-dq:${JSON.stringify(end)}`, input: `"abc\\${end}def"`, expect: true });
    cases.push({ label: `eol-cont-sq:${JSON.stringify(end)}`, input: `'abc\\${end}def'`, expect: true });
  }
  for (const sep of ["\u2028", "\u2029"]) {
    cases.push({ label: `eol-raw:${JSON.stringify(sep)}`, input: `"abc${sep}def"`, expect: true });
    cases.push({ label: `eol-cont:${JSON.stringify(sep)}`, input: `"abc\\${sep}def"`, expect: true });
  }
  return cases;
}

const cli = findTreeSitterCli();
const upstream = collectJson5Tests();
const corpus = collectCorpusCases();
const lineEndings = collectLineEndingCases();
const all = [...upstream, ...corpus, ...lineEndings];

const tsResults = parseBatch(cli, all.map(c => c.input));
const origWarn = console.warn;
try {
  // json5@2.2.3 warns on valid literal U+2028 / U+2029 in strings.
  console.warn = () => {};
  for (let i = 0; i < all.length; i++) {
    const { label, input, expect } = all[i];
    assert.equal(tsResults[i], expect, `Tree-sitter mismatch: ${label}`);
    const text = Buffer.isBuffer(input) ? input.toString("utf8") : input;
    if (expect) {
      assert.doesNotThrow(() => JSON5.parse(text), `json5 oracle rejected: ${label}`);
    } else {
      assert.throws(() => JSON5.parse(text), SyntaxError, `json5 oracle accepted: ${label}`);
    }
  }
} finally {
  console.warn = origWarn;
}

console.log(
  `Verified ${upstream.length} upstream json5-tests, ${corpus.length} corpus cases, ` +
  `and ${lineEndings.length} exact line-ending cases against Tree-sitter and json5@${require("json5/package.json").version}.`,
);
