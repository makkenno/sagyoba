import type { ReactFlowInstance } from "@xyflow/react";
import { useEffect, type RefObject } from "react";
import type { MindmapBox } from "../../../../entities/flowchart";
import { bringIntoCanvas } from "../diagram-canvas/use-new-box-place";
import type { MindmapEdge, MindmapNode } from "./mindmap-types";

/** キーで選んだ枝や、書いている枝が、画面の外に出ないようにする。 */
export function useBranchInView(
  instance: ReactFlowInstance<MindmapNode, MindmapEdge> | undefined,
  canvasRef: RefObject<HTMLElement | null>,
  box: MindmapBox | undefined,
) {
  const { height, width, x, y } = box ?? {};
  useEffect(() => {
    const canvas = canvasRef.current;
    if (instance === undefined || canvas === null) return;
    if (height === undefined || width === undefined || x === undefined || y === undefined) return;
    bringIntoCanvas(instance, canvas, { height, width, x, y });
  }, [canvasRef, height, instance, width, x, y]);
}
