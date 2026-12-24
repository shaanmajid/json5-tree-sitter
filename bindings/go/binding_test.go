package tree_sitter_json5_test

import (
	"testing"

	tree_sitter "github.com/tree-sitter/go-tree-sitter"
	tree_sitter_json5 "github.com/shaanmajid/json5-tree-sitter/bindings/go"
)

func TestCanLoadGrammar(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_json5.Language())
	if language == nil {
		t.Errorf("Error loading JSON5 grammar")
	}
}

func TestCanParseJSON5(t *testing.T) {
	language := tree_sitter.NewLanguage(tree_sitter_json5.Language())
	if language == nil {
		t.Fatal("Error loading JSON5 grammar")
	}

	parser := tree_sitter.NewParser()
	defer parser.Close()

	if err := parser.SetLanguage(language); err != nil {
		t.Fatalf("Error setting JSON5 grammar: %v", err)
	}

	tree := parser.Parse([]byte("{name: 'Ada', values: [+1, NaN,], ok: true}"), nil)
	defer tree.Close()

	if root := tree.RootNode(); root.Kind() != "document" || root.HasError() {
		t.Fatalf("Expected error-free JSON5 document, got %s", root.ToSexp())
	}
}
