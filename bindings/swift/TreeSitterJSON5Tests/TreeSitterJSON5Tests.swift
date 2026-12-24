import XCTest
import SwiftTreeSitter
import TreeSitterJSON5

final class TreeSitterJSON5Tests: XCTestCase {
    func testCanLoadGrammar() throws {
        let parser = Parser()
        let language = Language(language: tree_sitter_json5())
        XCTAssertNoThrow(try parser.setLanguage(language),
                         "Error loading JSON5 grammar")
    }

    func testCanParseJSON5() throws {
        let parser = Parser()
        let language = Language(language: tree_sitter_json5())
        try parser.setLanguage(language)

        let tree = try XCTUnwrap(parser.parse("{name: 'Ada', values: [+1, NaN,], ok: true}"))
        let root = try XCTUnwrap(tree.rootNode)

        XCTAssertEqual(root.nodeType, "document")
        XCTAssertFalse(root.hasError)
    }
}
