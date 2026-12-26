import { Menu } from "@mantine/core";
import { ArrowDown, ArrowDownToLine, ArrowUp, ArrowUpToLine, CopyPlus } from "lucide-react";
import type { RowPlace } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";

export type RowOrderActions = {
  /** 空の行を足して、書き始める。 */
  readonly onAdd: (place: RowPlace) => void;
  /** 行を写してすぐ下に足し、名前を書き始める。 */
  readonly onDuplicate: (rowId: string) => void;
  readonly onMove: (rowId: string, place: RowPlace) => void;
};

type TableRowMenuProps = {
  /** 列で並べているあいだは、ファイルの順が画面に出ないので、足すのも動かすのも止める。 */
  readonly isEnabled: boolean;
  readonly nextId: string | undefined;
  readonly number: number;
  readonly order: RowOrderActions;
  readonly previousId: string | undefined;
  readonly rowId: string;
};

/** 行の番号。押すと、行の間に足すか、複製するか、上下へ動かせる。 */
export function TableRowMenu({
  isEnabled,
  nextId,
  number,
  order,
  previousId,
  rowId,
}: TableRowMenuProps) {
  /** 絞り込んでいるときも、画面で隣に見えている行を越えて動かす。 */
  const move = (targetId: string | undefined, side: RowPlace["side"]) => {
    if (targetId !== undefined) order.onMove(rowId, { rowId: targetId, side });
  };
  return (
    <Menu position="bottom-start" shadow="md">
      <Menu.Target>
        <button
          aria-label={t("{0}行目の操作", number)}
          className="table-row-number"
          data-movable={isEnabled}
          type="button"
        >
          {number}
        </button>
      </Menu.Target>
      <Menu.Dropdown>
        {!isEnabled && (
          <Menu.Label>{t("列の並べ替えをやめると、行の追加と移動ができます。")}</Menu.Label>
        )}
        <Menu.Item
          disabled={!isEnabled}
          leftSection={<ArrowUpToLine size={14} />}
          onClick={() => {
            order.onAdd({ rowId, side: "above" });
          }}
        >
          {t("上に行を追加")}
        </Menu.Item>
        <Menu.Item
          disabled={!isEnabled}
          leftSection={<ArrowDownToLine size={14} />}
          onClick={() => {
            order.onAdd({ rowId, side: "below" });
          }}
        >
          {t("下に行を追加")}
        </Menu.Item>
        <Menu.Item
          leftSection={<CopyPlus size={14} />}
          onClick={() => {
            order.onDuplicate(rowId);
          }}
        >
          {t("行を複製")}
        </Menu.Item>
        <Menu.Divider />
        <Menu.Item
          disabled={!isEnabled || previousId === undefined}
          leftSection={<ArrowUp size={14} />}
          onClick={() => {
            move(previousId, "above");
          }}
        >
          {t("上へ")}
        </Menu.Item>
        <Menu.Item
          disabled={!isEnabled || nextId === undefined}
          leftSection={<ArrowDown size={14} />}
          onClick={() => {
            move(nextId, "below");
          }}
        >
          {t("下へ")}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
