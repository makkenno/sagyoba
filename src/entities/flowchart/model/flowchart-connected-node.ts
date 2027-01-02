import { addEdge, addNode } from "./flowchart-diagram";
import { isKnownEdgeEndpoint } from "./flowchart-edge-endpoint";
import { moveNodesToGroup } from "./flowchart-group-membership";
import type { FlowchartDiagram, FlowchartEdgeEndpoint, FlowchartPosition } from "./types";

export type ConnectedNodeInput = {
  /** 線の元。箱かグループ。 */
  readonly from: FlowchartEdgeEndpoint;
  /** 新しい箱を入れるグループ。省くとどのグループにも入れない。 */
  readonly groupId?: string;
  readonly position: FlowchartPosition;
};

/**
 * 新しい箱を足し、from からの線でつなぐ。新しい箱は nodes の最後に入る。
 * from がもうなければ、つながらない箱だけが残らないように、何も足さない。
 */
export function addConnectedNode(
  diagram: FlowchartDiagram,
  { from, groupId, position }: ConnectedNodeInput,
): FlowchartDiagram {
  if (!isKnownEdgeEndpoint(diagram, from)) return diagram;
  const added = addNode(diagram, { position });
  const node = added.nodes.at(-1);
  if (node === undefined) return diagram;

  return addEdge(moveNodesToGroup(added, { groupId, nodeIds: [node.id] }), {
    from,
    to: { id: node.id, type: "node" },
  });
}
