import { t } from "../../../../shared/lib/i18n";
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { use, useEffect, useRef, type CSSProperties } from "react";
import {
  resolveFlowchartNodeColor,
  resolveFlowchartNodeKind,
  resolveNodeShape,
  toC4NodeText,
  toFlowNodeLabelFit,
  toFlowNodeSize,
  type C4NodeText,
  type FlowchartNodeColor,
  type FlowchartNodeKind,
  type NodeShape,
} from "../../../../entities/flowchart";
import { commitOnEnter } from "../../../../shared/lib/keyboard";
import { LabelTextarea } from "./label-textarea";
import { useCommitDraft } from "../../../../shared/lib/commit-draft";
import { FlowCanvasEditableContext } from "./flow-canvas-editable-context";
import { FlowChangeHighlightContext } from "./flow-change-highlight-context";
import { NodeShapeFrame } from "./flow-node-shape-frame";

declare module "react" {
  interface CSSProperties {
    readonly "--flow-node-fit-height"?: string;
    readonly "--flow-node-fit-label-width"?: string;
    readonly "--flow-node-fit-width"?: string;
    readonly "--node-color-fill"?: string;
    readonly "--node-color-stroke"?: string;
    readonly "--node-color-text"?: string;
  }
}

type FlowNodeData = Record<string, unknown> & {
  readonly color?: FlowchartNodeColor;
  readonly description?: string;
  readonly isEditing: boolean;
  readonly kind?: FlowchartNodeKind;
  readonly label: string;
  readonly onBeginEdit: (nodeId: string) => void;
  readonly onCancelEdit: () => void;
  readonly onCommitLabel: (nodeId: string, label: string) => void;
  readonly shape: NodeShape;
  readonly technology?: string;
};

export type FlowCanvasNode = Node<FlowNodeData, "flow-node">;

export function FlowNode({ data, dragging, height, id, selected }: NodeProps<FlowCanvasNode>) {
  const nodeShape = resolveNodeShape(data.shape);
  const c4Text = toC4NodeText(data);
  const editable = use(FlowCanvasEditableContext);
  const isFileChanged = use(FlowChangeHighlightContext).nodeIds.includes(id);
  const className = [
    getFlowNodeClassName(data.shape, data.kind, dragging, selected),
    ...(resolveFlowchartNodeColor(data.color) === undefined ? [] : ["flow-node-colored"]),
    ...(isFileChanged ? ["flow-file-changed"] : []),
  ].join(" ");

  return (
    <div
      className={className}
      style={toNodeStyle(data)}
      onDoubleClick={(event) => {
        event.stopPropagation();
        if (editable) data.onBeginEdit(id);
      }}
    >
      <NodeShapeFrame nodeHeight={height} shape={nodeShape.id} />
      <ConnectionHandles />
      {data.isEditing ? (
        <NodeLabelEditor
          isMeasured={height !== undefined && height > 0}
          label={data.label}
          nodeId={id}
          onClose={data.onCancelEdit}
          onCommit={(label) => {
            data.onCommitLabel(id, label);
          }}
        />
      ) : (
        <FlowNodeLabel c4Text={c4Text} label={data.label} shape={data.shape} />
      )}
    </div>
  );
}

function FlowNodeLabel({
  c4Text,
  label,
  shape,
}: {
  readonly c4Text: C4NodeText | undefined;
  readonly label: string;
  readonly shape: NodeShape;
}) {
  if (c4Text === undefined) {
    return <span style={toLabelOffset(shape, label)}>{label}</span>;
  }

  return (
    <span className="flow-node-c4-text">
      <span className="flow-node-c4-name">{c4Text.name}</span>
      {c4Text.typeLine !== "" && <span className="flow-node-c4-type">{c4Text.typeLine}</span>}
      {c4Text.description !== "" && (
        <span className="flow-node-c4-description">{c4Text.description}</span>
      )}
    </span>
  );
}

/** 箱の色と、折り返した文が形の線に重ならない大きさ。C4 の要素の大きさは、ノードの幅と高さで決める。 */
function toNodeStyle(data: FlowNodeData): CSSProperties {
  const color = resolveFlowchartNodeColor(data.color);
  const fit =
    toC4NodeText(data) === undefined ? toFlowNodeLabelFit(data.shape, data.label) : undefined;

  return {
    ...(color && {
      "--node-color-fill": color.fill,
      "--node-color-stroke": color.stroke,
      "--node-color-text": color.text,
    }),
    ...(fit && {
      "--flow-node-fit-height": `${fit.height}px`,
      "--flow-node-fit-label-width": `${fit.maxTextWidth}px`,
      "--flow-node-fit-width": `${fit.width}px`,
    }),
  };
}

/** 三角形などでは、文を箱の真ん中からずらして、形の広い所に置く。 */
function toLabelOffset(shape: NodeShape, label: string): CSSProperties | undefined {
  const fit = toFlowNodeLabelFit(shape, label);
  if (fit === undefined) return undefined;
  const size = toFlowNodeSize(shape, label);

  return { left: fit.offset.x * size.width, top: fit.offset.y * size.height };
}

/** 線をつなぐ点。どちらから引いても、引き始めた箱から離した箱へ矢印が向くよう、両方を source にする。 */
function ConnectionHandles() {
  return (
    <>
      <Handle className="flow-handle" id="left" type="source" position={Position.Left} />
      <Handle className="flow-handle" id="right" type="source" position={Position.Right} />
    </>
  );
}

function NodeLabelEditor({
  isMeasured,
  label,
  nodeId,
  onClose,
  onCommit,
}: {
  /** 箱の大きさを測ったか。測るまで箱は隠れていて、欄に移れない。 */
  readonly isMeasured: boolean;
  readonly label: string;
  readonly nodeId: string;
  readonly onClose: () => void;
  readonly onCommit: (label: string) => void;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasFocusedRef = useRef(false);
  const { commit, onChange, text } = useCommitDraft({ onCommit, syncKey: nodeId, value: label });

  useEffect(() => {
    // 移るのは、初めて測ったときの1回だけ。後で測り直しても、選び直さない。
    if (!isMeasured || hasFocusedRef.current) return;
    hasFocusedRef.current = true;
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, [isMeasured]);

  return (
    <LabelTextarea
      ref={textareaRef}
      aria-label={t("ノードのタイトル")}
      className="flow-node-input nodrag nopan"
      lineCount={text.split("\n").length}
      value={text}
      onBlur={() => {
        commit();
        onClose();
      }}
      onChange={onChange}
      onKeyDown={(event) => {
        commitOnEnter(event);

        if (event.key === "Escape") {
          onClose();
        }
      }}
      onPointerDown={(event) => {
        event.stopPropagation();
      }}
    />
  );
}

function getFlowNodeClassName(
  shape: NodeShape,
  kind: FlowchartNodeKind | undefined,
  dragging: boolean | undefined,
  selected: boolean | undefined,
): string {
  const classNames = ["flow-node", resolveNodeShape(shape).cssClassName];

  if (kind !== undefined) {
    const nodeKind = resolveFlowchartNodeKind(kind);

    if (nodeKind !== undefined) {
      classNames.push("flow-node-c4", nodeKind.cssClassName);
    }
  }

  if (dragging === true) {
    classNames.push("flow-node-dragging");
  }

  if (selected === true) {
    classNames.push("flow-node-selected");
  }

  return classNames.join(" ");
}
