import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { t } from "../../../../shared/lib/i18n";
import { defaultCardWidth, limitCardWidth, storeCardWidth } from "./card-width";
import "./comment-card-resize.css";

const keyStep = 20;

type CardResizeHandleProps = {
  readonly cardRef: RefObject<HTMLElement | null>;
  readonly onResize: (width: number) => void;
};

type Drag = { readonly direction: number; readonly width: number; readonly x: number };

/** 吹き出しの端。左右に引くと幅が変わり、ダブルクリックで元の幅に戻る。 */
export function CardResizeHandle({ cardRef, onResize }: CardResizeHandleProps) {
  const dragRef = useRef<Drag>(undefined);
  useCardHeight(cardRef);

  const resize = (next: number) => {
    const surfaceWidth = cardRef.current?.offsetParent?.clientWidth ?? window.innerWidth;
    const limited = limitCardWidth(next, surfaceWidth);
    onResize(limited);
    return limited;
  };
  const drag = ({ clientX }: PointerEvent) => {
    const start = dragRef.current;
    return start && resize(start.width + (clientX - start.x) * start.direction);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const card = cardRef.current;
    const step = { ArrowLeft: -keyStep, ArrowRight: keyStep }[event.key];
    if (card === null || step === undefined) return;
    event.preventDefault();
    // 選んでいる図の箱まで動かさない。
    event.stopPropagation();
    storeCardWidth(resize(card.offsetWidth + step * toDirection(event.currentTarget, card)));
  };

  return (
    <button
      aria-label={t("コメントの幅を変える")}
      className="comment-card-resize"
      type="button"
      title={t("左右に引くと幅が変わります。ダブルクリックで元の幅に戻ります。")}
      onDoubleClick={() => {
        storeCardWidth(resize(defaultCardWidth));
      }}
      onKeyDown={handleKeyDown}
      onLostPointerCapture={() => {
        dragRef.current = undefined;
      }}
      onMouseDown={(event) => {
        // 書きかけの欄からフォーカスを移さず、文も選ばない。
        event.preventDefault();
      }}
      onPointerDown={(event) => {
        const card = cardRef.current;
        if (event.button !== 0 || card === null) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = {
          direction: toDirection(event.currentTarget, card),
          width: card.offsetWidth,
          x: event.clientX,
        };
      }}
      onPointerMove={(event) => {
        drag(event);
      }}
      onPointerUp={(event) => {
        const next = drag(event);
        if (next !== undefined) storeCardWidth(next);
      }}
    />
  );
}

/** 右の端なら右へ、左の端なら左へ引くと広がる。どちらの端に出すかは CSS で決める。 */
function toDirection(handle: HTMLElement, card: HTMLElement): number {
  const { left, width } = card.getBoundingClientRect();
  return handle.getBoundingClientRect().left < left + width / 2 ? -1 : 1;
}

/** 会話を送っても端の全体をつかめるよう、見えている高さを --comment-card-height に入れる。 */
function useCardHeight(cardRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const card = cardRef.current;
    const observer = new ResizeObserver(() => {
      card?.style.setProperty("--comment-card-height", `${card?.clientHeight ?? 0}px`);
    });
    if (card !== null) observer.observe(card);
    return () => {
      observer.disconnect();
    };
  }, [cardRef]);
}
