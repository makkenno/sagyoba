import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { clearTableCells } from "../../../../entities/table";
import { followCellDrag } from "../table-controls/follow-cell-drag";
import { isSamePlace, type PlaceRange } from "../table-controls/place-range";
import type { toCellLookup } from "./cell-lookup";
import {
  type CellRange,
  followRange,
  toBlock,
  toNeighbor,
  toRange,
  toShownCorners,
} from "./cell-range-places";
import type { GridCellsInput } from "./cell-writing";
import { findNearestCell } from "./nearest-cell";
import type { CellPlace } from "./table-row-view";
import { findCell, type FocusMove, readCell, type useCellFocus } from "./use-cell-focus";

type CellRangeTools = {
  readonly focus: ReturnType<typeof useCellFocus>;
  readonly lookup: ReturnType<typeof toCellLookup>;
};

/** ドラッグや Shift でまとめて選んだセル。フォーカスは、選び始めたセルに置く。 */
export function useCellRange(input: GridCellsInput, { focus, lookup }: CellRangeTools) {
  const { gridRef, onEdit } = input;
  const [range, setRange] = useState<CellRange>();
  const corners = toShownCorners(input, range);
  const clear = () => {
    setRange(undefined);
  };
  useShownHead(gridRef, range && lookup.findCell(range.head));

  return {
    clear,
    corners,
    /** 選んだセルを空にして、選んだままにする。 */
    empty: (rowIds: readonly string[], columnIds: readonly string[]) => {
      onEdit((source) => {
        const next = clearTableCells(rowIds, columnIds)(source);
        setRange((current) => current && followRange(current, source, next));
        return next;
      });
    },
    /** ほかのセルに移ったら、選ぶのをやめる。 */
    leave: (place: CellPlace | undefined) => {
      const anchor = range?.anchor;
      if (place?.rowId !== anchor?.rowId || place?.columnId !== anchor?.columnId) clear();
    },
    readBlock: (place: CellPlace) => toBlock(input, corners, place),
    /** 選ぶ範囲を、1行か1列、広げるか縮める。 */
    stretch: (place: CellPlace, move: FocusMove) => {
      const head = corners === undefined ? place : (range?.head ?? place);
      setRange({ anchor: place, head: toNeighbor(input, head, move) });
    },
    ...usePressedCells(gridRef, {
      onPress: clear,
      /** 書き終えて行の名前が変わると ID も変わるので、変わった後の表で決める。 */
      onSelect: (places) => {
        focus.hold(places.anchor);
        onEdit((source) => {
          setRange(toRange(source, places));
          return source;
        });
      },
      onShow: ({ anchor, head }) => {
        const start = findShownPlace(gridRef, lookup, anchor);
        const end = findShownPlace(gridRef, lookup, head);
        if (start !== undefined && end !== undefined) setRange({ anchor: start, head: end });
      },
    }),
  };
}

function findShownPlace(
  gridRef: GridCellsInput["gridRef"],
  lookup: CellRangeTools["lookup"],
  place: PlaceRange["anchor"],
): CellPlace | undefined {
  const cell = findCell(gridRef.current, place);
  return cell && lookup.findPlace(cell);
}

/** 選び終わりのセルを、見える所に保つ。 */
function useShownHead(gridRef: GridCellsInput["gridRef"], head: PlaceRange["head"] | undefined) {
  const { column, row } = head ?? {};
  useLayoutEffect(() => {
    if (column === undefined || row === undefined) return;
    const cell = findCell(gridRef.current, { column, row });
    cell?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [column, gridRef, row]);
}

type PressActions = {
  /** 選び直すとき。 */
  readonly onPress: () => void;
  readonly onSelect: (places: PlaceRange) => void;
  readonly onShow: (places: PlaceRange) => void;
};

/** セルを押してから離すまで。 */
function usePressedCells(gridRef: GridCellsInput["gridRef"], actions: PressActions) {
  const wasSelectingRef = useRef(false);
  return {
    press: (event: MouseEvent<HTMLElement>) => {
      wasSelectingRef.current = false;
      const grid = gridRef.current;
      const pressed = findPressed(event);
      if (pressed === undefined || grid === null) return;
      const anchor = event.shiftKey ? findAnchor(grid) : undefined;
      const isStretching = anchor !== undefined && !isSamePlace(anchor, pressed);
      // フォーカスを、選び始めたセルから移さない。
      if (isStretching) event.preventDefault();
      else actions.onPress();
      followCellDrag({
        anchor: isStretching ? anchor : pressed,
        findPlace: (moved) => findNearestCell(grid, moved),
        head: isStretching ? pressed : undefined,
        onSelect: (places) => {
          wasSelectingRef.current = true;
          actions.onSelect(places);
        },
        onShow: actions.onShow,
        root: grid,
      });
    },
    /** まとめて選んだ後にも click が届くが、セルは書き始めない。 */
    wasSelecting: () => wasSelectingRef.current,
  };
}

/** 押したセル。リンクやボタンは、そのまま押せるようにする。 */
function findPressed({ button, target }: MouseEvent) {
  const isControl = target instanceof Element && target.closest("a, button") !== null;
  return button !== 0 || isControl ? undefined : readCell(target);
}

/** 選び始めたセルか、書いているセル。 */
function findAnchor(grid: HTMLElement) {
  const { activeElement } = document;
  return activeElement !== null && grid.contains(activeElement)
    ? readCell(activeElement)
    : undefined;
}
