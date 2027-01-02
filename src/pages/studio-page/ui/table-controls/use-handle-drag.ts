import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { findGap, type TableAxis, type TableGap, type TablePlace } from "./table-layout";

type Drag = { readonly from: number; readonly gap: TableGap | undefined };

type HandleDragInput = {
  readonly onMove: (axis: TableAxis, from: number, to: number) => void;
  /** 動かしているあいだ、「⋮⋮」をそのセルに留める。 */
  readonly onPin: (place?: TablePlace) => void;
};

/** これより動かしたら、押したのではなく、ドラッグとして扱う。 */
const dragDistance = 4;

/**
 * 「⋮⋮」をドラッグして、行と列を並べ替える。
 * 書く欄からフォーカスを移さないよう mousedown を止めており、ブラウザのドラッグは始まらないので、ポインターで動かす。指でも動かせる。
 */
export function useHandleDrag({ onMove, onPin }: HandleDragInput) {
  const [drag, setDrag] = useState<Drag>();
  const startRef = useRef<{ readonly from: number; readonly x: number; readonly y: number }>(
    undefined,
  );
  const wasDraggedRef = useRef(false);
  const isDragging = drag !== undefined;
  const end = () => {
    startRef.current = undefined;
    setDrag(undefined);
    onPin();
  };

  useEffect(() => {
    if (!isDragging) return () => {};
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      startRef.current = undefined;
      setDrag(undefined);
      onPin();
    };
    window.addEventListener("keydown", cancel, true);
    return () => {
      window.removeEventListener("keydown", cancel, true);
    };
  }, [isDragging, onPin]);

  return {
    /** 入る所に引く線。今と同じ所なら出さない。 */
    line: drag?.gap && toTarget(drag, drag.gap) !== drag.from ? drag.gap.line : undefined,
    toHandleProps: (axis: TableAxis, place: TablePlace) => ({
      onClickCapture: (event: MouseEvent) => {
        // ドラッグの終わりにも click が届くが、メニューは開かない。
        if (!wasDraggedRef.current) return;
        wasDraggedRef.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
      onLostPointerCapture: () => {
        if (startRef.current !== undefined) end();
      },
      onPointerDown: ({ button, clientX, clientY, currentTarget, pointerId }: PointerEvent) => {
        wasDraggedRef.current = false;
        // 見出しの行は、表に必要なので動かさない。
        if (button !== 0 || (axis === "row" && place.row === 0)) return;
        startRef.current = { from: place[axis], x: clientX, y: clientY };
        currentTarget.setPointerCapture(pointerId);
      },
      onPointerMove: ({ clientX, clientY, currentTarget }: PointerEvent) => {
        const start = startRef.current;
        const root = currentTarget.closest(".table-controls");
        if (start === undefined || !(root instanceof HTMLElement)) return;
        const distance = Math.hypot(clientX - start.x, clientY - start.y);
        if (!wasDraggedRef.current && distance < dragDistance) return;
        if (!wasDraggedRef.current) onPin(place);
        wasDraggedRef.current = true;
        setDrag({ from: start.from, gap: findGap(root, axis, { x: clientX, y: clientY }) });
      },
      onPointerUp: ({ clientX, clientY, currentTarget }: PointerEvent) => {
        const root = currentTarget.closest(".table-controls");
        const start = startRef.current;
        if (start === undefined) return;
        end();
        if (!wasDraggedRef.current || !(root instanceof HTMLElement)) return;
        // 動かしているあいだに送られていることがあるので、離した所で測り直す。
        const gap = findGap(root, axis, { x: clientX, y: clientY });
        const to = gap === undefined ? start.from : toTarget(start, gap);
        if (to !== start.from) onMove(axis, start.from, to);
      },
    }),
  };
}

/** 動かす行か列が抜ける分、後ろへ動かすときは1つ減らす。 */
function toTarget({ from }: Pick<Drag, "from">, { index }: TableGap): number {
  return index > from ? index - 1 : index;
}
