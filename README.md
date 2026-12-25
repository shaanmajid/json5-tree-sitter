# json5-tree-sitter

A [JSON5](https://json5.org/) grammar for [Tree-sitter](https://tree-sitter.github.io/tree-sitter/),
derived from [tree-sitter-json](https://github.com/tree-sitter/tree-sitter-json).

```json5
{
  // Unquoted identifier keys and single-quoted strings
  name: 'Ada',
  offsets: [+1, .5, 0x10, Infinity,],
}
```

## Packages

Published packages use `json5-tree-sitter`:

| Ecosystem | Package / Target | Entry Point |
| --- | --- | --- |
| Node.js | `json5-tree-sitter` | `require("json5-tree-sitter")` |
| Rust | `json5-tree-sitter` | `json5_tree_sitter::LANGUAGE` |
| Python | `json5-tree-sitter` | `json5_tree_sitter.language()` |
| Go | `github.com/shaanmajid/json5-tree-sitter/bindings/go` | `tree_sitter_json5.Language()` |
| C | `pkg-config --cflags --libs json5-tree-sitter` | `#include <tree_sitter/json5-tree-sitter.h>` / `tree_sitter_json5()` |
| SwiftPM | `https://github.com/shaanmajid/json5-tree-sitter` (`TreeSitterJSON5`) | `tree_sitter_json5()` |
| WebAssembly | `json5-tree-sitter.wasm` | `Language.load("json5-tree-sitter.wasm")` |

The generated parser targets Tree-sitter language ABI 15 (`source.json5`, `.json5`).

## Usage

### Node.js

```js
const Parser = require("tree-sitter");
const JSON5 = require("json5-tree-sitter");

const parser = new Parser();
parser.setLanguage(JSON5);
const tree = parser.parse("{name: 'Ada', offsets: [+1, .5, 0x10,]}");
console.log(tree.rootNode.toString());
```

### Rust

```rust
let mut parser = tree_sitter::Parser::new();
parser.set_language(&json5_tree_sitter::LANGUAGE.into()).unwrap();
let tree = parser.parse("{name: 'Ada', offsets: [+1, .5, 0x10,]}", None).unwrap();
assert!(!tree.root_node().has_error());
```

### Python

```python
import tree_sitter
import json5_tree_sitter

parser = tree_sitter.Parser(tree_sitter.Language(json5_tree_sitter.language()))
tree = parser.parse(b"{name: 'Ada', offsets: [+1, .5, 0x10,]}")
assert not tree.root_node.has_error
```

## Syntax Tree & Notes

- A `document` contains a single JSON5 value (`_value`: `object`, `array`, `string`, `number`, `true`, `false`, or `null`).
- Object members are `pair` nodes with `key` (`string` or `identifier`) and `value` (`_value`) fields.
- Strings expose `string_content` and `escape_sequence` children. Comments (`comment`) are extras.
- Unquoted identifier keys use pinned Unicode 10.0 ranges from `json5@2.2.3` (`grammar/identifier-ranges.js`) so grammar generation is deterministic across Node versions.
- Literal NUL bytes (`\0`) inside strings or comments can produce parse errors due to Tree-sitter's C lexer conventions; escaped `"\u0000"` and `"\0"` work as expected.

## Development

```sh
npm ci
npm exec -- tree-sitter generate --abi=15
npm exec -- tree-sitter test
npm run lint
npm run test:json5
```

Binding tests (from a checkout with toolchains installed):

```sh
npm test  # Node
cargo test --locked  # Rust
go test ./bindings/go  # Go
swift test  # Swift
uv run --no-project --with-editable ".[core]" python -m unittest discover -s bindings/python/tests  # Python
cmake -S . -B build && cmake --build build  # C
```

After `npm ci`, run `uv run scripts/bump-version.py 0.1.2` (or `0.1.2-rc.1`) to update the manifests, lockfiles and generated parser. Review the diff before committing.

## License

MIT. Derived from [tree-sitter-json](https://github.com/tree-sitter/tree-sitter-json); see [LICENSE](LICENSE) for full attribution including the `json5@2.2.3` Unicode table notice and `test/fixtures/json5-tests/LICENSE.md` for the vendored upstream test suite.
