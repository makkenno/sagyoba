import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Tooltip } from "@mantine/core";
import { HistoryButtons } from "../common/history-buttons";
import { SelectedCount } from "../common/selected-count";
import { GitBranch, LayoutGrid, Plus } from "lucide-react";
import { DiagramImageButtons, type LayerImageTarget } from "../common/diagram-image-buttons";
import { toReactFlowImageSource } from "../common/diagram-image-export";

type ErCanvasToolbarProps = {
  readonly autoLayout: { readonly arrange: () => void; readonly busy: boolean };
  /** layerRef はキャンバスの section。中の React Flow の層を写す。 */
  readonly image: LayerImageTarget;
  readonly onAddEntity: () => void;
  readonly onAddRelationship: () => void;
  readonly selectedCount: number;
};

export function ErCanvasToolbar(props: ErCanvasToolbarProps) {
  return (
    <div className="state-canvas-toolbar" role="toolbar" aria-label={t("ER 図操作")}>
      <SelectedCount count={props.selectedCount} />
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
      <DiagramImageButtons
        resolveSource={() => toErImageSource(props.image.layerRef.current)}
        title={props.image.title}
        onBeforeCapture={props.image.onBeforeCapture}
      />
      <Tooltip
        label={t(
          "関係を追加（選んだエンティティから。エンティティの辺の点からドラッグしてもつなげます）",
        )}
      >
        <ActionIcon
          aria-label={t("関係を追加")}
          size="xl"
          variant="default"
          onClick={props.onAddRelationship}
        >
          <GitBranch size={18} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("エンティティを追加（ダブルクリックでも追加できます）")}>
        <ActionIcon
          aria-label={t("エンティティを追加")}
          size="xl"
          variant="filled"
          onClick={props.onAddEntity}
        >
          <Plus size={20} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

/** 範囲はエンティティの箱と関係のラベルで決め、つなぐ点は入れない。 */
function toErImageSource(canvas: HTMLElement | null) {
  return toReactFlowImageSource(canvas, {
    excludes: [".class-handle"],
    items: [".react-flow__node", ".class-relation-label", ".er-cardinality-symbol"],
  });
}
