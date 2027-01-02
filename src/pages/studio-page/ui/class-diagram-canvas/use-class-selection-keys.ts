import type { RefObject } from "react";
import {
  removeClassDiagramElements,
  removeClassDiagramNamespace,
} from "../../../../entities/flowchart";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import { useSelectAllShortcut } from "../diagram-canvas/use-select-all-shortcut";
import type { ClassDiagramCanvasProps } from "./class-canvas-types";

/** ⌘/Ctrl+A ですべてのクラスと付箋を選び、Delete で選んだものを消す。消す操作を返す。 */
export function useClassSelectionKeys(
  props: ClassDiagramCanvasProps,
  input: {
    readonly canvasRef: RefObject<HTMLElement | null>;
    readonly editable: boolean;
    readonly enabled: boolean;
    readonly onSelectAll: () => void;
    readonly selectedIds: readonly string[];
  },
) {
  const { canvasRef, editable, enabled, onSelectAll, selectedIds } = input;
  useSelectAllShortcut({
    canvasRef,
    enabled,
    onSelectAll: () => {
      onSelectAll();
      props.onClearSelection();
    },
  });
  return useClassDeletion(props, selectedIds, editable && enabled);
}

/**
 * 選んだクラス・付箋・関係・枠を、1回の編集（元に戻す1回分）でまとめて消す。
 * Delete キーで消し、ボタンからも使えるように操作を返す。何も選んでいなければ undefined。
 */
function useClassDeletion(
  { onClearSelection, onEdit, selection }: ClassDiagramCanvasProps,
  selectedIds: readonly string[],
  enabled: boolean,
) {
  const namespaceId = selection?.type === "namespace" ? selection.id : undefined;
  const relationIds = selection?.type === "relation" ? [selection.id] : [];
  const hasSelection =
    selectedIds.length > 0 || relationIds.length > 0 || namespaceId !== undefined;
  const deleteSelection = () => {
    if (!hasSelection) return;
    onClearSelection();
    // クラスと付箋の ID は重ならないので、選んだものをどちらにも渡す。
    void onEdit((current) =>
      removeClassDiagramElements(removeClassDiagramNamespace(current, namespaceId ?? ""), {
        classIds: selectedIds,
        noteIds: selectedIds,
        relationIds,
      }),
    );
  };
  useDeleteSelectionShortcut({ enabled, onDeleteSelection: deleteSelection });
  return hasSelection ? deleteSelection : undefined;
}
