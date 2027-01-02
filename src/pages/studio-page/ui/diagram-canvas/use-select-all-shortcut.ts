import { use, useEffect, type RefObject } from "react";
import { ActivePaneContext } from "../../model/active-pane-context";
import { isEditableTarget } from "../../model/flowchart-editor/keyboard-target";

const noCleanup = () => {};

/**
 * ⌘/Ctrl+A で、ページの文字の代わりに、図のすべてのものを選ぶ。
 * 空いた所を押してもフォーカスは図に移らないので、Delete キーと同じく window で受け取る。
 */
export function useSelectAllShortcut({
  canvasRef,
  enabled = true,
  onSelectAll,
}: {
  /** 続けて ⌘/Ctrl+C などを押せるように、選んだ後にフォーカスを移す要素。 */
  readonly canvasRef?: RefObject<HTMLElement | null>;
  readonly enabled?: boolean;
  readonly onSelectAll: () => void;
}): void {
  const isActive = use(ActivePaneContext);
  useEffect(() => {
    if (!enabled || !isActive) return noCleanup;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isSelectAllKey(event) || isOutsideDiagramWork(event)) return;
      event.preventDefault();
      if (event.repeat) return;
      onSelectAll();
      canvasRef?.current?.focus({ preventScroll: true });
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [canvasRef, enabled, isActive, onSelectAll]);
}

function isSelectAllKey(event: KeyboardEvent): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "a"
  );
}

/** 文字を書く所と、図の手前に開いた画面（設定やメニューなど）で押したとき。 */
function isOutsideDiagramWork(event: KeyboardEvent): boolean {
  // Shadow DOM の中で押すと event.target は外側の要素になるので、実際に押した要素を見る。
  const [target] = event.composedPath();
  return (
    event.defaultPrevented ||
    isEditableTarget(target) ||
    (target instanceof Element && target.closest("[role='dialog'], [role='menu']") !== null)
  );
}
