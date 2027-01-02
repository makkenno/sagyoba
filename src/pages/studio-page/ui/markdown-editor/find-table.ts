import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

export type TableRow = { readonly from: number; readonly text: string; readonly to: number };

const parseMilliseconds = 100;

/** position にある表。引用や項目の中では、行の先頭が表の外になるので、行の終わりでも探す。 */
export function findTable(state: EditorState, position: number): SyntaxNode | undefined {
  const { to } = state.doc.lineAt(position);
  const tree = ensureSyntaxTree(state, to, parseMilliseconds) ?? syntaxTree(state);
  return (
    findAround(tree.resolveInner(position, 1)) ??
    findAround(tree.resolveInner(position, -1)) ??
    findAround(tree.resolveInner(to, -1))
  );
}

function findAround(inner: SyntaxNode): SyntaxNode | undefined {
  let node: SyntaxNode | null = inner;
  while (node !== null && node.name !== "Table") node = node.parent;
  return node ?? undefined;
}

/** 見出しの行と、中身の行。 */
export function readRows(state: EditorState, table: SyntaxNode): readonly TableRow[] {
  return [...table.getChildren("TableHeader"), ...table.getChildren("TableRow")].map((node) =>
    toRow(state, node),
  );
}

/** 見出しの下の、列の寄せ方を書く行。 */
export function readDelimiter(state: EditorState, table: SyntaxNode): TableRow | undefined {
  const node = table.getChild("TableDelimiter");
  return node === null ? undefined : toRow(state, node);
}

function toRow(state: EditorState, { from, to }: SyntaxNode): TableRow {
  return { from, text: state.sliceDoc(from, to), to };
}
