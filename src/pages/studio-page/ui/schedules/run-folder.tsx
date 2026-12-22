import { Text } from "@mantine/core";
import type { AiCalls, AiFolderChange } from "#shared/sync-protocol.ts";
import { t } from "../../../../shared/lib/i18n";
import { AllowFolder } from "../call-ai";

/** AI を動かすフォルダと、まだならその許可。 */
export function RunFolder({
  calls: { allowedFolders, folder },
  onChangeFolder,
}: {
  readonly calls: Pick<AiCalls, "allowedFolders" | "folder">;
  readonly onChangeFolder: (change: AiFolderChange) => void;
}) {
  return (
    <div className="ai-status-folder">
      <Text size="xs">{t("AI が作業するフォルダ（メニューの設定で変更できます）")}</Text>
      <p className="ai-status-message">{folder}</p>
      {!allowedFolders.includes(folder) && (
        <>
          <Text my={8} size="sm">
            {t("予定を実行するには、このフォルダで AI の実行を許可してください。")}
          </Text>
          <AllowFolder key={folder} folder={folder} onChangeFolder={onChangeFolder} />
        </>
      )}
    </div>
  );
}
