import type { PointerEvent } from "react";
import { useState } from "react";
import { findSequenceNote, type SequenceDiagram } from "../../../entities/flowchart";
import type { SequenceCanvasActions } from "./sequence-canvas-actions";
import { type SequenceCanvasMetrics, toSvgPoint } from "./sequence-canvas-geometry";
import {
  describeNotePosition,
  toChangedNotePosition,
  toNotePreviewBox,
  toResizedNotePosition,
} from "./sequence-note-position";
import type { NoteMovePreview } from "./use-sequence-item-drag";

type Participant = SequenceDiagram["participants"][number];

type NoteResizeState = {
  readonly edge: "left" | "right";
  readonly noteId: string;
  readonly x: number;
};

function toNoteResizePreview({
  diagram,
  metrics,
  participants,
  resize,
}: {
  readonly diagram: SequenceDiagram;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
  readonly resize: NoteResizeState | undefined;
}): NoteMovePreview | undefined {
  const note = resize === undefined ? undefined : findSequenceNote(diagram, resize.noteId);
  const current = note === undefined ? undefined : metrics.noteBoxById.get(note.id);

  if (resize === undefined || note === undefined || current === undefined) {
    return undefined;
  }

  const target = toResizedNotePosition({
    edge: resize.edge,
    metrics,
    note,
    participants,
    x: resize.x,
  });

  if (target === undefined) {
    return undefined;
  }

  const position = toChangedNotePosition(note, target);

  return {
    box: { ...current, ...toNotePreviewBox({ metrics, note, participants, position: target }) },
    pointer: { x: resize.x, y: current.y + current.height },
    position,
    positionLabel:
      position === undefined ? undefined : describeNotePosition(position, participants),
  };
}

/**
 * ノートの左端・右端をドラッグして、上に置き、またがる参加者を変える。
 * 端は一番近い生命線に合わせる。反対の端まで寄せると、1人の上のノートに戻る。
 */
export function useSequenceNoteResize({
  actions,
  diagram,
  metrics,
  participants,
}: {
  readonly actions: SequenceCanvasActions;
  readonly diagram: SequenceDiagram;
  readonly metrics: SequenceCanvasMetrics;
  readonly participants: readonly Participant[];
}) {
  const [resize, setResize] = useState<NoteResizeState | undefined>();
  const noteResize = toNoteResizePreview({ diagram, metrics, participants, resize });
  const position = noteResize?.position;

  return {
    beginNoteResize: (event: PointerEvent<SVGElement>, noteId: string, edge: "left" | "right") => {
      const svg = event.currentTarget.ownerSVGElement;

      svg?.setPointerCapture(event.pointerId);
      setResize({ edge, noteId, x: toSvgPoint(event, svg, metrics).x });
    },
    cancelNoteResize: () => {
      setResize(undefined);
    },
    finishNoteResize: () => {
      if (resize !== undefined && position !== undefined) {
        actions.onPlaceNote(resize.noteId, position);
      }

      setResize(undefined);
    },
    moveNoteResize: (point: { readonly x: number }) => {
      if (resize !== undefined) {
        setResize({ ...resize, x: point.x });
      }
    },
    noteResize,
  };
}
