import { Popover } from "@mantine/core";
import { ArrowDown, ArrowUp, Funnel } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { ColumnDrag } from "../../../../shared/lib/pointer";
import { Grip } from "../table-controls/table-pills";
import { CellInput, type NextCell } from "./cell-input";
import { ColumnMenu, type ColumnMenuProps } from "./table-column-menu";

export type HeaderActions = {
  readonly onCommit: (columnId: string, name: string, next: NextCell | undefined) => void;
  /** 列の名前を書き始める。 */
  readonly onWrite: (columnId: string) => void;
};

type TableColumnHeaderProps = Omit<ColumnMenuProps, "onClose"> & {
  readonly drag: ColumnDrag;
  readonly headerActions: HeaderActions;
  /** 名前を書いているか。new は、足したばかりの仮の名前。 */
  readonly writing: "new" | "old" | undefined;
};

/** 列の名前。押すと書ける。上の「⋮⋮」か、並べ替えと絞り込みの印を押すと、メニューが開く。 */
export function TableColumnHeader(props: TableColumnHeaderProps) {
  const { column, columnCount, drag, filter, headerActions, index, sort, writing } = props;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <th
      aria-sort={toAriaSort(sort?.isDescending)}
      aria-label={column.name}
      className="table-column-header"
      data-column-index={index}
      data-dragged={drag.draggedIndex === index}
      data-drop-side={drag.toDropSide(index, columnCount)}
      data-editing={writing !== undefined}
      scope="col"
      {...drag.toHeaderProps(index, column.name)}
    >
      <Popover
        opened={isOpen}
        position="bottom"
        shadow="md"
        transitionProps={{ duration: 0 }}
        trapFocus
        width={240}
        onChange={setIsOpen}
      >
        <Popover.Target>
          <button
            aria-label={t("列「{0}」の操作", column.name)}
            className="table-column-handle"
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <Grip kind="column" />
          </button>
        </Popover.Target>
        <Popover.Dropdown className="table-column-menu">
          <ColumnMenu
            {...props}
            onClose={() => {
              setIsOpen(false);
            }}
          />
        </Popover.Dropdown>
      </Popover>
      <ColumnName column={column} headerActions={headerActions} index={index} writing={writing} />
      {(sort !== undefined || filter !== undefined) && (
        <button
          aria-label={t("列「{0}」の並べ替えと絞り込み", column.name)}
          className="table-column-state"
          type="button"
          onClick={() => {
            setIsOpen(true);
          }}
        >
          <ColumnState isDescending={sort?.isDescending} isFiltered={filter !== undefined} />
        </button>
      )}
    </th>
  );
}

function ColumnName({
  column: { id, name },
  headerActions,
  index,
  writing,
}: Pick<TableColumnHeaderProps, "column" | "headerActions" | "index" | "writing">) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const isWriting = writing !== undefined;
  const wasWritingRef = useRef(isWriting);

  // 書き終えて、フォーカスの行き先がなければ、名前に戻す。
  useEffect(() => {
    const wasWriting = wasWritingRef.current;
    wasWritingRef.current = isWriting;
    if (wasWriting && !isWriting && document.activeElement === document.body)
      buttonRef.current?.focus();
  }, [isWriting]);

  return isWriting ? (
    <CellInput
      candidates={[]}
      isAllSelected={writing === "new"}
      label={t("{0}列目の名前", index + 1)}
      text={name}
      onCommit={(next, move) => {
        headerActions.onCommit(id, next, move);
      }}
    />
  ) : (
    <button
      ref={buttonRef}
      className="table-column-name"
      title={t("名前を変える")}
      type="button"
      onClick={() => {
        headerActions.onWrite(id);
      }}
    >
      {name}
    </button>
  );
}

function ColumnState({
  isDescending,
  isFiltered,
}: {
  readonly isDescending: boolean | undefined;
  readonly isFiltered: boolean;
}) {
  const SortIcon = isDescending === true ? ArrowDown : ArrowUp;
  return (
    <>
      {isDescending !== undefined && <SortIcon aria-hidden="true" size={14} />}
      {isFiltered && <Funnel aria-hidden="true" size={13} />}
    </>
  );
}

function toAriaSort(isDescending: boolean | undefined) {
  if (isDescending === undefined) return "none";
  return isDescending ? "descending" : "ascending";
}
