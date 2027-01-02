import { Button } from "@mantine/core";
import { CornerDownRight, MessageSquarePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { use } from "react";
import { t } from "../../../../shared/lib/i18n";
import { useIsPhone } from "../comments/is-phone";
import { CommentOnElementContext } from "../comments/start-comment-context";
import { DeleteSelectionButton } from "../diagram-canvas/canvas-toolbar-buttons";
import {
  ReactFlowImageButtons,
  type LayerImageTarget,
} from "../diagram-canvas/diagram-image-buttons";
import { SelectedCount } from "../diagram-canvas/selected-count";
import { PhoneBarButton } from "../flowchart-canvas/phone-bar-button";
import { HistoryButtons } from "../pane-chrome/history-buttons";

type MindmapToolbarProps = {
  readonly image: LayerImageTarget;
  /** 中心の言葉もない、空の図か。 */
  readonly isEmpty: boolean;
  /** 何も選んでいないときは、中心の子を足す。 */
  readonly onAddChild: () => void;
  /** 隣に足せる枝を選んでいなければ undefined。 */
  readonly onAddSibling: (() => void) | undefined;
  /** 消せる枝を選んでいなければ undefined。 */
  readonly onDelete: (() => void) | undefined;
  readonly onRename: () => void;
  readonly selectedCount: number;
  /** 選んでいるか、書いている枝。 */
  readonly targetId: string | undefined;
};

export function MindmapToolbar(props: MindmapToolbarProps) {
  const isPhone = useIsPhone();
  if (isPhone && props.targetId !== undefined)
    return <PhoneBranchBar {...props} targetId={props.targetId} />;
  const { image, isEmpty, onAddChild, onAddSibling, onDelete, selectedCount } = props;
  return (
    <div className="canvas-toolbar" role="toolbar" aria-label={t("マインドマップ操作")}>
      <SelectedCount count={selectedCount} />
      <HistoryButtons />
      <ReactFlowImageButtons {...imageSource} target={image} />
      <DeleteSelectionButton onDeleteSelection={onDelete} />
      {!isEmpty && (
        <Button
          disabled={onAddSibling === undefined}
          title={t("隣に足す（Enter キー）")}
          variant="default"
          onClick={onAddSibling}
        >
          {t("隣に足す")}
        </Button>
      )}
      <Button title={isEmpty ? undefined : t("子を足す（Tab キー）")} onClick={onAddChild}>
        {isEmpty ? t("中心の言葉を書く") : t("子を足す")}
      </Button>
    </div>
  );
}

/** スマホで、選んだ枝の操作を、指の届く画面の下に並べる。Tab キーの代わりになる。 */
function PhoneBranchBar({
  onAddChild,
  onAddSibling,
  onDelete,
  onRename,
  targetId,
}: MindmapToolbarProps & { readonly targetId: string }) {
  const commentOn = use(CommentOnElementContext);
  return (
    <div
      aria-label={t("選んだものの操作")}
      className="canvas-toolbar phone-bar phone-selection-bar"
      role="toolbar"
    >
      <PhoneBarButton icon={<Pencil size={20} />} label={t("書き直す")} onClick={onRename} />
      {commentOn !== undefined && (
        <PhoneBarButton
          icon={<MessageSquarePlus size={20} />}
          label={t("コメント")}
          onClick={() => {
            commentOn(targetId);
          }}
        />
      )}
      <PhoneBarButton
        disabled={onDelete === undefined}
        icon={<Trash2 size={20} />}
        isDanger
        label={t("削除")}
        onClick={() => onDelete?.()}
      />
      <PhoneBarButton
        disabled={onAddSibling === undefined}
        icon={<Plus size={20} />}
        label={t("隣に足す")}
        onClick={() => onAddSibling?.()}
      />
      <PhoneBarButton
        icon={<CornerDownRight size={20} />}
        label={t("子を足す")}
        onClick={onAddChild}
      />
    </div>
  );
}

const imageSource = { excludes: [".react-flow__handle"], items: [".react-flow__node"] };
