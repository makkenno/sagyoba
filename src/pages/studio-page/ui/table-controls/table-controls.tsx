import { Menu } from "@mantine/core";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { t } from "../../../../shared/lib/i18n";
import type { TableLayout, TablePlace } from "./table-layout";
import { Grip, PlusBar } from "./table-pills";
import { useHandleDrag } from "./use-handle-drag";
import { useTableLayout } from "./use-table-layout";
import "./table-controls.css";

type TableControlsProps = {
  /** 中に table を1つ置く。 */
  readonly children: ReactNode;
  /** 列の「⋮⋮」のメニューの中身。 */
  readonly renderColumnMenu: (column: number) => ReactNode;
  /** 書いているセル。 */
  readonly editing: TablePlace | undefined;
  readonly onAddColumn: () => void;
  readonly onAddRow: () => void;
  /** to は、動かした後の番号。 */
  readonly onMoveColumn: (from: number, to: number) => void;
  readonly onMoveRow: (from: number, to: number) => void;
  /** 行の「⋮⋮」のメニューの中身。見出しの行は 0。 */
  readonly renderRowMenu: (row: number) => ReactNode;
};

/** 表の端に、行と列を足す「＋」と、メニューを開く「⋮⋮」を出す。表の中身は動かさない。 */
export function TableControls({
  children,
  renderColumnMenu,
  editing,
  onAddColumn,
  onAddRow,
  onMoveColumn,
  onMoveRow,
  renderRowMenu,
}: TableControlsProps) {
  const { layout, rootProps, setPinned } = useTableLayout(editing);
  const drag = useHandleDrag({
    onMove: (axis, from, to) => {
      if (axis === "row") onMoveRow(from, to);
      else onMoveColumn(from, to);
    },
    onPin: setPinned,
  });
  return (
    <div className="table-controls" {...rootProps}>
      {/* 表の外の「＋」と「⋮⋮」へ動かすあいだも、マウスが離れたことにしない。 */}
      <div className="table-controls-area" />
      {children}
      {layout !== undefined && (
        <>
          <Handle
            drag={drag}
            kind="row"
            layout={layout}
            menu={renderRowMenu(layout.row)}
            onPin={setPinned}
          />
          <Handle
            drag={drag}
            kind="column"
            layout={layout}
            menu={renderColumnMenu(layout.column)}
            onPin={setPinned}
          />
          <AddButton
            isNear={layout.isLastRow}
            kind="row"
            label={t("行を追加")}
            style={{
              left: layout.table.left,
              top: layout.table.top + layout.table.height,
              width: layout.table.width,
            }}
            onAdd={onAddRow}
          />
          <AddButton
            isNear={layout.isLastColumn}
            kind="column"
            label={t("列を追加")}
            style={{
              height: layout.table.height,
              left: layout.table.left + layout.table.width,
              top: layout.table.top,
            }}
            onAdd={onAddColumn}
          />
        </>
      )}
      {drag.line !== undefined && <div className="table-controls-drop" style={drag.line} />}
    </div>
  );
}

/** 書く欄からフォーカスを移さない。移ると、書いているセルが閉じて、押す前にボタンが消える。 */
function keepFocus(event: MouseEvent): void {
  event.preventDefault();
}

type HandleProps = {
  readonly drag: ReturnType<typeof useHandleDrag>;
  readonly kind: "column" | "row";
  readonly layout: TableLayout;
  readonly menu: ReactNode;
  readonly onPin: (place: TablePlace | undefined) => void;
};

function Handle({ drag, kind, layout, menu, onPin }: HandleProps) {
  const { cell, column, row, table } = layout;
  const isRow = kind === "row";
  const style = isRow
    ? { height: cell.height, left: table.left, top: cell.top }
    : { left: cell.left, top: table.top, width: cell.width };
  return (
    <Menu
      position={isRow ? "right-start" : "bottom"}
      returnFocus={false}
      shadow="md"
      transitionProps={{ duration: 0 }}
      onChange={(isOpen) => {
        onPin(isOpen ? { column, row } : undefined);
      }}
    >
      <Menu.Target>
        <button
          aria-label={toHandleLabel(kind, layout)}
          className="table-controls-handle"
          data-kind={kind}
          style={style}
          type="button"
          onMouseDown={keepFocus}
          {...drag.toHandleProps(kind, { column, row })}
        >
          <Grip kind={kind} />
        </button>
      </Menu.Target>
      <Menu.Dropdown>{menu}</Menu.Dropdown>
    </Menu>
  );
}

function toHandleLabel(kind: HandleProps["kind"], { column, row }: TableLayout): string {
  if (kind === "column") return t("{0}列目の操作", column + 1);
  return row === 0 ? t("見出しの行の操作") : t("{0}行目の操作", row);
}

type AddButtonProps = {
  /** 端の行か列にマウスがあるか。 */
  readonly isNear: boolean;
  readonly kind: "column" | "row";
  readonly label: string;
  readonly onAdd: () => void;
  readonly style: CSSProperties;
};

function AddButton({ isNear, kind, label, onAdd, style }: AddButtonProps) {
  return (
    <button
      aria-label={label}
      className="table-controls-add"
      data-kind={kind}
      data-near={isNear}
      style={style}
      title={label}
      type="button"
      onClick={onAdd}
      onMouseDown={keepFocus}
    >
      <PlusBar kind={kind} />
    </button>
  );
}
