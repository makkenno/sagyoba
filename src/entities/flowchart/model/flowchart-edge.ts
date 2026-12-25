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
  input: {
    readonly from?: FlowchartEdgeEndpoint;
    readonly fromNodeId?: string;
    readonly to?: FlowchartEdgeEndpoint;
    readonly toNodeId?: string;
  } = {},
): FlowchartDiagram {
  const endpoints = resolveNewEdgeEndpoints(diagram, input);

  if (endpoints === undefined) {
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
        from: endpoints.from,
        fromNodeId: endpoints.from.id,
        label: "",
        order: getNextOrder(diagram.edges),
        to: endpoints.to,
        toNodeId: endpoints.to.id,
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

function resolveNewEdgeEndpoints(
  diagram: FlowchartDiagram,
  input: {
    readonly from?: FlowchartEdgeEndpoint;
    readonly fromNodeId?: string;
    readonly to?: FlowchartEdgeEndpoint;
    readonly toNodeId?: string;
  },
): { readonly from: FlowchartEdgeEndpoint; readonly to: FlowchartEdgeEndpoint } | undefined {
  const orderedNodes = diagram.nodes.toSorted((left, right) => left.order - right.order);
  const from = resolveRequestedEndpoint(diagram, input.from, input.fromNodeId) ?? {
    id: orderedNodes[0]?.id ?? "",
    type: "node",
  };
  const to =
    resolveRequestedEndpoint(diagram, input.to, input.toNodeId) ??
    resolveDefaultTargetEndpoint(orderedNodes, from);

  if (
    !isKnownEdgeEndpoint(diagram, from) ||
    to === undefined ||
    !isKnownEdgeEndpoint(diagram, to)
  ) {
    return undefined;
  }

  return { from, to };
}

function resolveRequestedEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint | undefined,
  nodeId: string | undefined,
): FlowchartEdgeEndpoint | undefined {
  if (endpoint !== undefined) {
    return isKnownEdgeEndpoint(diagram, endpoint) ? endpoint : undefined;
  }

  if (nodeId === undefined) {
    return undefined;
  }

  const nodeEndpoint: FlowchartEdgeEndpoint = { id: nodeId, type: "node" };

  return isKnownEdgeEndpoint(diagram, nodeEndpoint) ? nodeEndpoint : undefined;
}

function resolveDefaultTargetEndpoint(
  orderedNodes: readonly FlowchartDiagram["nodes"][number][],
  from: FlowchartEdgeEndpoint,
): FlowchartEdgeEndpoint | undefined {
  const targetNodeId =
    from.type === "node" ? findNextNodeId(orderedNodes, from.id) : orderedNodes[0]?.id;

  return targetNodeId === undefined ? undefined : { id: targetNodeId, type: "node" };
}

function findNextNodeId(
  orderedNodes: readonly FlowchartDiagram["nodes"][number][],
  fromNodeId: string | undefined,
): string | undefined {
  if (fromNodeId === undefined) {
    return undefined;
  }

  const fromNodeIndex = orderedNodes.findIndex((node) => node.id === fromNodeId);

  if (fromNodeIndex < 0) {
    return undefined;
  }

  const nextNode = orderedNodes[fromNodeIndex + 1] ?? orderedNodes[fromNodeIndex - 1];

  return nextNode?.id;
}
