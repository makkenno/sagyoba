import { ActionIcon, Menu } from "@mantine/core";
import { Folder, FolderInput, FolderOutput } from "lucide-react";
import type { FolderChange, Subfolder } from "#shared/folders.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";

type MoveFileMenuProps = {
  /** 今入っているフォルダ。 */
  readonly folder: Subfolder | undefined;
  readonly folders: readonly Subfolder[];
  readonly name: SyncedFileName;
  readonly onChange: (change: FolderChange) => void;
  readonly title: string;
};

/** ドラッグを使えないスマホやキーボードでも、ファイルをフォルダへ移せるようにする。 */
export function MoveFileMenu({ folder, folders, name, onChange, title }: MoveFileMenuProps) {
  return (
    <Menu position="bottom-end" shadow="md">
      <Menu.Target>
        <ActionIcon
          aria-label={t("{0}をフォルダへ移動", title)}
          className="diagram-list-move"
          color="gray"
          size="md"
          title={t("フォルダへ移動")}
          variant="subtle"
        >
          <FolderInput size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown className="folder-move-menu">
        {folder !== undefined && (
          <Menu.Item
            leftSection={<FolderOutput size={14} />}
            onClick={() => {
              onChange({ action: "move-file", name });
            }}
          >
            {t("フォルダの外へ出す")}
          </Menu.Item>
        )}
        {folders
          .filter((other) => other !== folder)
          .map((other) => (
            <Menu.Item
              key={other}
              leftSection={<Folder size={14} />}
              onClick={() => {
                onChange({ action: "move-file", folder: other, name });
              }}
            >
              {other}
            </Menu.Item>
          ))}
      </Menu.Dropdown>
    </Menu>
  );
}
