type BaseNode = {
  type: string;
  named: boolean;
};

type ChildNode = {
  multiple: boolean;
  required: boolean;
  types: BaseNode[];
};

// Matches tree-sitter 0.25 Parser.Language so setLanguage and Query accept this
// binding. At runtime, node-types.json omits empty fields/children and represents
// children as a single ChildNode object rather than an array.
type NodeInfo =
  | (BaseNode & {
      subtypes: BaseNode[];
    })
  | (BaseNode & {
      fields: { [name: string]: ChildNode };
      children: ChildNode[];
    });

type Language = {
  name: string;
  language: unknown;
  nodeTypeInfo: NodeInfo[];
  HIGHLIGHTS_QUERY?: string;
};

declare const language: Language;
export = language;
