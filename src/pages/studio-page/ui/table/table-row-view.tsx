import { Checkbox } from "@mantine/core";
import { readChecked, type Table, type TableRow } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { CommentLink } from "../comments/comment-link";
import type { Corners } from "../table-controls/place-range";
import { toCellParts } from "./cell-links";
import { CellInput, type NextCell } from "./cell-input";
import { TableRowHeader } from "./table-row-header";
import type { RowMenuActions } from "./table-row-menu";
import type { RowDrag } from "./use-row-drag";

/** 1つのセルを指す。 */
export type CellPlace = {
  readonly columnId: string;
  /** 足したばかりの列の、仮の名前か。すぐ書き換えられるよう、全部を選ぶ。 */
  readonly isNew?: boolean;
  readonly rowId: string;
};

/** 列の名前を指すときの、行の ID。行の ID には必ず # が入るので、重ならない。 */
export const headerRowId = "header";

export type RowActions = {
  readonly onCheck: (place: CellPlace, isChecked: boolean) => void;
  readonly onCommit: (place: CellPlace, text: string, next: NextCell | undefined) => void;
  readonly onPasteCells: (place: CellPlace, cells: readonly (readonly string[])[]) => void;
};

type TableRowViewProps = {
  readonly actions: RowActions;
  /** 列ごとの、入力の候補。 */
  readonly candidates: readonly (readonly string[])[];
  /** チェックボックスで出す列の ID。 */
  readonly checkboxes: ReadonlySet<string>;
  readonly columns: Table["columns"];
  readonly drag: RowDrag;
  /** この行で書いている列。 */
  readonly editingColumnId: string | undefined;
  readonly isOpen: boolean;
  readonly menu: RowMenuActions;
  /** この行を含めて、まとめて選んだセルの端。 */
  readonly range: Corners | undefined;
  readonly row: TableRow;
  /** Tab キーで表に入ったときに、フォーカスを受けるセルの列。ほかの行にあれば undefined。 */
  readonly tabColumn: number | undefined;
  /** 列ごとの、値の色。色を付けない列では undefined。 */
  readonly tints: readonly (ReadonlyMap<string, number> | undefined)[];
};

/** 表の1行。左に、メニューを開く「⋮⋮」とコメントの印を置く。 */
export function TableRowView({
  actions,
  candidates,
  checkboxes,
  columns,
  drag,
  editingColumnId,
  isOpen,
  menu,
  range,
  row,
  tabColumn,
  tints,
}: TableRowViewProps) {
  const { cells, id, number } = row;
  return (
    <tr
      aria-selected={menu.selection.ids.has(id)}
      className="table-row"
      data-card-id={id}
      data-dragged={drag.draggedIds.has(id)}
      data-drop-side={drag.toDropSide(id)}
      data-open={isOpen}
    >
      <TableRowHeader drag={drag} menu={menu} row={row} />
      {columns.map(({ id: columnId, name }, index) => {
        const place = { columnId, rowId: id };
        const isEditing = editingColumnId === columnId;
        const isChecked = checkboxes.has(columnId) ? readChecked(cells[index]) : undefined;
        const label = t("{0}行目の「{1}」", number, name);
        return (
          <td
            key={columnId}
            className="table-cell"
            data-cell-column={index}
            data-cell-row={number}
            data-checkbox={isChecked !== undefined}
            data-editing={isEditing}
            data-in-range={range !== undefined && range.left <= index && index <= range.right}
            tabIndex={tabColumn === index ? 0 : -1}
          >
            {isEditing ? (
              <CellInput
                candidates={candidates[index]}
                label={label}
                text={cells[index]}
                onCommit={(text, next) => {
                  actions.onCommit(place, text, next);
                }}
                onPasteCells={(copied) => {
                  actions.onPasteCells(place, copied);
                }}
              />
            ) : (
              <CellValue
                isChecked={isChecked}
                label={label}
                text={cells[index]}
                tint={tints[index]?.get(cells[index])}
                onCheck={(next) => {
                  actions.onCheck(place, next);
                }}
              />
            )}
          </td>
        );
      })}
    </tr>
  );
}

function CellValue({
  isChecked,
  label,
  onCheck,
  text,
  tint,
}: {
  /** チェックボックスで出さないセルでは undefined。 */
  readonly isChecked: boolean | undefined;
  readonly label: string;
  readonly onCheck: (isChecked: boolean) => void;
  readonly text: string;
  readonly tint: number | undefined;
}) {
  if (isChecked !== undefined) {
    return (
      <Checkbox
        aria-label={label}
        checked={isChecked}
        className="table-cell-checkbox"
        size="xs"
        tabIndex={-1}
        onChange={(event) => {
          onCheck(event.currentTarget.checked);
        }}
      />
    );
  }
  return (
    <span className="table-cell-text" data-tint={tint}>
      {toCellParts(text).map(({ href, start, text: shown }) =>
        href === undefined ? (
          shown
        ) : (
          <CommentLink key={start} href={href}>
            {shown}
          </CommentLink>
        ),
      )}
    </span>
  );
}
