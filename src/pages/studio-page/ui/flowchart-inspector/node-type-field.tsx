import { t } from "../../../../shared/lib/i18n";
import { Group, Select, Text } from "@mantine/core";
import type {
  FlowchartDiagram,
  FlowchartNodeKind,
  NodeShape,
} from "../../../../entities/flowchart";
import { resolveNodeShape } from "../../../../entities/flowchart";
import { NodeShapeFrame } from "../flowchart-canvas/flow-node-shape-frame";
import {
  getNodeKindOptions,
  nodeShapeOptions,
  toFlowchartNodeKind,
  toNodeShape,
} from "./inspector-options";

type NodeTypeFieldProps = {
  readonly diagram: FlowchartDiagram;
  readonly node: FlowchartDiagram["nodes"][number];
  readonly onChangeNodeKind: (nodeId: string, kind: FlowchartNodeKind) => void;
  readonly onChangeNodeShape: (nodeId: string, shape: NodeShape) => void;
};

export function NodeTypeField({
  diagram,
  node,
  onChangeNodeKind,
  onChangeNodeShape,
}: NodeTypeFieldProps) {
  const nodeKindOptions = getNodeKindOptions(diagram.mode);

  return nodeKindOptions.length > 0 ? (
    <Select
      allowDeselect={false}
      data={nodeKindOptions}
      label={t("ノードの種類")}
      value={node.kind ?? nodeKindOptions[0]?.value}
      onChange={(value) => {
        const nodeKind = toFlowchartNodeKind(value);

        if (nodeKind !== undefined) {
          onChangeNodeKind(node.id, nodeKind);
        }
      }}
    />
  ) : (
    <Select
      allowDeselect={false}
      data={nodeShapeOptions}
      label={t("ノードの形状")}
      renderOption={({ option }) => <NodeShapeOption label={option.label} value={option.value} />}
      value={toNodeShape(node.shape) ?? "process"}
      onChange={(value) => {
        const nodeShape = toNodeShape(value);

        if (nodeShape !== undefined) {
          onChangeNodeShape(node.id, nodeShape);
        }
      }}
    />
  );
}

function NodeShapeOption({ label, value }: { readonly label: string; readonly value: string }) {
  const shape = resolveNodeShape(value);

  return (
    <Group gap="xs" wrap="nowrap">
      <span aria-hidden="true" className="node-shape-option-preview">
        <NodeShapeFrame shape={shape.id} />
      </span>
      <Text size="sm">{label}</Text>
    </Group>
  );
}
