import { t } from "../../../../shared/lib/i18n";
import { BaseEdge, EdgeLabelRenderer, type Edge, type EdgeProps } from "@xyflow/react";
import { Trash2 } from "lucide-react";
import type { SyntheticEvent } from "react";
import { use, useId, useRef, useState } from "react";
import type { EdgeType } from "../../../../entities/flowchart";
import { FlowCanvasEditableContext } from "./flow-canvas-editable-context";
import { FlowChangeHighlightContext } from "./flow-change-highlight-context";
import { FlowEdgeMarkerDefinitions } from "./flow-edge-markers";
import { toFlowEdgeMarkerUrls, toStableSvgId } from "./flow-edge-marker-utils";
import type { FlowPoint } from "./flow-node-geometry";
import { toLabelAnchor, useFloatingEdgeRoute } from "./use-floating-edge-route";

type FlowEdgeData = Record<string, unknown> & {
  /** 選んでいないときに見せるラベル。C4 では技術を「[HTTPS]」のように添える。 */
  readonly displayLabel: string;
  readonly edgeType: EdgeType;
  readonly label: string;
  /** ほかの名前や箱に重なるので、線の真ん中からずらして置く所。 */
  readonly labelPoint?: FlowPoint;
  readonly onChangeLabel: (edgeId: string, label: string) => void;
  readonly onRemove: (edgeId: string) => void;
  /** 同じ2つのノードの間にほかの線があるとき、重ならないように中心線からずらす量。 */
  readonly parallelOffset: number;
};

export type FlowCanvasEdge = Edge<FlowEdgeData, "flow-edge">;

const noEdgeLabel = undefined;
const emptyFlowEdgeData: FlowEdgeData = {
  displayLabel: "",
  edgeType: "normal-arrow",
  label: "",
  onChangeLabel: () => {},
  onRemove: () => {},
  parallelOffset: 0,
};

type EdgeLabelDraftState = {
  readonly edgeId: string;
  readonly isComposing: boolean;
  readonly label: string;
};

/**
 * ノードどうしの線。ハンドルの位置ではなく、2つのノードの位置から近い外形の点を選んでつなぐ。
 * ノードを動かすと React Flow の内部の位置が変わり、線もそれに合わせて引き直される。
 */
export function FlowEdge({ data, id, selected, source, style, target }: EdgeProps<FlowCanvasEdge>) {
  const edgeData = data ?? emptyFlowEdgeData;
  // 左右に並べた図に同じ ID の線があっても、印が混ざらないようにする。
  const markerIdPrefix = `flow-edge-${toStableSvgId(useId() + id)}`;
  const markerColor = selected === true ? "var(--app-accent)" : "var(--app-text)";
  const edgeMarkers = toFlowEdgeMarkerUrls(edgeData.edgeType, markerIdPrefix);
  const route = useFloatingEdgeRoute(source, target, edgeData.parallelOffset);
  const editable = use(FlowCanvasEditableContext);
  const isFileChanged = use(FlowChangeHighlightContext).edgeIds.includes(id);

  if (route === undefined) {
    return noEdgeLabel;
  }

  const edgePath = route.path;
  const { x: labelX, y: labelY } = edgeData.labelPoint ?? route.labelPoint;
  const labelAnchor = toLabelAnchor(route.labelSide);

  return (
    <>
      <FlowEdgeMarkerDefinitions color={markerColor} idPrefix={markerIdPrefix} />
      {isFileChanged && <path className="flow-edge-file-changed" d={edgePath} />}
      <BaseEdge
        id={id}
        markerEnd={edgeMarkers.markerEnd}
        markerStart={edgeMarkers.markerStart}
        path={edgePath}
        style={style}
      />
      <EdgeLabelRenderer>
        <div
          className="flow-edge-controls nodrag nopan"
          data-edge-label={id}
          style={{ transform: `translate(${labelX}px, ${labelY}px) ${labelAnchor}` }}
        >
          <EdgeLabelEditor
            displayLabel={edgeData.displayLabel}
            edgeId={id}
            label={edgeData.label}
            selected={editable && selected === true}
            onChangeLabel={edgeData.onChangeLabel}
            onRemove={edgeData.onRemove}
          />
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

function EdgeLabelEditor({
  displayLabel,
  edgeId,
  label,
  onChangeLabel,
  onRemove,
  selected,
}: {
  readonly displayLabel: string;
  readonly edgeId: string;
  readonly label: string;
  readonly onChangeLabel: (edgeId: string, label: string) => void;
  readonly onRemove: (edgeId: string) => void;
  readonly selected: boolean;
}) {
  const editorRef = useRef<HTMLFieldSetElement>(null);
  const [draftState, setDraftState] = useState<EdgeLabelDraftState>({
    edgeId,
    isComposing: false,
    label,
  });
  const currentDraftState =
    draftState.edgeId === edgeId ? draftState : { edgeId, isComposing: false, label };
  const draftLabel = currentDraftState.label;

  if (!selected && displayLabel.trim() === "") {
    return noEdgeLabel;
  }

  if (!selected) {
    return <FlowEdgeDisplayLabel displayLabel={displayLabel} />;
  }

  return (
    <fieldset ref={editorRef} className="flow-edge-editor">
      <input
        aria-label={t("接続ラベル")}
        className="flow-edge-input nodrag nopan"
        placeholder={t("ラベル")}
        value={draftLabel}
        onBlur={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            editorRef.current?.contains(event.relatedTarget) === true
          ) {
            return;
          }

          commitEdgeLabel(edgeId, draftLabel, label, onChangeLabel);
        }}
        onChange={(event) => {
          setDraftState({ ...currentDraftState, label: event.target.value });
        }}
        onClick={stopReactFlowEvent}
        onCompositionEnd={(event) => {
          setDraftState({
            ...currentDraftState,
            isComposing: false,
            label: event.currentTarget.value,
          });
        }}
        onCompositionStart={() => {
          setDraftState({ ...currentDraftState, isComposing: true });
        }}
        onKeyDown={(event) => {
          event.stopPropagation();

          if (event.key === "Enter" && !currentDraftState.isComposing) {
            event.currentTarget.blur();
          }
        }}
        onMouseDown={stopReactFlowEvent}
        onPointerDown={stopReactFlowEvent}
      />
      <EdgeDeleteButton edgeId={edgeId} onRemove={onRemove} />
    </fieldset>
  );
}

function EdgeDeleteButton({
  edgeId,
  onRemove,
}: {
  readonly edgeId: string;
  readonly onRemove: (edgeId: string) => void;
}) {
  return (
    <button
      aria-label={t("接続を削除")}
      className="flow-edge-delete nodrag nopan"
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onRemove(edgeId);
      }}
      onMouseDown={stopReactFlowEvent}
      onPointerDown={stopReactFlowEvent}
    >
      <Trash2 size={14} />
    </button>
  );
}

function stopReactFlowEvent(event: SyntheticEvent) {
  event.stopPropagation();
}

function commitEdgeLabel(
  edgeId: string,
  draftLabel: string,
  label: string,
  onChangeLabel: (edgeId: string, label: string) => void,
) {
  if (draftLabel !== label) {
    onChangeLabel(edgeId, draftLabel);
  }
}

/** 矢印のラベル。C4 の技術は説明の次の行に、小さめの文字で書く。 */
function FlowEdgeDisplayLabel({ displayLabel }: { readonly displayLabel: string }) {
  const [firstLine = "", ...restLines] = displayLabel.split("\n");

  if (restLines.length === 0) {
    return <span className="flow-edge-label">{firstLine}</span>;
  }

  return (
    <span className="flow-edge-label">
      <span className="flow-edge-label-line">{firstLine}</span>
      {restLines.map((line) => (
        <span key={line} className="flow-edge-label-line flow-edge-label-sub">
          {line}
        </span>
      ))}
    </span>
  );
}
