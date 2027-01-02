import {
  type CompletionContext,
  type CompletionResult,
  startCompletion,
} from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { findLinkedFiles, type LinkedFile, toFileLink } from "../../model/comments/linked-files";
import { toMentionQuery } from "../../model/comments/mention-query";

/** カーソルの所に @ を入れて、一覧を出す。英数字のすぐ後ろでは、メールアドレスと区別するため間を空ける。 */
export function startFileLink(view: EditorView): void {
  const { from } = view.state.selection.main;
  const isAfterWord = /[\w.]$/u.test(view.state.sliceDoc(Math.max(0, from - 1), from));
  view.dispatch(view.state.replaceSelection(isAfterWord ? " @" : "@"), {
    scrollIntoView: true,
    userEvent: "input",
  });
  startCompletion(view);
}

/** @ の後に打った名前に合うファイル。選ぶと、リンクを入れる。 */
export function toFileOptions(
  { pos, state }: CompletionContext,
  files: readonly LinkedFile[],
): CompletionResult {
  const query = toMentionQuery(state.sliceDoc(state.doc.lineAt(pos).from, pos));
  if (query === undefined || isInCode(state, pos)) return { from: pos, options: [] };
  return {
    filter: false,
    from: pos - query.length - "@".length,
    options: findLinkedFiles(files, query).map((file) => ({
      apply: `${toFileLink(file)} `,
      detail: file.name,
      label: file.title,
    })),
  };
}

/** コードの中の @ は、書いたままにする。 */
function isInCode(state: EditorState, position: number): boolean {
  let node: SyntaxNode | null = syntaxTree(state).resolveInner(position, -1);
  while (node !== null && !/Code/u.test(node.name)) node = node.parent;
  return node !== null;
}
