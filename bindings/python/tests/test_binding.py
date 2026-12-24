from unittest import TestCase

import json5_tree_sitter

import tree_sitter


class TestLanguage(TestCase):
    def test_can_load_highlights(self):
        language = tree_sitter.Language(json5_tree_sitter.language())
        query = tree_sitter.Query(language, json5_tree_sitter.HIGHLIGHTS_QUERY)
        self.assertGreater(query.capture_count, 0)

    def test_can_parse_json5(self):
        language = tree_sitter.Language(json5_tree_sitter.language())
        parser = tree_sitter.Parser(language)

        tree = parser.parse(b"{name: 'Ada', values: [+1, NaN,], ok: true}")

        self.assertEqual(tree.root_node.type, "document")
        self.assertFalse(tree.root_node.has_error)
