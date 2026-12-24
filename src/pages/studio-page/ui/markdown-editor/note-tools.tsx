import type { ComponentProps } from "react";
import { HistoryButtons } from "../common/history-buttons";
import { PaneTools } from "../common/pane-tools";
import { NoteToolbar } from "./note-toolbar";

/** 上の帯に出す、ノートのボタン。 */
export function NoteTools({
  isWriting,
  readView,
}: ComponentProps<typeof NoteToolbar> & { readonly isWriting: boolean }) {
  return (
    <PaneTools>
      <HistoryButtons size="md" />
      {isWriting && <NoteToolbar readView={readView} />}
    </PaneTools>
  );
}
