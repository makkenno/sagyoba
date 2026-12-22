import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Text, Tooltip } from "@mantine/core";
import { HistoryButtons } from "../common/history-buttons";
import { SelectedCount } from "../common/selected-count";
import { ClipboardPaste, Copy, GitBranch, Group, LayoutGrid, Plus } from "lucide-react";
import { DiagramImageButtons, type LayerImageTarget } from "../common/diagram-image-buttons";
import { toReactFlowImageSource } from "../common/diagram-image-export";
import { StateCompositeMoveControls } from "./state-composite-move-controls";
import type { useStateClipboard } from "./use-state-clipboard";
import type { CompositeMove } from "./use-state-selection-actions";

type StateCanvasToolbarProps = {
  readonly autoLayout: { readonly arrange: () => void; readonly busy: boolean };
  readonly clipboard: ReturnType<typeof useStateClipboard>;
  readonly compositeMove: CompositeMove | undefined;
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddState: () => void;
  readonly onAddTransition: () => void;
  readonly onGroupSelection: () => void;
  readonly selectedCount: number;
};

export function StateCanvasToolbar(props: StateCanvasToolbarProps) {
  const { clipboard, selectedCount } = props;
  return (
    <div className="state-canvas-toolbar" role="toolbar" aria-label={t("状態遷移図操作")}>
      <SelectedCount count={selectedCount} />
      <Text component="output" size="xs" aria-live="polite">
        {clipboard.status}
      </Text>
      <Tooltip label={t("選択した状態をコピー（⌘/Ctrl+C）")}>
        <ActionIcon
          aria-label={t("選択した状態をコピー")}
          disabled={selectedCount === 0}
          size="xl"
          variant="default"
          onClick={clipboard.copy}
        >
          <Copy size={20} />
        </ActionIcon>
      </Tooltip>
      {selectedCount > 0 && (
        <Tooltip label={t("選択した状態を複合状態にする（⌘/Ctrl+G）")}>
          <ActionIcon
            aria-label={t("複合状態にする")}
            size="xl"
            variant="default"
            onClick={props.onGroupSelection}
          >
            <Group size={20} />
          </ActionIcon>
        </Tooltip>
      )}
      {props.compositeMove !== undefined && (
        <StateCompositeMoveControls move={props.compositeMove} />
      )}
      <Tooltip label={t("状態を貼り付け（⌘/Ctrl+V）")}>
        <ActionIcon
          aria-label={t("状態を貼り付け")}
          disabled={!clipboard.canPaste}
          loading={clipboard.isPasting}
          size="xl"
          variant="default"
          onClick={() => void clipboard.paste()}
        >
          <ClipboardPaste size={20} />
        </ActionIcon>
      </Tooltip>
      {/* 操作バーは右端にそろえる。選択で増減するボタンより右に置き、続けて押しても位置が動かないようにする。 */}
      <HistoryButtons />
      <Tooltip label={t("自動整列")}>
        <ActionIcon
          aria-label={t("自動整列")}
          loading={props.autoLayout.busy}
          size="xl"
          variant="default"
          onClick={props.autoLayout.arrange}
        >
          <LayoutGrid size={20} />
        </ActionIcon>
      </Tooltip>
      <StateImageButtons image={props.image} />
      <AddButtons onAddState={props.onAddState} onAddTransition={props.onAddTransition} />
    </div>
  );
}

function AddButtons({
  onAddState,
  onAddTransition,
}: Pick<StateCanvasToolbarProps, "onAddState" | "onAddTransition">) {
  return (
    <>
      <Tooltip label={t("遷移を追加（選んだ状態から、つなげる状態へ）")}>
        <ActionIcon
          aria-label={t("遷移を追加")}
          size="xl"
          variant="default"
          onClick={onAddTransition}
        >
          <GitBranch size={18} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("状態を追加（ダブルクリックでも追加できます）")}>
        <ActionIcon aria-label={t("状態を追加")} size="xl" variant="filled" onClick={onAddState}>
          <Plus size={20} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}

function StateImageButtons({ image }: { readonly image: LayerImageTarget }) {
  return (
    <DiagramImageButtons
      resolveSource={() => toStateImageSource(image.layerRef.current)}
      title={image.title}
      onBeforeCapture={image.onBeforeCapture}
    />
  );
}

/** 範囲は状態と遷移のラベルで決め、接続点と複合状態の操作は入れない。 */
function toStateImageSource(canvas: HTMLElement | null) {
  return toReactFlowImageSource(canvas, {
    excludes: [
      ".state-handle",
      ".state-node-handle",
      ".state-composite-handle",
      ".state-composite-toolbar",
    ],
    items: [".react-flow__node", ".state-transition-label"],
  });
}
