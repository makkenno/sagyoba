import { useState, type DragEvent } from "react";
import { moveKanbanCard, type KanbanEdit } from "../../../../entities/kanban";

/** カードを離したときに入る所。beforeId がなければ、列の終わり。 */
type DropPlace = { readonly beforeId: string | undefined; readonly columnIndex: number };

export type CardDrag = ReturnType<typeof useCardDrag>;

/**
 * カードをドラッグして、列の間や列の中で動かす。
 * toLastPlace は、見えている最後のカードのすぐ下にある、隠れたカードの ID を返す。
 */
export function useCardDrag(
  onDrop: (edit: KanbanEdit, cardId: string) => void,
  toLastPlace: (columnIndex: number) => string | undefined,
) {
  const [draggedId, setDraggedId] = useState<string>();
  const [place, setPlace] = useState<DropPlace>();
  const end = () => {
    setDraggedId(undefined);
    setPlace(undefined);
  };

  return {
    draggedId,
    place,
    toCardProps: (id: string, title: string) => ({
      draggable: true,
      onDragEnd: end,
      onDragStart: (event: DragEvent<HTMLElement>) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", title);
        setDraggedId(id);
      },
    }),
    toColumnProps: (columnIndex: number) => ({
      onDragLeave: ({ currentTarget, relatedTarget }: DragEvent<HTMLElement>) => {
        const isInside = relatedTarget instanceof Node && currentTarget.contains(relatedTarget);
        if (!isInside) setPlace(undefined);
      },
      onDragOver: (event: DragEvent<HTMLElement>) => {
        // ほかから持ってきた文やファイルは受け取らない。
        if (draggedId === undefined) return;
        event.preventDefault();
        const beforeId = findCardBelow(event.currentTarget, event.clientY);
        if (place?.columnIndex !== columnIndex || place.beforeId !== beforeId) {
          setPlace({ beforeId, columnIndex });
        }
      },
      onDrop: (event: DragEvent<HTMLElement>) => {
        if (draggedId === undefined) return;
        event.preventDefault();
        const below = findCardBelow(event.currentTarget, event.clientY);
        // 見た目の順が変わらないなら、間の隠れたカードも越えさせない。
        if (!isJustAbove(event.currentTarget, draggedId, below)) {
          const beforeId = below ?? toLastPlace(columnIndex);
          onDrop(moveKanbanCard(draggedId, columnIndex, beforeId), draggedId);
        }
        end();
      },
    }),
  };
}

/** その高さより下に真ん中がある、最初のカード。 */
function findCardBelow(column: HTMLElement, y: number): string | undefined {
  return readCards(column).find((card) => {
    const { height, top } = card.getBoundingClientRect();
    return y < top + height / 2;
  })?.dataset.cardId;
}

/** そのカードが、今も画面で below のすぐ上にあるか。below がなければ、列の最後にあるか。 */
function isJustAbove(column: HTMLElement, cardId: string, below: string | undefined): boolean {
  const ids = readCards(column).map(({ dataset }) => dataset.cardId);
  const index = ids.indexOf(cardId);
  return index !== -1 && ids.at(index + 1) === below;
}

function readCards(column: HTMLElement): readonly HTMLElement[] {
  return [...column.querySelectorAll<HTMLElement>("[data-card-id]")];
}
