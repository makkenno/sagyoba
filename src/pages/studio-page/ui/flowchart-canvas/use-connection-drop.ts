import type {
  Connection,
  FinalConnectionState,
  IsValidConnection,
  ReactFlowInstance,
} from "@xyflow/react";
import type { RefObject } from "react";
import {
  isInsideGroup,
  type ConnectedNodeInput,
  type FlowchartDiagram,
  type FlowchartEdgeEndpoint,
  type FlowchartPosition,
} from "../../../../entities/flowchart";
import { toEventPoint } from "../diagram-canvas/canvas-pointer";
import type { PlaceSize } from "../diagram-canvas/free-place";
import { findConnectedNodePlace } from "./connected-node-place";
import type { FlowCanvasElement } from "./flow-canvas-types";
import { findConnectionTarget } from "./flow-connection-target";
import type { FlowCanvasEdge } from "./flow-edge";
import { toFlowchartEndpointFromCanvasId } from "./flow-group-anchor-id";

type UseConnectionDropInput = {
  readonly beginEditingNode: (nodeId: string) => void;
  readonly canvasRef: RefObject<HTMLElement | null>;
  readonly diagram: FlowchartDiagram;
  readonly onConnectElements: (from: FlowchartEdgeEndpoint, to: FlowchartEdgeEndpoint) => void;
  readonly onCreateConnectedNode?: (input: ConnectedNodeInput) => Promise<string | undefined>;
  readonly reactFlowInstance: ReactFlowInstance<FlowCanvasElement, FlowCanvasEdge> | undefined;
  readonly toNewNodeSize: () => PlaceSize;
};

/** 引いた線を離したときに、相手につなぐ。空いた所なら、箱を足してつなぐ。 */
export function useConnectionDrop({
  beginEditingNode,
  canvasRef,
  diagram,
  onConnectElements,
  onCreateConnectedNode,
  reactFlowInstance,
  toNewNodeSize,
}: UseConnectionDropInput) {
  const connect = ({ source, target }: Pick<Connection, "source" | "target">) => {
    onConnectElements(
      toFlowchartEndpointFromCanvasId(source),
      toFlowchartEndpointFromCanvasId(target),
    );
  };
  /** 離した所に箱を足してつなぎ、そのまま名前を書けるようにする。 */
  const createConnectedNode = async (
    nodes: readonly FlowCanvasElement[],
    from: FlowCanvasElement,
    point: FlowchartPosition,
  ) => {
    const place = findConnectedNodePlace(nodes, point, from, toNewNodeSize());
    if (place === undefined) return;
    const { groupAnchorId, position } = place;
    const nodeId = await onCreateConnectedNode?.({
      from: toFlowchartEndpointFromCanvasId(from.id),
      groupId:
        groupAnchorId === undefined ? undefined : toFlowchartEndpointFromCanvasId(groupAnchorId).id,
      position,
    });
    if (nodeId !== undefined) beginEditingNode(nodeId);
  };

  return {
    handleConnect: connect,
    /** つなぐ点でなく、箱の上やグループの枠の中で離しても、それにつなぐ。 */
    handleConnectEnd: (event: MouseEvent | TouchEvent, state: FinalConnectionState) => {
      const point = toEventPoint(event);
      if (state.isValid === true || state.fromNode === null) return;
      if (reactFlowInstance === undefined || point === undefined) return;
      const from = reactFlowInstance.getNode(state.fromNode.id);
      if (from === undefined) return;
      const nodes = reactFlowInstance.getNodes();
      const flowPoint = reactFlowInstance.screenToFlowPosition(point);
      const target = findConnectionTarget(nodes, flowPoint, from);
      if (target !== undefined) connect({ source: from.id, target });
      else if (isOnDiagram(canvasRef.current, point))
        void createConnectedNode(nodes, from, flowPoint);
    },
    /** 自分が入っているグループの、つなぐ点には吸い付かせない（Mermaid では、その線が正しく描かれない）。 */
    isValidConnection: (({ source, target }) => {
      const to = toFlowchartEndpointFromCanvasId(target);
      return (
        to.type !== "group" ||
        !isInsideGroup(diagram, toFlowchartEndpointFromCanvasId(source), to.id)
      );
    }) satisfies IsValidConnection<FlowCanvasEdge>,
  };
}

/** 画面のその点に、図が見えているか。図に重ねたツールバーや、図の外なら false。 */
function isOnDiagram(canvas: HTMLElement | null, { x, y }: FlowchartPosition): boolean {
  const layer = document.elementFromPoint(x, y)?.closest(".react-flow__renderer") ?? undefined;
  return layer !== undefined && canvas?.contains(layer) === true;
}
