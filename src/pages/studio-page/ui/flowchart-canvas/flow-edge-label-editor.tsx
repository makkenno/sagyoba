import { Trash2 } from "lucide-react";
import { useRef, useState, type SyntheticEvent } from "react";
import { t } from "../../../../shared/lib/i18n";

const noEdgeLabel = undefined;

type EdgeLabelDraftState = {
  readonly edgeId: string;
  readonly isComposing: boolean;
  readonly label: string;
  /** 書き始めたときの、保存された名前。元に戻したときなどに変わったら、下書きを捨てる。 */
  readonly savedLabel: string;
};

/** 線の名前。選んでいるあいだは、名前を書き換える欄と、線を消すボタンにする。 */
export function EdgeLabelEditor({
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
    savedLabel: label,
  });
  const currentDraftState =
    draftState.edgeId === edgeId && draftState.savedLabel === label
      ? draftState
      : { edgeId, isComposing: false, label, savedLabel: label };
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
