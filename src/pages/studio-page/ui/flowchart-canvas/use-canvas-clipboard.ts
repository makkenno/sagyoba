import { t } from "../../../../shared/lib/i18n";
import { useEffect, useRef, useState, type RefObject } from "react";
import {
  copyFlowchartNodes,
  type FlowchartDiagram,
  type FlowchartFragment,
  type FlowchartPosition,
} from "../../../../entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";

export type PasteCanvasNodes = (
  fragment: FlowchartFragment,
  offset: FlowchartPosition,
) => Promise<FlowchartDiagram | undefined>;

type CanvasClipboardInput = {
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly diagram: FlowchartDiagram;
  readonly canvasNodes: readonly FlowCanvasElement[];
  readonly onPasteNodes: PasteCanvasNodes | undefined;
  readonly selectNodes: (diagram: FlowchartDiagram, nodeIds: readonly string[]) => void;
};

export function useCanvasClipboard({
  diagram,
  canvasRef,
  canvasNodes,
  onPasteNodes,
  selectNodes,
}: CanvasClipboardInput) {
  const [clipboard, setClipboard] = useState<FlowchartFragment | undefined>();
  const [status, setStatus] = useState("");
  const pasteCount = useRef(0);
  const pending = useRef(false);
  const [isPasting, setIsPasting] = useState(false);
  const selectedIds = canvasNodes
    .filter((node) => node.type === "flow-node" && node.selected === true)
    .map((node) => node.id);
  const copy = () => {
    if (selectedIds.length === 0) return;
    const positions = new Map(canvasNodes.map((node) => [node.id, node.position]));
    setClipboard(
      copyFlowchartNodes(
        {
          ...diagram,
          nodes: diagram.nodes.map((node) => ({
            ...node,
            position: positions.get(node.id) ?? node.position,
          })),
        },
        selectedIds,
      ),
    );
    pasteCount.current = 0;
    setStatus(t("{0} 個のノードをコピーしました", selectedIds.length));
  };
  const paste = async () => {
    if (clipboard === undefined || onPasteNodes === undefined || pending.current) return;
    pending.current = true;
    setIsPasting(true);
    const offset = 32 * (pasteCount.current + 1);
    try {
      const nextDiagram = await onPasteNodes(clipboard, { x: offset, y: offset });
      if (nextDiagram !== undefined) {
        const previousIds = new Set(diagram.nodes.map((node) => node.id));
        selectNodes(
          nextDiagram,
          nextDiagram.nodes.filter((node) => !previousIds.has(node.id)).map((node) => node.id),
        );
        pasteCount.current += 1;
        setStatus(t("{0} 個のノードを貼り付けました", clipboard.nodes.length));
      }
    } catch {
      setStatus(t("貼り付けに失敗しました。もう一度お試しください。"));
    }
    pending.current = false;
    setIsPasting(false);
  };
  useClipboardShortcuts(canvasRef, copy, paste, selectedIds.length, clipboard !== undefined);
  return {
    copy,
    paste,
    isPasting,
    selectedCount: selectedIds.length,
    status,
    canPaste: clipboard !== undefined && onPasteNodes !== undefined && !isPasting,
  };
}

function isClipboardShortcut(event: KeyboardEvent): boolean {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return false;
  const target = event.target;
  return !(
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, select, [role='textbox']"))
  );
}

function useClipboardShortcuts(
  canvasRef: RefObject<HTMLElement | null>,
  copy: () => void,
  paste: () => Promise<void>,
  selectedCount: number,
  canPaste: boolean,
) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isClipboardShortcut(event)) return;
      const key = event.key.toLowerCase();
      if (key === "c" && selectedCount > 0) {
        event.preventDefault();
        event.stopPropagation();
        copy();
      }
      if (key === "v" && canPaste) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) void paste();
      }
    };
    const canvas = canvasRef.current;
    canvas?.addEventListener("keydown", handleKeyDown);
    return () => canvas?.removeEventListener("keydown", handleKeyDown);
  }, [canvasRef, copy, paste, selectedCount, canPaste]);
}
