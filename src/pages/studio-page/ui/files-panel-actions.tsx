import { Button } from "@mantine/core";
import { Plus, Upload } from "lucide-react";
import { t } from "../../../shared/lib/i18n";
import type { FileTrailSteps } from "../model/use-file-trail";
import { FileTrailButtons } from "./file-trail-buttons";

type FilesPanelActionsProps = {
  readonly onCreate: () => void;
  readonly onImport: () => void;
  readonly trail: FileTrailSteps;
};

/** 一覧の上に出す、前のファイルに戻るボタンと、ファイルを作るボタン。 */
export function FilesPanelActions({ onCreate, onImport, trail }: FilesPanelActionsProps) {
  return (
    <>
      <div className="diagrams-panel-tools">
        <FileTrailButtons {...trail} />
        <Button
          className="diagrams-panel-create-button"
          leftSection={<Plus size={16} />}
          size="sm"
          onClick={() => {
            onCreate();
          }}
        >
          {t("新規作成")}
        </Button>
      </div>
      <Button
        fullWidth
        variant="default"
        leftSection={<Upload size={16} />}
        size="sm"
        onClick={onImport}
      >
        {t("Mermaid からインポート")}
      </Button>
    </>
  );
}
