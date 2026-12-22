import type { FlowchartDiagram, FlowchartEdge, FlowchartEdgeEndpoint } from "./types";

export type FlowchartEdgeEndpointSide = "from" | "to";

export function resolveEdgeEndpoint(
  edge: FlowchartEdge,
  side: FlowchartEdgeEndpointSide,
): FlowchartEdgeEndpoint {
  if (side === "from") {
    return edge.from ?? { id: edge.fromNodeId, type: "node" };
  }

  return edge.to ?? { id: edge.toNodeId, type: "node" };
}

export function isKnownEdgeEndpoint(
  diagram: FlowchartDiagram,
  endpoint: FlowchartEdgeEndpoint,
): boolean {
  if (endpoint.type === "node") {
    return diagram.nodes.some((node) => node.id === endpoint.id);
  }

  return (diagram.groups ?? []).some((group) => group.id === endpoint.id);
}

export function isNodeEdgeEndpoint(endpoint: FlowchartEdgeEndpoint): boolean {
  return endpoint.type === "node";
}

export function isSameEdgeEndpoint(
  left: FlowchartEdgeEndpoint,
  right: FlowchartEdgeEndpoint,
): boolean {
  return left.type === right.type && left.id === right.id;
}
