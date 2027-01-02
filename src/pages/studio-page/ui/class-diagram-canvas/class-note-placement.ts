import {
  addClassDiagramNote,
  toClassNodeSize,
  toClassNoteSize,
  toClassPosition,
  updateClassDiagramNote,
  type ClassDiagram,
  type TextDiagramPosition,
} from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { roundPosition } from "../diagram-canvas/canvas-pointer";

export function hasNote(diagram: ClassDiagram, ids: readonly string[]): boolean {
  return (diagram.classModel.notes ?? []).some((note) => ids.includes(note.id));
}

/** 付箋とクラスをつないだら、その付箋をクラスに付ける。付箋どうしはつながない。 */
export function attachNote(diagram: ClassDiagram, fromId: string, toId: string): ClassDiagram {
  const isFromNote = hasNote(diagram, [fromId]);
  if (isFromNote && hasNote(diagram, [toId])) return diagram;
  return updateClassDiagramNote(diagram, {
    classId: isFromNote ? toId : fromId,
    noteId: isFromNote ? fromId : toId,
  });
}

const noteGap = 48;

/** 選んだクラスの右に付箋を置く。そこにほかの付箋があれば、その下にずらす。クラスがなければ freePlace（左上）に置く。 */
export function addNoteNearClass(
  diagram: ClassDiagram,
  classId: string | undefined,
  freePlace: TextDiagramPosition | undefined,
): ClassDiagram {
  const text = t("付箋");
  const target = diagram.classModel.classes.find((classItem) => classItem.id === classId);
  if (target === undefined) {
    return addClassDiagramNote(diagram, { position: freePlace ?? { x: 0, y: 0 }, text });
  }
  const { x, y } = toClassPosition(target);
  const attached = (diagram.classModel.notes ?? []).filter((note) => note.classId === classId);
  const top = Math.max(
    y,
    ...attached.map((note) => (note.position?.y ?? y) + toClassNoteSize(note).height + 16),
  );
  const position = { x: x + toClassNodeSize(target).width + noteGap, y: top };
  return addClassDiagramNote(diagram, { classId, position: roundPosition(position), text });
}
