import { useEffect, type RefObject } from "react";
import { useDeleteSelectionShortcut } from "../../model/flowchart-editor/use-delete-selection-shortcut";

type ShortcutActions = {
  readonly canCopy: boolean;
  readonly canGroup: boolean;
  readonly canPaste: boolean;
  readonly copy: () => void;
  readonly deleteSelection: () => void;
  readonly group: () => Promise<void>;
  readonly paste: () => Promise<void>;
};

/**
 * キャンバスのキー操作。⌘/Ctrl+G で複合状態にする、⌘/Ctrl+C・V でコピー・貼り付け、
 * Delete・Backspace で選んだものを図から削除する（React Flow 自身の削除は使わない）。
 */
export function useStateShortcuts(
  canvasRef: RefObject<HTMLElement | null>,
  actions: ShortcutActions,
): void {
  useDeleteSelectionShortcut({ onDeleteSelection: actions.deleteSelection });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = toShortcutKey(event);
      const run = key === undefined ? undefined : toShortcutRun(key, actions);
      if (run === undefined) return;
      // ブラウザの「次を検索」などを止める。
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) run();
    };
    const canvas = canvasRef.current;
    canvas?.addEventListener("keydown", handleKeyDown);
    return () => canvas?.removeEventListener("keydown", handleKeyDown);
  }, [actions, canvasRef]);
}

/** 押せる操作なら、その操作を返す。⌘/Ctrl+G は押せないときもブラウザの検索を止めるため空の操作を返す。 */
function toShortcutRun(key: "c" | "g" | "v", actions: ShortcutActions): (() => void) | undefined {
  if (key === "g") return () => void (actions.canGroup ? actions.group() : undefined);
  if (key === "c") return actions.canCopy ? actions.copy : undefined;
  return actions.canPaste ? () => void actions.paste() : undefined;
}

const shortcutKeys = new Set(["c", "g", "v"] as const);

function toShortcutKey(event: KeyboardEvent): "c" | "g" | "v" | undefined {
  const hasModifier = (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey;
  if (!hasModifier || isEditable(event.target)) return undefined;
  return [...shortcutKeys].find((key) => key === event.key.toLowerCase());
}

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest("input, textarea, select, [role='textbox']") !== null)
  );
}
