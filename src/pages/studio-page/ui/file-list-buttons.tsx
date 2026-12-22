import { ActionIcon, Tooltip } from "@mantine/core";
import { Trash2 } from "lucide-react";
import type { StudioFileSummary } from "../../../entities/flowchart";
import { t } from "../../../shared/lib/i18n";
import { PinButton } from "./pin-button";
import { SideButton } from "./side-button";

type FileListButtonsProps = {
  readonly canOpenInSide: boolean;
  readonly diagram: StudioFileSummary;
  readonly isInSide: boolean;
  readonly isPinned: boolean;
  readonly onDelete: () => void;
  readonly onToggleSide: () => void;
};

/** 一覧の1件の右下に出すボタン。 */
export function FileListButtons({
  canOpenInSide,
  diagram: { id, title },
  isInSide,
  isPinned,
  onDelete,
  onToggleSide,
}: FileListButtonsProps) {
  return (
    <>
      {canOpenInSide && <SideButton isOpen={isInSide} title={title} onToggle={onToggleSide} />}
      <PinButton id={id} isPinned={isPinned} title={title} />
      <Tooltip label={t("削除")}>
        <ActionIcon
          aria-label={t("{0}を削除", title)}
          className="diagram-list-delete"
          color="red"
          size="md"
          variant="subtle"
          onClick={onDelete}
        >
          <Trash2 size={16} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}
