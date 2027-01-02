import { useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { findNearestPlace, readLayout, type TableLayout, type TablePlace } from "./table-layout";

/** 「⋮⋮」を出すセルの場所。マウスを乗せたセルに出し、指で使う画面では、書いているセルに出す。 */
export function useTableLayout(editing: TablePlace | undefined) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<TablePlace>();
  /** メニューを開いているセル。マウスが離れても、書く欄が閉じても、動かさない。 */
  const [pinned, setPinned] = useState<TablePlace>();
  const [layout, setLayout] = useState<TableLayout>();
  const place = pinned ?? hovered ?? (isTouchScreen() ? editing : undefined);

  const measure = () => {
    const root = rootRef.current;
    const next = root === null || place === undefined ? undefined : readLayout(root, place);
    setLayout((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  };

  // 書くとセルの大きさが変わるので、描くたびに測り直す。
  useLayoutEffect(measure);

  return {
    layout,
    rootProps: {
      ref: rootRef,
      onPointerLeave: () => {
        setHovered(undefined);
      },
      onPointerMove: ({ clientX, clientY, currentTarget, pointerType }: PointerEvent) => {
        if (pointerType === "touch" || !(currentTarget instanceof HTMLElement)) return;
        const next = findNearestPlace(currentTarget, clientX, clientY);
        setHovered((current) =>
          current?.row === next.row && current.column === next.column ? current : next,
        );
      },
      onScrollCapture: measure,
    },
    setPinned,
  };
}
