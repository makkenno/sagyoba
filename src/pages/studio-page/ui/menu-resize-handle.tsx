import { useRef, type PointerEvent } from "react";
import { t } from "../../../shared/lib/i18n";
import { defaultMenuWidth, limitMenuWidth, storeMenuWidth } from "../model/studio-tools/menu-width";

const keyStep = 20;

type MenuResizeHandleProps = {
  /** 引いているあいだは isDragging が true になる。 */
  readonly onResize: (width: number, isDragging: boolean) => void;
  readonly width: number;
};

/** メニューの右の端。左右に引くと幅が変わり、ダブルクリックで元の幅に戻る。 */
export function MenuResizeHandle({ onResize, width }: MenuResizeHandleProps) {
  const dragRef = useRef<{ readonly width: number; readonly x: number }>(undefined);
  const toDragged = ({ clientX }: PointerEvent) => {
    const start = dragRef.current;
    return start && limitMenuWidth(start.width + clientX - start.x, window.innerWidth);
  };
  const finish = (next: number) => {
    const limited = limitMenuWidth(next, window.innerWidth);
    onResize(limited, false);
    storeMenuWidth(limited);
  };

  return (
    <button
      aria-label={t("メニューの幅を変える")}
      className="menu-resize"
      title={t("左右に引くと幅が変わります。ダブルクリックで元の幅に戻ります。")}
      type="button"
      onDoubleClick={() => {
        finish(defaultMenuWidth);
      }}
      onKeyDown={(event) => {
        const step = { ArrowLeft: -keyStep, ArrowRight: keyStep }[event.key];
        if (step === undefined) return;
        event.preventDefault();
        // 選んでいる図の箱まで動かさない。
        event.stopPropagation();
        finish(width + step);
      }}
      onLostPointerCapture={() => {
        dragRef.current = undefined;
        onResize(width, false);
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        // 狭い画面では、覚えている幅より細く出ている。
        dragRef.current = { width: limitMenuWidth(width, window.innerWidth), x: event.clientX };
      }}
      onPointerMove={(event) => {
        const next = toDragged(event);
        if (next !== undefined) onResize(next, true);
      }}
      onPointerUp={(event) => {
        const next = toDragged(event);
        dragRef.current = undefined;
        if (next !== undefined) finish(next);
      }}
    />
  );
}
