import { ActionIcon, Tooltip } from "@mantine/core";
import { MessageSquarePlus, PanelRightOpen } from "lucide-react";
import { use } from "react";
import type { TableRow } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CardPinsContext, CommentOnElementContext } from "../comments/start-comment-context";
import { TableRowMenu, type RowOrderActions } from "./table-row-menu";
import type { RowDrag } from "./use-row-drag";

type TableRowHeaderProps = {
  readonly drag: RowDrag;
  /** 画面で、すぐ下にある行。 */
  readonly nextId: string | undefined;
  readonly onOpen: (rowId: string) => void;
  readonly order: RowOrderActions;
  /** 画面で、すぐ上にある行。 */
  readonly previousId: string | undefined;
  readonly row: TableRow;
};

/** 行の左の見出し。番号を押すとメニューが開き、ドラッグすると行が動く。 */
export function TableRowHeader({
  drag,
  nextId,
  onOpen,
  order,
  previousId,
  row: { cells, id, number, writtenName },
}: TableRowHeaderProps) {
  const pins = use(CardPinsContext)?.(id);
  const startComment = use(CommentOnElementContext);
  const name = cells[0] === "" ? t("{0}行目", number) : cells[0];
  return (
    <th className="table-row-header" scope="row" {...drag.toHeaderProps(id, name)}>
      <TableRowMenu
        isEnabled={drag.isEnabled}
        nextId={nextId}
        number={number}
        order={order}
        previousId={previousId}
        rowId={id}
      />
      {pins !== undefined && <span className="table-row-pins">{pins}</span>}
      <span className="table-row-buttons">
        <Tooltip label={t("行を開く")}>
          <ActionIcon
            aria-label={t("「{0}」を開く", name)}
            color="gray"
            size="sm"
            variant="subtle"
            onClick={() => {
              onOpen(id);
            }}
          >
            <PanelRightOpen size={14} />
          </ActionIcon>
        </Tooltip>
        {/* コメントは1列目の値で行を指すので、値のない行には付けられない。 */}
        {startComment !== undefined && writtenName !== "" && (
          <Tooltip label={t("コメント")}>
            <ActionIcon
              aria-label={t("「{0}」にコメントする", name)}
              color="gray"
              size="sm"
              variant="subtle"
              onClick={() => {
                startComment(id);
              }}
            >
              <MessageSquarePlus size={14} />
            </ActionIcon>
          </Tooltip>
        )}
      </span>
    </th>
  );
}
