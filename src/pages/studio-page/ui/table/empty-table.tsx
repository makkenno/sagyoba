import { Button, Textarea } from "@mantine/core";
import { Plus } from "lucide-react";
import { pasteTableCells, readCopiedCells, type TableEdit } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";

/** 列のない、空のファイル。列を足すか、表計算ソフトから貼り付けて始める。 */
export function EmptyTable({
  onAddColumn,
  onEdit,
}: {
  readonly onAddColumn: () => void;
  readonly onEdit: (edit: TableEdit) => void;
}) {
  return (
    <div className="table-empty">
      <p>{t("まだ何もありません。列を追加するか、スプレッドシートの表を貼り付けてください。")}</p>
      <Button
        color="gray"
        leftSection={<Plus size={14} />}
        size="compact-sm"
        variant="subtle"
        onClick={onAddColumn}
      >
        {t("列を追加")}
      </Button>
      <Textarea
        aria-label={t("表の貼り付け")}
        placeholder={t("ここに貼り付けると、1行目が列の名前になります")}
        value=""
        onChange={() => {}}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          if (text.trim() !== "") onEdit(pasteTableCells(undefined, readCopiedCells(text)));
        }}
      />
    </div>
  );
}
