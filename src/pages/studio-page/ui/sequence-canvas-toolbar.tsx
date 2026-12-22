import { t } from "../../../shared/lib/i18n";
import { ActionIcon, Tooltip } from "@mantine/core";
import { BoxSelect, ListOrdered, MoveRight, StickyNote, UserPlus } from "lucide-react";
import { LayerImageButtons, type LayerImageTarget } from "./common/diagram-image-buttons";
import { HistoryButtons } from "./common/history-buttons";
import { sequenceImageExcludes, sequenceImageItems } from "./sequence-image-source";

export type SequenceCanvasToolbarProps = {
  /** メッセージ・ノート・枠のどれかを選んでいる。 */
  readonly canWrap: boolean;
  readonly image: LayerImageTarget;
  readonly onAddMessage: () => void;
  readonly onAddNote: () => void;
  readonly onAddParticipant: () => void;
  readonly onToggleNumbers: () => void;
  readonly onWrap: () => void;
  /** メッセージに番号を付けている。 */
  readonly showsNumbers: boolean;
};

/** キャンバス右下の追加の欄。状態遷移図の右下の欄と同じ形にする。 */
export function SequenceCanvasToolbar({
  canWrap,
  image,
  onAddMessage,
  onAddNote,
  onAddParticipant,
  onToggleNumbers,
  onWrap,
  showsNumbers,
}: SequenceCanvasToolbarProps) {
  return (
    <div
      className="state-canvas-toolbar sequence-canvas-toolbar"
      role="toolbar"
      aria-label={t("シーケンス図操作")}
    >
      <HistoryButtons />
      <LayerImageButtons
        excludes={sequenceImageExcludes}
        items={sequenceImageItems}
        target={image}
      />
      <NumbersButton showsNumbers={showsNumbers} onToggleNumbers={onToggleNumbers} />
      <Tooltip
        label={
          canWrap
            ? t("選んだものを枠（loop・alt など）で囲む（⌘G / Ctrl+G）")
            : t("メッセージやノートを選んでから使えます（Shift・⌘ クリックで複数選べます）")
        }
      >
        <ActionIcon
          aria-label={t("枠で囲む")}
          disabled={!canWrap}
          size="xl"
          variant="default"
          onClick={onWrap}
        >
          <BoxSelect size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("ノートを追加（ダブルクリックで文字を直せます）")}>
        <ActionIcon aria-label={t("ノートを追加")} size="xl" variant="default" onClick={onAddNote}>
          <StickyNote size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip
        label={
          canWrap
            ? t("選んだもののすぐ下にメッセージを追加")
            : t("メッセージを追加（生命線から別の生命線へドラッグしても追加できます）")
        }
      >
        <ActionIcon
          aria-label={t("メッセージを追加")}
          size="xl"
          variant="default"
          onClick={onAddMessage}
        >
          <MoveRight size={20} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("参加者を追加（右端の＋でも追加できます）")}>
        <ActionIcon
          aria-label={t("参加者を右端に追加")}
          size="xl"
          variant="filled"
          onClick={onAddParticipant}
        >
          <UserPlus size={20} />
        </ActionIcon>
      </Tooltip>
    </div>
  );
}

function NumbersButton({
  onToggleNumbers,
  showsNumbers,
}: Pick<SequenceCanvasToolbarProps, "onToggleNumbers" | "showsNumbers">) {
  return (
    <Tooltip label={showsNumbers ? t("番号を隠す") : t("番号を表示")}>
      <ActionIcon
        aria-label={t("番号を表示")}
        aria-pressed={showsNumbers}
        size="xl"
        variant={showsNumbers ? "light" : "default"}
        onClick={onToggleNumbers}
      >
        <ListOrdered size={20} />
      </ActionIcon>
    </Tooltip>
  );
}
