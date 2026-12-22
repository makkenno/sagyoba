import type { PointerEvent } from "react";
import { useState } from "react";
import type {
  SequenceDiagram,
  SequenceExtension,
  SequenceNotePosition,
} from "../../../entities/flowchart";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import { type ItemDragState, minItemDragDistance, toItemDropPreview } from "./sequence-canvas-drop";
import {
  type SequenceCanvasMetrics,
  type SequenceNoteBox,
  toSvgPoint,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import { toSlotLabel } from "./sequence-fragment-labels";
import { useSequenceNoteResize } from "./use-sequence-note-resize";
import {
  describeNotePosition,
  toChangedNotePosition,
  toNotePositionAt,
  toNotePreviewBox,
} from "./sequence-note-position";

type Point = { readonly x: number; readonly y: number };
type Participant = SequenceDiagram["participants"][number];

/** ノートを横にドラッグしている途中の、離すと置かれる場所と、その見本の箱。 */
export type NoteMovePreview = {
  readonly box: SequenceNoteBox;
  /** 案内を出す場所。 */
  readonly pointer: Point;
  /** 置き場所が今と変わるときだけ持つ。 */
  readonly position: SequenceNotePosition | undefined;
  readonly positionLabel: string | undefined;
};

/**
 * メッセージ・ノート・枠を上下にドラッグして並べ替える。
 * 離した場所に合わせて枠に入ったり出たりする。⌥ を押している間は、今の枠の中だけで並べ替える。
 * ノートは横にもドラッグでき、離した場所に合わせて対象の参加者と左・上・右を変える。
 */
export function useSequenceItemDrag({
  actions,
  diagram,
  metrics,
  participants,
  timelineLayout,
}: {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
}) {
  const [itemDrag, setItemDrag] = useState<ItemDragState | undefined>();
  const itemDrop =
    itemDrag?.isActive === true
      ? toItemDropPreview({
          drag: itemDrag,
          labelOf: (slot) => toSlotLabel(diagram, slot),
          metrics,
          timelineLayout,
        })
      : undefined;
  const noteResize = useSequenceNoteResize({ actions, diagram, metrics, participants });
  const note = findNote(diagram, itemDrag?.itemId);
  const noteMove =
    itemDrag?.isActive === true && note !== undefined
      ? toNoteMovePreview({ drag: itemDrag, metrics, note, participants })
      : undefined;

  return {
    beginItemDrag: (event: PointerEvent<SVGElement>, itemId: string) => {
      const point = toSvgPoint(event, event.currentTarget.ownerSVGElement, metrics);

      setItemDrag({
        isActive: false,
        itemId,
        keepMembership: event.altKey,
        pointer: point,
        startX: point.x,
        startY: point.y,
      });
    },
    beginNoteResize: noteResize.beginNoteResize,
    /** 何も動かさずにやめる。 */
    cancelItemDrag: () => {
      setItemDrag(undefined);
      noteResize.cancelNoteResize();
    },
    finishItemDrag: () => {
      if (itemDrag !== undefined) {
        finishDrop({
          actions,
          itemDrop,
          itemId: itemDrag.itemId,
          notePosition: noteMove?.position,
        });
      }

      setItemDrag(undefined);
      noteResize.finishNoteResize();
    },
    itemDrag,
    itemDrop,
    moveItemDrag: (event: PointerEvent<SVGSVGElement>, point: Point) => {
      if (itemDrag !== undefined) {
        setItemDrag(toMovedItemDrag(itemDrag, event, point, note !== undefined));
      }

      noteResize.moveNoteResize(point);
    },
    noteMove: noteMove ?? noteResize.noteResize,
  };
}

/** 離した場所へ動かす。ノートの置き場所が変わるときは、上下の位置と一緒に1回で変える。 */
function finishDrop({
  actions,
  itemDrop,
  itemId,
  notePosition,
}: {
  readonly actions: SequenceCanvasActions;
  readonly itemDrop: ReturnType<typeof toItemDropPreview>;
  readonly itemId: string;
  readonly notePosition: SequenceNotePosition | undefined;
}): void {
  if (notePosition !== undefined) {
    actions.onPlaceNote(itemId, notePosition, itemDrop?.target);
  } else if (itemDrop !== undefined) {
    actions.onMoveItem(itemId, itemDrop.target);
  }
}

function findNote(diagram: SequenceDiagram, itemId: string | undefined) {
  return itemId === undefined
    ? undefined
    : diagram.extensions?.find((extension) => extension.id === itemId && extension.kind === "note");
}

/** ドラッグした分だけ動かしたノートの中心から、離すと置かれる場所を決める。 */
function toNoteMovePreview({
  drag,
  metrics,
  note,
  participants,
}: {
  readonly drag: ItemDragState;
  readonly metrics: SequenceCanvasMetrics;
  readonly note: SequenceExtension;
  readonly participants: readonly Participant[];
}): NoteMovePreview | undefined {
  const current = metrics.noteBoxById.get(note.id);

  if (current === undefined) {
    return undefined;
  }

  const centerX = current.x + current.width / 2 + drag.pointer.x - drag.startX;
  const target = toNotePositionAt({ centerX, metrics, note, participants });
  const position = toChangedNotePosition(note, target);
  const box =
    target === undefined
      ? current
      : { ...current, ...toNotePreviewBox({ metrics, note, participants, position: target }) };

  return {
    box: { ...box, y: current.y + drag.pointer.y - drag.startY },
    pointer: drag.pointer,
    position,
    positionLabel:
      position === undefined ? undefined : describeNotePosition(position, participants),
  };
}

/**
 * 少し動かしたら、ドラッグを始める。始めたら、ポインターを SVG に捕まえておく。
 * ノートは横に動かしたときも始める。
 */
function toMovedItemDrag(
  drag: ItemDragState,
  event: PointerEvent<SVGSVGElement>,
  point: Point,
  canMoveSideways: boolean,
): ItemDragState {
  const isActive =
    drag.isActive ||
    Math.abs(point.y - drag.startY) >= minItemDragDistance ||
    (canMoveSideways && Math.abs(point.x - drag.startX) >= minItemDragDistance);

  if (isActive && !drag.isActive && !event.currentTarget.hasPointerCapture(event.pointerId)) {
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  return { ...drag, isActive, keepMembership: event.altKey, pointer: point };
}
