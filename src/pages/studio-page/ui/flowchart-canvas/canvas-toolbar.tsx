import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Text, Tooltip } from "@mantine/core";
import { HistoryButtons } from "../common/history-buttons";
import { SelectedCount } from "../common/selected-count";
import { ClipboardPaste, Copy, Group, Plus, LayoutGrid, Trash2 } from "lucide-react";

import { DiagramImageButtons, type LayerImageTarget } from "../common/diagram-image-buttons";
import { toFlowchartImageSource } from "./flowchart-image-source";
import { NodeGroupMoveControls } from "./node-group-move-controls";
import type { useCanvasAutoLayout } from "./use-canvas-auto-layout";
import type { useCanvasClipboard } from "./use-canvas-clipboard";
import type { NodeGroupMove } from "./use-canvas-groups";

type CanvasToolbarProps = {
  readonly autoLayout: ReturnType<typeof useCanvasAutoLayout>;
  readonly canDeleteSelection: boolean;
  readonly canGroupSelection: boolean;
  readonly clipboard: ReturnType<typeof useCanvasClipboard>;
  /** layerRef はキャンバスの section。中の React Flow の層と凡例を写す。 */
  readonly image: LayerImageTarget;
  readonly nodeGroupMove: NodeGroupMove | undefined;
  readonly onAddNode: () => void;
  readonly onDeleteSelection: () => void;
  readonly onGroupSelection: () => void;
};

export function CanvasToolbar({
  autoLayout,
  canDeleteSelection,
  canGroupSelection,
  clipboard,
  image,
  nodeGroupMove,
  onAddNode,
  onDeleteSelection,
  onGroupSelection,
}: CanvasToolbarProps) {
  return (
    <div className="flow-canvas-toolbar" role="toolbar" aria-label={t("フローチャート操作")}>
      <SelectedCount count={clipboard.selectedCount} />
      <Text component="output" size="xs" aria-live="polite">
        {clipboard.status}
      </Text>
      <Tooltip label={t("選択ノードをコピー（⌘/Ctrl+C）")}>
        <ActionIcon
          aria-label={t("選択ノードをコピー")}
          disabled={clipboard.selectedCount === 0}
          size="xl"
          variant="default"
          onClick={clipboard.copy}
        >
          <Copy size={20} />
        </ActionIcon>
      </Tooltip>
      {canGroupSelection && (
        <Tooltip label={t("選択ノードをグループにする（⌘/Ctrl+G）")}>
          <ActionIcon
            aria-label={t("グループにする")}
            size="xl"
            variant="default"
            onClick={onGroupSelection}
          >
            <Group size={20} />
          </ActionIcon>
        </Tooltip>
      )}
      {nodeGroupMove !== undefined && <NodeGroupMoveControls move={nodeGroupMove} />}
      <Tooltip label={t("ノードを貼り付け（⌘/Ctrl+V）")}>
        <ActionIcon
          aria-label={t("ノードを貼り付け")}
          disabled={!clipboard.canPaste}
          loading={clipboard.isPasting}
          size="xl"
          variant="default"
          onClick={() => void clipboard.paste()}
        >
          <ClipboardPaste size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("選んだものを削除（Delete キー）")}>
        <ActionIcon
          aria-label={t("選んだものを削除")}
          disabled={!canDeleteSelection}
          size="xl"
          variant="default"
          onClick={onDeleteSelection}
        >
          <Trash2 size={20} />
        </ActionIcon>
      </Tooltip>
      {/* 操作バーは右端にそろえる。選択で増減するボタンより右に置き、続けて押しても位置が動かないようにする。 */}
      <HistoryButtons />
      <AutoLayoutControls autoLayout={autoLayout} />
      <DiagramImageButtons
        resolveSource={() => toFlowchartImageSource(image.layerRef.current)}
        title={image.title}
        onBeforeCapture={image.onBeforeCapture}
      />
      <Tooltip label={t("ノードを追加")}>
        <ActionIcon aria-label={t("ノードを追加")} size="xl" variant="filled" onClick={onAddNode}>
          <Plus size={20} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

function AutoLayoutControls({ autoLayout }: Pick<CanvasToolbarProps, "autoLayout">) {
  return (
    <>
      <Tooltip label={t("自動整列")}>
        <ActionIcon
          aria-label={t("自動整列")}
          disabled={autoLayout.disabled}
          loading={autoLayout.busy}
          size="xl"
          variant="default"
          onClick={() => void autoLayout.arrange()}
        >
          <LayoutGrid size={20} />
        </ActionIcon>
      </Tooltip>
      {autoLayout.error !== "" && (
        <Text component="output" c="red" size="xs">
          {autoLayout.error}
        </Text>
      )}
    </>
  );
}
