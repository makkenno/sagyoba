import { type PointerEvent, useState } from "react";
import type { SequenceDiagram } from "../../../entities/flowchart";
import {
  captureOnSvg,
  releasePointerCapture,
  toConnectInput,
  updateDraggedEndpoint,
} from "./sequence-canvas-drag";
import {
  type ConnectDragState,
  type EndpointDragState,
  type SequenceCanvasMetrics,
  toSvgPoint,
} from "./sequence-canvas-geometry";
import type { SequenceTimelineLayout } from "./sequence-canvas-timeline";
import {
  type SequenceSelectionInput,
  useSequenceCanvasSelection,
} from "./use-sequence-canvas-selection";
import { useSequenceItemDrag } from "./use-sequence-item-drag";
import { useSequenceTapConnection } from "./use-sequence-tap-connection";
import {
  type SequenceCanvasPointerHandlers,
  type SequenceCanvasSelection,
} from "./sequence-message-types";

type Participant = SequenceDiagram["participants"][number];
type Message = SequenceDiagram["messages"][number];

export type SequenceInteractionInput = SequenceSelectionInput & {
  readonly messages: readonly Message[];
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly timelineLayout: SequenceTimelineLayout;
};

/**
 * シーケンス図キャンバスの操作をまとめる。
 * 選んだもの（複数でもよい）と、その場で直しているものを持ち、
 * 生命線どうしのドラッグでメッセージを作り、メッセージなどの上下のドラッグで並べ替える。
 */
export function useSequenceCanvasInteraction(input: SequenceInteractionInput) {
  const selectionState = useSequenceCanvasSelection(input);
  const connection = useSequenceTapConnection({
    onConnect: (fromParticipantId, toParticipantId) =>
      void selectionState.addAndEdit("message", () =>
        input.actions.onInsertMessage({ fromParticipantId, toParticipantId }),
      ),
    select: selectionState.select,
    selection: selectionState.selection,
  });
  const drags = useSequenceCanvasDrags({
    ...input,
    ...selectionState,
    onPressLifeline: connection.pressLifeline,
    select: connection.select,
  });

  return { ...selectionState, ...drags, connection, select: connection.select };
}

type DragInput = Omit<SequenceInteractionInput, "onSelect" | "selection"> & {
  readonly addAndEdit: (
    kind: SequenceCanvasSelection["kind"],
    add: () => Promise<SequenceDiagram | undefined>,
  ) => Promise<void>;
  readonly onPressLifeline: (participantId: string) => void;
  readonly select: (next?: SequenceCanvasSelection, additive?: boolean) => void;
  readonly startEditing: (next: SequenceCanvasSelection) => void;
};

/** 縦線から引いて離した所へメッセージを作る。動かさずに離したら、縦線を押したことにする。 */
function finishConnect(connectDrag: ConnectDragState, input: DragInput): void {
  const { actions, addAndEdit, metrics, participants, timelineLayout } = input;
  const connect = toConnectInput({ connectDrag, metrics, participants, timelineLayout });

  if (connect !== undefined) {
    void addAndEdit("message", () => actions.onInsertMessage(connect));
    return;
  }

  const pressed = participants[connectDrag.fromIndex];

  if (pressed !== undefined) {
    input.onPressLifeline(pressed.id);
  }
}

function useSequenceCanvasDrags(input: DragInput) {
  const { actions, metrics, participants, select, startEditing } = input;
  const [endpointDrag, setEndpointDrag] = useState<EndpointDragState | undefined>();
  const [connectDrag, setConnectDrag] = useState<ConnectDragState | undefined>();
  // ノートの横のドラッグと、端のつまみでの幅の変更も、ここでまとめて扱う。
  const itemDragState = useSequenceItemDrag(input);
  const handlers: SequenceCanvasPointerHandlers = {
    onBeginConnect: (event, participantIndex) => {
      event.preventDefault();
      // 標準の動きを止めると入力欄からフォーカスが外れず、編集の吹き出しで書きかけの文字が消える。先に確定させる。
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      const point = toSvgPoint(event, captureOnSvg(event), metrics);
      setConnectDrag({ fromIndex: participantIndex, startX: point.x, startY: point.y, ...point });
    },
    onBeginEndpointDrag: (event, messageId, endpoint) => {
      const previewX = toSvgPoint(event, captureOnSvg(event), metrics).x;
      setEndpointDrag({ endpoint, messageId, previewX });
    },
    onBeginItemDrag: itemDragState.beginItemDrag,
    onBeginNoteResize: itemDragState.beginNoteResize,
    onSelect: select,
    onStartEditing: startEditing,
  };
  return {
    connectDrag,
    endpointDrag,
    handlers,
    ...pickItemDragView(itemDragState),
    svgPointerHandlers: {
      // 指でスクロールを始めると、ブラウザは pointerup を送らずにここで終える。途中の線や案内を残さない。
      onPointerCancel: () => {
        setEndpointDrag(undefined);
        setConnectDrag(undefined);
        itemDragState.cancelItemDrag();
      },
      onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
        const point = toSvgPoint(event, event.currentTarget, metrics);

        if (endpointDrag !== undefined) {
          setEndpointDrag({ ...endpointDrag, previewX: point.x });
        }

        if (connectDrag !== undefined) {
          setConnectDrag({ ...connectDrag, ...point });
        }

        itemDragState.moveItemDrag(event, point);
      },
      onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
        releasePointerCapture(event);

        if (endpointDrag !== undefined) {
          updateDraggedEndpoint({
            endpointDrag,
            messages: input.messages,
            metrics,
            onChangeMessage: actions.onChangeMessage,
            participants,
          });
          setEndpointDrag(undefined);
        }

        if (connectDrag !== undefined) {
          setConnectDrag(undefined);
          finishConnect(connectDrag, input);
        }

        itemDragState.finishItemDrag();
      },
    },
  };
}

/** 描くのに使う、ドラッグの途中の状態。 */
function pickItemDragView({
  itemDrag,
  itemDrop,
  noteMove,
}: ReturnType<typeof useSequenceItemDrag>) {
  return { itemDrag, itemDrop, noteMove };
}
