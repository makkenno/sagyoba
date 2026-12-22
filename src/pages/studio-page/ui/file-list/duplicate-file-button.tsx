import { ActionIcon, Tooltip } from "@mantine/core";
import { CopyPlus } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

type DuplicateFileButtonProps = {
  readonly onDuplicate: () => void;
  readonly title: string;
};

/** ファイルを複製して開くボタン。 */
export function DuplicateFileButton({ onDuplicate, title }: DuplicateFileButtonProps) {
  return (
    <Tooltip label={t("複製")}>
      <ActionIcon
        aria-label={t("{0}を複製", title)}
        className="diagram-list-duplicate"
        color="gray"
        size="md"
        variant="subtle"
        onClick={onDuplicate}
      >
        <CopyPlus size={16} />
      </ActionIcon>
    </Tooltip>
  );
}
