import type { ComponentProps } from "react";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import { NoteFind } from "./note-find-bar";
import { NoteToolbar } from "./note-toolbar";

/** 上の帯に出すノートのボタンと、ノートの中を探す欄。 */
export function NoteTools({
  found,
  isWriting,
  readView,
}: ComponentProps<typeof NoteFind> & { readonly isWriting: boolean }) {
  return (
    <>
      <PaneTools>
        <HistoryButtons size="md" />
        {isWriting && <NoteToolbar readView={readView} />}
      </PaneTools>
      <NoteFind found={found} readView={readView} />
    </>
  );
}
