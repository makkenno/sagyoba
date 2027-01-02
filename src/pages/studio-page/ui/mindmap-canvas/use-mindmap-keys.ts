import { use, useEffect, type RefObject } from "react";
import { isTypingKey } from "../../../../shared/lib/keyboard";
import { ActivePaneContext } from "../../model/active-pane-context";
import { isEditableTarget } from "../../model/flowchart-editor/keyboard-target";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";
import type { MindmapMove } from "./mindmap-moves";

type MindmapKeyActions = {
  readonly onAddChild: () => void;
  readonly onAddSibling: () => void;
  readonly onClear: () => void;
  readonly onDelete: () => void;
  readonly onMove: (move: MindmapMove) => void;
  readonly onRename: () => void;
};

const noCleanup = () => {};
const moves: ReadonlyMap<string, MindmapMove> = new Map([
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["ArrowUp", "up"],
]);

/**
 * 枝を選んでいるときのキー。Tab で子、Enter で隣、F2 で書き直し、矢印で別の枝を選ぶ。
 * 何も選んでいないときの Tab は、ふだんどおり次のボタンなどへ移る。
 */
export function useMindmapKeys(
  canvasRef: RefObject<HTMLElement | null>,
  hasSelection: boolean,
  actions: MindmapKeyActions,
): void {
  const isActive = use(ActivePaneContext);
  useDeleteSelectionShortcut({ onDeleteSelection: actions.onDelete });
  useEffect(() => {
    if (!isActive) return noCleanup;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (hasModifier(event) || !isOnCanvas(event, canvasRef.current)) return;
      const action = toAction(event.key, hasSelection, actions);
      if (action === undefined) return;
      event.preventDefault();
      // 押し続けても、枝を続けて足さない。矢印は続けて動かす。
      if (!event.repeat || moves.has(event.key)) action();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [actions, canvasRef, hasSelection, isActive]);
}

function toAction(
  key: string,
  hasSelection: boolean,
  actions: MindmapKeyActions,
): (() => void) | undefined {
  const move = moves.get(key);
  if (move !== undefined) {
    return () => {
      actions.onMove(move);
    };
  }
  if (!hasSelection) return undefined;
  const byKey: ReadonlyMap<string, () => void> = new Map([
    ["Enter", actions.onAddSibling],
    ["Escape", actions.onClear],
    ["F2", actions.onRename],
    ["Tab", actions.onAddChild],
  ]);
  return byKey.get(key);
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isTypingKey(event);
}

/** 道具箱のボタンや、手前に開いた画面で押したキーは使わない。空いた所を押した後は、フォーカスが body にある。 */
function isOnCanvas(event: KeyboardEvent, canvas: HTMLElement | null): boolean {
  const { target } = event;
  if (canvas === null || event.defaultPrevented || isEditableTarget(target)) return false;
  if (target === document.body || target === canvas) {
    return document.querySelector("[role='dialog'], [role='menu']") === null;
  }
  return (
    target instanceof Element &&
    target.closest(".react-flow__node") !== null &&
    canvas.contains(target)
  );
}
