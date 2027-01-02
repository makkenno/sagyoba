import type { EditorView } from "@codemirror/view";
import { Menu } from "@mantine/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRight,
  ArrowRightToLine,
  ArrowUp,
  ArrowUpToLine,
  Check,
  CopyPlus,
  Trash2,
} from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import { type NoteTablePlace, toRun } from "./note-table-actions";
import {
  addColumn,
  addRow,
  alignColumn,
  duplicateColumn,
  duplicateRow,
  readColumn,
  readRowCount,
  removeColumn,
  removeRow,
} from "./table-commands";
import { moveColumn, moveRow } from "./table-moves";

/** 行の「⋮⋮」のメニュー。見出しの行は、表に必要なので、動かすことも、消すこともできない。 */
export function NoteRowMenu({ dom, readView, row }: NoteTablePlace & { readonly row: number }) {
  const run = toRun({ dom, readView });
  const addAt = (place: number) => () => {
    run((view, position) => {
      addRow(view, position, { column: 0, row: place });
    });
  };
  const addBelow = (
    <Menu.Item leftSection={<ArrowDownToLine size={14} />} onClick={addAt(row + 1)}>
      {t("下に行を追加")}
    </Menu.Item>
  );
  if (row === 0) return addBelow;
  return (
    <>
      <Menu.Item leftSection={<ArrowUpToLine size={14} />} onClick={addAt(row)}>
        {t("上に行を追加")}
      </Menu.Item>
      {addBelow}
      <RowMoveItems dom={dom} readView={readView} row={row} />
      <Menu.Item
        leftSection={<CopyPlus size={14} />}
        onClick={() => {
          run((view, position) => {
            duplicateRow(view, position, row);
          });
        }}
      >
        {t("行を複製")}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item
        color="red"
        leftSection={<Trash2 size={14} />}
        onClick={() => {
          run((view, position) => {
            removeRow(view, position, row);
          });
        }}
      >
        {t("行を削除")}
      </Menu.Item>
    </>
  );
}

/** ドラッグを使いにくい長い表やキーボードでも、行を動かせるようにする。 */
function RowMoveItems({ dom, readView, row }: NoteTablePlace & { readonly row: number }) {
  const view = readView();
  const count = view === undefined ? 0 : readRowCount(view, view.posAtDOM(dom));
  const moveTo = (to: number) => () => {
    toRun({ dom, readView })((shown, position) => {
      moveRow(shown, position, { from: row, to }, { column: 0, row: to });
    });
  };
  return (
    <>
      <Menu.Item disabled={row < 2} leftSection={<ArrowUp size={14} />} onClick={moveTo(row - 1)}>
        {t("上へ")}
      </Menu.Item>
      <Menu.Item
        disabled={row >= count - 1}
        leftSection={<ArrowDown size={14} />}
        onClick={moveTo(row + 1)}
      >
        {t("下へ")}
      </Menu.Item>
    </>
  );
}

function ColumnMoveItems({
  column,
  columnCount,
  dom,
  readView,
}: NoteTablePlace & { readonly column: number; readonly columnCount: number }) {
  const moveTo = (to: number) => () => {
    toRun({ dom, readView })((view, position) => {
      moveColumn(view, position, { from: column, to }, { column: to, row: 0 });
    });
  };
  return (
    <>
      <Menu.Item
        disabled={column === 0}
        leftSection={<ArrowLeft size={14} />}
        onClick={moveTo(column - 1)}
      >
        {t("左へ")}
      </Menu.Item>
      <Menu.Item
        disabled={column >= columnCount - 1}
        leftSection={<ArrowRight size={14} />}
        onClick={moveTo(column + 1)}
      >
        {t("右へ")}
      </Menu.Item>
    </>
  );
}

const aligns = [
  { Icon: AlignLeft, align: "left", label: t("左寄せ") },
  { Icon: AlignCenter, align: "center", label: t("中央寄せ") },
  { Icon: AlignRight, align: "right", label: t("右寄せ") },
] as const;

type NoteColumnMenuProps = NoteTablePlace & { readonly column: number };

/** 列の「⋮⋮」のメニュー。 */
export function NoteColumnMenu({ column, dom, readView }: NoteColumnMenuProps) {
  const run = toRun({ dom, readView });
  const { align: current, columnCount } = readShownColumn(readView(), dom, column);
  return (
    <>
      <Menu.Item
        leftSection={<ArrowLeftToLine size={14} />}
        onClick={() => {
          run((view, position) => {
            addColumn(view, position, column);
          });
        }}
      >
        {t("左に列を追加")}
      </Menu.Item>
      <Menu.Item
        leftSection={<ArrowRightToLine size={14} />}
        onClick={() => {
          run((view, position) => {
            addColumn(view, position, column + 1);
          });
        }}
      >
        {t("右に列を追加")}
      </Menu.Item>
      <ColumnMoveItems column={column} columnCount={columnCount} dom={dom} readView={readView} />
      <Menu.Item
        leftSection={<CopyPlus size={14} />}
        onClick={() => {
          run((view, position) => {
            duplicateColumn(view, position, column);
          });
        }}
      >
        {t("列を複製")}
      </Menu.Item>
      <Menu.Divider />
      {aligns.map(({ Icon, align, label }) => (
        <Menu.Item
          key={align}
          aria-current={current === align}
          leftSection={<Icon size={14} />}
          rightSection={current === align && <Check size={14} />}
          onClick={() => {
            run((view, position) => {
              alignColumn(view, position, column, align);
            });
          }}
        >
          {label}
        </Menu.Item>
      ))}
      <Menu.Divider />
      <Menu.Item
        color="red"
        disabled={columnCount < 2}
        leftSection={<Trash2 size={14} />}
        onClick={() => {
          run((view, position) => {
            removeColumn(view, position, column);
          });
        }}
      >
        {t("列を削除")}
      </Menu.Item>
    </>
  );
}

function readShownColumn(view: EditorView | undefined, dom: HTMLElement, column: number) {
  return view === undefined
    ? { align: undefined, columnCount: 0 }
    : readColumn(view, view.posAtDOM(dom), column);
}
