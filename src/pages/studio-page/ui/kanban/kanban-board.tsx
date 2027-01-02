import { useEffect, useRef, useState } from "react";
import {
  addKanbanCard,
  addKanbanColumn,
  findKanbanPlace,
  moveKanbanColumn,
  readKanban,
  type KanbanEdit,
} from "../../../../entities/kanban";
import { HistoryButtons } from "../pane-chrome/history-buttons";
import { PaneTools } from "../pane-chrome/pane-tools";
import { CardMotion } from "./card-motion";
import { showElement, useRequestedLine } from "../requested-line/use-requested-line";
import { KanbanColumnView } from "./kanban-column";
import { findNextCardId, matchesQuery, toShownColumns } from "./kanban-filter";
import { KanbanToolbar } from "./kanban-toolbar";
import { NewColumn } from "./new-column";
import { useBoardEdit } from "./use-board-edit";
import "../markdown-editor/markdown-editor.css";
import "./kanban.css";

type KanbanBoardProps = {
  readonly document: { readonly text: string; readonly title: string };
  readonly onEdit: (edit: KanbanEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** カンバンのノートの画面。見出しを列、その下の項目をカードとして並べる。 */
export function KanbanBoard({ document, onEdit, onOpenFile }: KanbanBoardProps) {
  const boardRef = useRef<HTMLElement>(null);
  /** メニューから動かしたカードか列のボタンの場所と、動かす前の文。 */
  const movedRef = useRef<{ readonly from: string; readonly menu: string }>(undefined);
  /** 絞り込む言葉。見た目だけを変え、ファイルには残さない。 */
  const [query, setQuery] = useState("");
  const shownText = toUnixLines(document.text);
  const columns = toShownColumns(readKanban(shownText), query);
  const { columnDrag, drag, edit, ownEditRef } = useBoardEdit(onEdit, (columnIndex) => {
    const column = columns.at(columnIndex);
    return column && findNextCardId(column.cards, column.shownCards.at(-1)?.id);
  });

  // 列を移ったカードは作り直され、列は順番で見分けているので、続けてキーで動かせるよう、フォーカスを戻す。
  useEffect(() => {
    const moved = movedRef.current;
    if (moved === undefined || moved.from === document.text) return;
    movedRef.current = undefined;
    boardRef.current?.querySelector<HTMLElement>(moved.menu)?.focus();
  });

  useRequestedLine((lineNumber) => {
    const place = findKanbanPlace(shownText, lineNumber);
    if (place === undefined) return () => {};
    // 絞り込みで隠れているカードも見せる。描き直した後に探す。
    if (query !== "") setQuery("");
    const frame = requestAnimationFrame(() => {
      const shown = boardRef.current?.querySelector<HTMLElement>(toPlaceSelector(place));
      if (shown) showElement(shown);
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  });

  return (
    <section ref={boardRef} aria-label={document.title} className="app-panel kanban">
      <CardMotion boardRef={boardRef} columns={columns} ownEditRef={ownEditRef} text={shownText} />
      <PaneTools>
        <HistoryButtons size="md" />
      </PaneTools>
      <KanbanToolbar columns={columns} query={query} onChangeQuery={setQuery} />
      <div className="kanban-columns" {...columnDrag.boardProps}>
        {columns.map((column, index) => (
          <KanbanColumnView
            // 列には ID がなく、同じ名前の列もあるので、順番で見分ける。
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            column={column}
            columnCount={columns.length}
            columnDrag={columnDrag}
            drag={drag}
            index={index}
            onAddCard={(text) => {
              // 足したカードが、絞り込みで隠れないようにする。
              if (!matchesQuery(text, query)) setQuery("");
              edit(addKanbanCard(index, text));
            }}
            onEdit={edit}
            onMoveByMenu={(id, change) => {
              movedRef.current = {
                from: document.text,
                menu: `[data-card-id="${CSS.escape(id)}"] .kanban-card-menu`,
              };
              edit(change);
            }}
            onMoveColumnByMenu={(toIndex) => {
              movedRef.current = {
                from: document.text,
                menu: `[data-column-index="${toIndex}"] .kanban-column-menu`,
              };
              edit(moveKanbanColumn(index, toIndex));
            }}
            onOpenFile={onOpenFile}
          />
        ))}
        <NewColumn
          onAdd={(title) => {
            edit(addKanbanColumn(title));
          }}
        />
      </div>
    </section>
  );
}

function toPlaceSelector({
  cardId,
  columnIndex,
}: NonNullable<ReturnType<typeof findKanbanPlace>>): string {
  return cardId === undefined
    ? `[data-column-index="${columnIndex}"] > .kanban-column-header`
    : `[data-card-id="${CSS.escape(cardId)}"]`;
}

function toUnixLines(text: string): string {
  return text.replaceAll("\r\n", "\n");
}
