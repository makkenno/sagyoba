import type { EditorView } from "@codemirror/view";
import { Menu } from "@mantine/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowLeftToLine,
  ArrowRightToLine,
  ArrowUpToLine,
  Check,
  CopyPlus,
  Trash2,
} from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import {
  addColumn,
  addRow,
  alignColumn,
  duplicateColumn,
  duplicateRow,
  readColumn,
  removeColumn,
  removeRow,
} from "./table-commands";

type RunCommand = (command: (view: EditorView, position: number) => void) => void;

/** 行の「⋮⋮」のメニュー。見出しの行は、表に必要なので、消せない。 */
export function NoteRowMenu({ row, run }: { readonly row: number; readonly run: RunCommand }) {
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

const aligns = [
  { Icon: AlignLeft, align: "left", label: t("左寄せ") },
  { Icon: AlignCenter, align: "center", label: t("中央寄せ") },
  { Icon: AlignRight, align: "right", label: t("右寄せ") },
] as const;

type NoteColumnMenuProps = {
  readonly column: number;
  readonly dom: HTMLElement;
  readonly readView: () => EditorView | undefined;
};

/** 列の「⋮⋮」のメニュー。 */
export function NoteColumnMenu({ column, dom, readView }: NoteColumnMenuProps) {
  const run: RunCommand = (command) => {
    const view = readView();
    if (view !== undefined) command(view, view.posAtDOM(dom));
  };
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
