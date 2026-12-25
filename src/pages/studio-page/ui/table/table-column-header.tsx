import { Button, Popover, Switch } from "@mantine/core";
import { ArrowDown, ArrowDownAZ, ArrowDownZA, ArrowUp, Funnel, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import type { TableColumn } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../common/title-input";
import { ColumnFilter } from "./column-filter";
import type { TableSort } from "./table-rows";

export type ColumnActions = {
  readonly onFilter: (columnId: string, values: ReadonlySet<string>) => void;
  readonly onRemove: (columnId: string) => void;
  readonly onRename: (columnId: string, name: string) => void;
  readonly onSort: (sort: TableSort | undefined) => void;
  readonly onTint: (columnName: string, isTinted: boolean) => void;
};

type TableColumnHeaderProps = {
  readonly actions: ColumnActions;
  readonly column: TableColumn;
  /** 絞り込みに選んだ値。 */
  readonly filter: ReadonlySet<string> | undefined;
  readonly isTinted: boolean;
  /** この列で並べているときの向き。 */
  readonly sort: TableSort | undefined;
  readonly values: readonly string[];
};

/** 列の名前。押すと、並べ替え、絞り込み、色、名前の変更、削除を選べる。 */
export function TableColumnHeader(props: TableColumnHeaderProps) {
  const { column, filter, sort } = props;
  const [isOpen, setIsOpen] = useState(false);
  const isDescending = sort?.isDescending;
  const SortIcon = isDescending === true ? ArrowDown : ArrowUp;
  return (
    <th
      aria-sort={toAriaSort(isDescending)}
      aria-label={column.name}
      className="table-column-header"
      scope="col"
    >
      <Popover
        opened={isOpen}
        position="bottom-start"
        shadow="md"
        trapFocus
        width={240}
        onChange={setIsOpen}
      >
        <Popover.Target>
          <button
            aria-label={t("列「{0}」の操作", column.name)}
            type="button"
            onClick={() => {
              setIsOpen(!isOpen);
            }}
          >
            <span>{column.name}</span>
            {sort !== undefined && <SortIcon aria-hidden="true" size={14} />}
            {filter !== undefined && <Funnel aria-hidden="true" size={13} />}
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
    </th>
  );
}

const look = { color: "gray", fullWidth: true, justify: "start", size: "compact-sm" } as const;

/** もう一度押すと、ファイルの順に戻す。 */
function SortButtons({
  onSort,
  sort,
}: Pick<TableColumnHeaderProps, "sort"> & {
  readonly onSort: (isDescending: boolean | undefined) => void;
}) {
  return [false, true].map((isDescending) => {
    const isPressed = sort?.isDescending === isDescending;
    const Icon = isDescending ? ArrowDownZA : ArrowDownAZ;
    return (
      <Button
        {...look}
        key={String(isDescending)}
        aria-pressed={isPressed}
        leftSection={<Icon size={14} />}
        variant={isPressed ? "light" : "subtle"}
        onClick={() => {
          onSort(isPressed ? undefined : isDescending);
        }}
      >
        {isDescending ? t("降順で並べる") : t("昇順で並べる")}
      </Button>
    );
  });
}

function ColumnMenu({
  actions,
  column: { id, name },
  filter,
  isTinted,
  onClose,
  sort,
  values,
}: TableColumnHeaderProps & { readonly onClose: () => void }) {
  const [isRenaming, setIsRenaming] = useState(false);
  if (isRenaming) {
    return (
      <TitleInput
        label={t("列の名前")}
        title={name}
        onClose={onClose}
        onRename={(next) => {
          actions.onRename(id, next);
        }}
      />
    );
  }
  return (
    <>
      <SortButtons
        sort={sort}
        onSort={(isDescending) => {
          actions.onSort(isDescending === undefined ? undefined : { columnId: id, isDescending });
          onClose();
        }}
      />
      <Switch
        checked={isTinted}
        className="table-column-tint"
        label={t("値に色を付ける")}
        size="xs"
        onChange={(event) => {
          actions.onTint(name, event.currentTarget.checked);
        }}
      />
      <ColumnFilter
        filter={filter}
        values={values}
        onChange={(next) => {
          actions.onFilter(id, next);
        }}
      />
      <Button
        {...look}
        leftSection={<Pencil size={14} />}
        variant="subtle"
        onClick={() => {
          setIsRenaming(true);
        }}
      >
        {t("名前を変える")}
      </Button>
      <Button
        {...look}
        color="red"
        leftSection={<Trash2 size={14} />}
        variant="subtle"
        onClick={() => {
          onClose();
          actions.onRemove(id);
        }}
      >
        {t("列を削除")}
      </Button>
    </>
  );
}

function toAriaSort(isDescending: boolean | undefined) {
  if (isDescending === undefined) return "none";
  return isDescending ? "descending" : "ascending";
}
