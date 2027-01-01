import type { Connection, FinalConnectionState, ReactFlowInstance } from "@xyflow/react";
import { useRef, useState, type MouseEvent, type RefObject } from "react";
import {
  addNode,
  toFlowchartNodeSize,
  type FlowchartDiagram,
  type FlowchartEdgeEndpoint,
  type FlowchartPosition,
  type SelectedElement,
} from "../../../../entities/flowchart";
import type { FlowCanvasElement } from "./flow-canvas-types";
import type { FlowCanvasEdge } from "./flow-edge";
import { toFlowchartEndpointFromCanvasId } from "./flow-group-anchor-id";
import { fitCanvas } from "../diagram-canvas/canvas-fit";
import { toEventPoint } from "../diagram-canvas/canvas-pointer";
import { useNewBoxPlace } from "../diagram-canvas/use-new-box-place";
import { findConnectionTarget } from "./flow-connection-target";
import { useTapConnection } from "./use-tap-connection";

const doubleClickDelayMs = 280;

type UseCanvasActionsInput = {
  readonly clearEditingNode: () => void;
  readonly diagram: FlowchartDiagram;
  readonly onClearSelection: () => void;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateNode: (position?: FlowchartPosition) => void;
  readonly onSelectElement: (element: SelectedElement) => void;
  readonly selectedElement: SelectedElement | undefined;
};

export function useCanvasActions({
  clearEditingNode,
  diagram,
  onClearSelection,
  onConnectElements,
  onCreateNode,
  onSelectElement,
  selectedElement,
}: UseCanvasActionsInput) {
  const tapConnection = useTapConnection({ onConnectElements, onSelectElement, selectedElement });
  const canvasRef = useRef<HTMLElement>(null);
  const paneClickTimeRef = useRef(0);
  const [reactFlowInstance, setReactFlowInstance] = useState<
    ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge> | undefined
  >();
  const findNewBoxPlace = useNewBoxPlace(reactFlowInstance, canvasRef, isGroupFrame);

  return {
    canvasRef,
    connection: tapConnection,
    fitView: () => {
      fitCanvas(reactFlowInstance);
    },
    /** 見えている範囲の真ん中に近い、空いた場所に足す。 */
    handleAddNode: () => {
      onCreateNode(findNewBoxPlace(toNewNodeSize(diagram)));
    },
    handleConnect: (connection: Connection) => {
      connectElements(connection, onConnectElements);
    },
    /** つなぐ点でなく、箱の上やグループの枠の中で離しても、それにつなぐ。 */
    handleConnectEnd: (event: globalThis.MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const point = toEventPoint(event);
      if (state.isValid === true || state.fromNode === null) return;
      if (reactFlowInstance === undefined || point === undefined) return;
      const target = findConnectionTarget(
        reactFlowInstance.getNodes(),
        reactFlowInstance.screenToFlowPosition(point),
        state.fromNode,
      );
      if (target !== undefined) {
        connectElements({ source: state.fromNode.id, target }, onConnectElements);
      }
    },
    handleEdgeClick: (_: unknown, edge: FlowCanvasEdge) => {
      tapConnection.selectElement({ id: edge.id, type: "edge" });
    },
    handleNodeClick: (event: MouseEvent, node: FlowCanvasElement) => {
      if (node.type !== "flow-node" || event.shiftKey || event.metaKey || event.ctrlKey) {
        return;
      }

      tapConnection.selectElement({ id: node.id, type: "node" });
    },
    handlePaneClick: (event: MouseEvent) => {
      if (handleDoublePaneClick(event, paneClickTimeRef, reactFlowInstance, onCreateNode)) {
        return;
      }

      clearEditingNode();
      onClearSelection();
    },
    setReactFlowInstance,
  };
}

const isGroupFrame = (node: FlowCanvasElement) => node.type === "flow-group-anchor";

/** これから足すノードの大きさ。C4 の図では、はじめの種類と文で決まる。 */
function toNewNodeSize(diagram: FlowchartDiagram) {
  const node = addNode(diagram).nodes.at(-1);
  return node === undefined ? { height: 0, width: 0 } : toFlowchartNodeSize(node);
}

function handleDoublePaneClick(
  event: MouseEvent,
  paneClickTimeRef: RefObject<number>,
  reactFlowInstance: ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge> | undefined,
  onCreateNode: (position?: FlowchartPosition) => void,
): boolean {
  const currentTime = Date.now();
  const isDoubleClick = currentTime - paneClickTimeRef.current < doubleClickDelayMs;
  paneClickTimeRef.current = isDoubleClick ? 0 : currentTime;

  if (isDoubleClick) {
    onCreateNode(reactFlowInstance?.screenToFlowPosition({ x: event.clientX, y: event.clientY }));
  }

  return isDoubleClick;
}

function connectElements(
  connection: Pick<Connection, "source" | "target">,
  onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void,
): void {
  if (connection.source === null || connection.target === null) {
    return;
  }

  onConnectElements(
    toFlowchartEndpointFromCanvasId(connection.source),
    toFlowchartEndpointFromCanvasId(connection.target),
  );
}
