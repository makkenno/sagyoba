import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  moveCompletionSelection,
} from "@codemirror/autocomplete";
import { type Extension, Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";
import type { LinkedFile } from "../../model/comments/linked-files";
import { toFileOptions } from "./note-file-links";
import { toTableOption } from "./slash-table";

/** ノートで、@ を打つとほかのファイルへのリンクを、行の先頭で / を打つと表を、選んで入れられる。 */
export function completeNote(readFiles: () => readonly LinkedFile[]): Extension {
  return [
    autocompletion({
      activateOnTypingDelay: 0,
      defaultKeymap: false,
      icons: false,
      interactionDelay: 0,
      override: [(context) => toFileOptions(context, readFiles()), toTableOption],
    }),
    // 一覧が出ているあいだだけ、改行や字下げより先に受け取る。
    Prec.highest(
      keymap.of([
        { key: "ArrowDown", run: moveCompletionSelection(true) },
        { key: "ArrowUp", run: moveCompletionSelection(false) },
        { key: "Enter", run: acceptCompletion },
        { key: "Tab", run: acceptCompletion },
        { key: "Escape", run: closeCompletion },
      ]),
    ),
  ];
}
