import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import { MessageSquarePlus, PanelRightOpen } from "lucide-react";
import { use, useRef, useState, type MouseEvent } from "react";
import type { TableRow } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { CardPinsContext, CommentOnElementContext } from "../comments/start-comment-context";
import { Grip } from "../table-controls/table-pills";
import { TableRowMenuItems, type RowMenuActions } from "./table-row-menu";
import type { RowDrag } from "./use-row-drag";
import type { RowSelection, SelectMode } from "./use-row-selection";

type TableRowHeaderProps = {
  readonly drag: RowDrag;
  readonly menu: RowMenuActions;
  readonly row: TableRow;
};

/** 行の左の見出し。「⋮⋮」を押すか、右クリックするとメニューが開き、ドラッグすると行が動く。 */
export function TableRowHeader({ drag, menu, row }: TableRowHeaderProps) {
  const { cells, id, number } = row;
  const [isOpen, setIsOpen] = useState(false);
  const handleRef = useRef<HTMLButtonElement>(null);
  const name = cells[0] === "" ? t("{0}行目", number) : cells[0];
  const { selection } = menu;
  const openMenu = () => {
    selection.selectForMenu(id);
    setIsOpen(true);
  };
  return (
    <th
      className="table-row-header"
      scope="row"
      onContextMenu={(event) => {
        event.preventDefault();
        openMenu();
      }}
      {...drag.toHeaderProps(id, name)}
    >
      <Menu
        opened={isOpen}
        position="bottom-start"
        returnFocus={false}
        shadow="md"
        // 選択が外れた後の中身を、閉じる動きの間に見せない。
        transitionProps={{ duration: 0 }}
        onChange={(isOpening) => {
          // 開くのは下の onClick に任せる。Shift や ⌘ を押していれば、開かずに選ぶ。
          if (isOpening) return;
          setIsOpen(false);
          // 続けて動かせるよう、「⋮⋮」へ戻す。足した行を書き始めるときは、その後に入力欄へ移る。
          handleRef.current?.focus();
        }}
      >
        <Menu.Target>
          <button
            ref={handleRef}
            aria-label={t("{0}行目の操作", number)}
            aria-pressed={selection.ids.has(id)}
            className="table-row-handle"
            data-movable={drag.isEnabled}
            type="button"
            onClick={(event) => {
              // Safari は、押したボタンにフォーカスを移さない。
              event.currentTarget.focus();
              const mode = toSelectMode(event, selection);
              if (mode === undefined) openMenu();
              else selection.select(id, mode);
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape" && !isOpen) selection.clear();
            }}
          >
            <Grip kind="row" />
          </button>
        </Menu.Target>
        <Menu.Dropdown>
          <TableRowMenuItems {...menu} />
        </Menu.Dropdown>
      </Menu>
      <RowButtons name={name} row={row} onOpen={menu.onOpen} />
    </th>
  );
}

/** 行を開くボタンと、コメントの印。印がなければ、コメントを付けるボタン。 */
function RowButtons({
  name,
  onOpen,
  row: { id, writtenName },
}: Pick<TableRowHeaderProps, "row"> & Pick<RowMenuActions, "onOpen"> & { readonly name: string }) {
  const pins = use(CardPinsContext)?.(id);
  const startComment = use(CommentOnElementContext);
  return (
    <>
      <Tooltip label={t("行を開く")}>
        <ActionIcon
          aria-label={t("「{0}」を開く", name)}
          className="table-row-button"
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
      {pins !== undefined && <span className="table-row-pins">{pins}</span>}
      {/* コメントは1列目の値で行を指すので、値のない行には付けられない。 */}
      {pins === undefined && startComment !== undefined && writtenName !== "" && (
        <Tooltip label={t("コメント")}>
          <ActionIcon
            aria-label={t("「{0}」にコメントする", name)}
            className="table-row-button"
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
    </>
  );
}

/** Shift で範囲を、⌘ か Ctrl で1行ずつ選ぶ。メニューを開くときは undefined。 */
function toSelectMode(
  { ctrlKey, metaKey, shiftKey }: MouseEvent,
  { ids }: RowSelection,
): SelectMode | undefined {
  if (shiftKey) return "range";
  // 指で押す画面では、Shift も ⌘ も押せないので、1行選んだ後は、押すたびに選び足す。
  const isTouch = globalThis.matchMedia("(hover: none)").matches;
  return ctrlKey || metaKey || (isTouch && ids.size > 0) ? "toggle" : undefined;
}
