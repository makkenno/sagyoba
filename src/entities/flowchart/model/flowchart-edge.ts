import { createAvailableId } from "./diagram-element-id";
import { getNextOrder } from "./ordered-items";
import { isKnownEdgeEndpoint } from "./flowchart-edge-endpoint";
import type { EdgeType, FlowchartDiagram, FlowchartEdgeBend, FlowchartEdgeEndpoint } from "./types";

type UpdateEdgeInput = {
  readonly edgeId: string;
  readonly from?: FlowchartEdgeEndpoint;
  readonly fromNodeId?: string;
  readonly label?: string;
  readonly technology?: string;
  readonly to?: FlowchartEdgeEndpoint;
  readonly toNodeId?: string;
  readonly type?: EdgeType;
};

export function updateEdge(diagram: FlowchartDiagram, input: UpdateEdgeInput): FlowchartDiagram {
  return {
    ...diagram,
    edges: diagram.edges.map((edge) => {
      if (edge.id !== input.edgeId) {
        return edge;
      }

      return updateEdgeEndpointFields(diagram, edge, input);
    }),
  };
}

/** 線を曲げる。undefined なら、自動の形に戻す。 */
export function bendEdge(
  diagram: FlowchartDiagram,
  input: { readonly bend: FlowchartEdgeBend | undefined; readonly edgeId: string },
): FlowchartDiagram {
  const target = diagram.edges.find((edge) => edge.id === input.edgeId);
  if (target === undefined || target.bend === input.bend) return diagram;

  return {
    ...diagram,
    edges: diagram.edges.map((edge) =>
      edge.id === input.edgeId ? { ...edge, bend: input.bend } : edge,
    ),
  };
}

export function addEdge(
  diagram: FlowchartDiagram,
  { from, to }: { readonly from: FlowchartEdgeEndpoint; readonly to: FlowchartEdgeEndpoint },
): FlowchartDiagram {
  if (!isKnownEdgeEndpoint(diagram, from) || !isKnownEdgeEndpoint(diagram, to)) {
    return diagram;
  }

  return {
    ...diagram,
    edges: [
      ...diagram.edges,
      {
        id: createAvailableId(
          "edge",
          diagram.edges.map((edge) => edge.id),
        ),
        from,
        fromNodeId: from.id,
        label: "",
        order: getNextOrder(diagram.edges),
        to,
        toNodeId: to.id,
        type: "normal-arrow",
      },
    ],
  };
}

function updateEdgeEndpointFields(
  diagram: FlowchartDiagram,
  edge: FlowchartDiagram["edges"][number],
  input: UpdateEdgeInput,
): FlowchartDiagram["edges"][number] {
  const nextFrom = resolveUpdatedEndpoint(diagram, input.from, input.fromNodeId);
  const nextTo = resolveUpdatedEndpoint(diagram, input.to, input.toNodeId);

  return {
    ...edge,
    // 曲げ方は両端の箱に合わせたものなので、つなぐ相手を変えたら自動の形に戻す。
    bend: nextFrom === undefined && nextTo === undefined ? edge.bend : undefined,
    from: toNextEndpoint(nextFrom, edge.from),
    fromNodeId: toNextEndpointId(nextFrom, edge.fromNodeId),
    label: input.label ?? edge.label,
    technology: input.technology ?? edge.technology,
    to: toNextEndpoint(nextTo, edge.to),
    toNodeId: toNextEndpointId(nextTo, edge.toNodeId),
    type: input.type ?? edge.type,
  };
}

function resolveUpdatedEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint | undefined,
  nodeId: string | undefined,
): FlowchartEdgeEndpoint | undefined {
  return resolveInputEdgeEndpoint(diagram, endpoint ?? toNodeEndpoint(nodeId));
}

function toNextEndpoint(
  nextEndpoint: FlowchartEdgeEndpoint | undefined,
  currentEndpoint: FlowchartEdgeEndpoint | undefined,
): FlowchartEdgeEndpoint | undefined {
  return nextEndpoint ?? currentEndpoint;
}

function toNextEndpointId(
  nextEndpoint: FlowchartEdgeEndpoint | undefined,
  currentId: string,
): string {
  return nextEndpoint === undefined ? currentId : nextEndpoint.id;
}

function resolveInputEdgeEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint | undefined,
): FlowchartEdgeEndpoint | undefined {
  if (endpoint === undefined || !isKnownEdgeEndpoint(diagram, endpoint)) {
    return undefined;
  }

  return endpoint;
}

function toNodeEndpoint(nodeId: string | undefined): FlowchartEdgeEndpoint | undefined {
  return nodeId === undefined ? undefined : { id: nodeId, type: "node" };
}
