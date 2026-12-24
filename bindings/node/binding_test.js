const assert = require("node:assert/strict");
const { test } = require("node:test");

const Parser = require("tree-sitter");
const JSON5 = require(".");

test("can load grammar", () => {
  const parser = new Parser();
  assert.doesNotThrow(() => parser.setLanguage(JSON5));
});

test("exposes nodeTypeInfo and HIGHLIGHTS_QUERY", () => {
  assert.ok(Array.isArray(JSON5.nodeTypeInfo));
  assert.ok(JSON5.nodeTypeInfo.some(node => node.type === "document"));
  assert.equal(typeof JSON5.HIGHLIGHTS_QUERY, "string");
  assert.ok(JSON5.HIGHLIGHTS_QUERY.includes("@property"));

  const parser = new Parser();
  parser.setLanguage(JSON5);
  const tree = parser.parse("{name: 'Ada'}");
  const query = new Parser.Query(JSON5, JSON5.HIGHLIGHTS_QUERY);
  const captures = query.captures(tree.rootNode);
  assert.ok(captures.some(c => c.name === "property"));
  assert.ok(captures.some(c => c.name === "string"));
});

test("can parse JSON5 syntax", () => {
  const parser = new Parser();
  parser.setLanguage(JSON5);

  const tree = parser.parse("{name: 'Ada', values: [+1, NaN,], ok: true}");

  assert.equal(tree.rootNode.type, "document");
  assert.equal(tree.rootNode.hasError, false);
});

test("incremental edits recover and match a fresh parse", () => {
  const parser = new Parser();
  parser.setLanguage(JSON5);

  const source = "{name: 'Ada', values: [+1, NaN,], ok: true}";
  const quote = source.indexOf("',");
  const point = column => ({ row: 0, column });
  let tree = parser.parse(source);

  const incomplete = source.slice(0, quote) + source.slice(quote + 1);
  function edit(next, oldEnd, newEnd) {
    tree.edit({
      startIndex: quote,
      oldEndIndex: oldEnd,
      newEndIndex: newEnd,
      startPosition: point(quote),
      oldEndPosition: point(oldEnd),
      newEndPosition: point(newEnd),
    });
    tree = parser.parse(next, tree);
    assert.equal(tree.rootNode.toString(), parser.parse(next).rootNode.toString());
  }

  edit(incomplete, quote + 1, quote);
  assert.equal(tree.rootNode.hasError, true);
  edit(source, quote, quote + 1);
  assert.equal(tree.rootNode.hasError, false);
});
