import { useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { limitCardPlace, type CardPlace } from "./use-follow-elements";

/** comments.css で、吹き出しを画面の下に固定する幅とそろえる。 */
const pinnedQuery = "(max-width: 760px)";
/** これより動くまでは、押しただけとみなす。 */
const startDistance = 3;

type Drag = {
  readonly card: HTMLElement;
  readonly place: CardPlace;
  readonly pointerId: number;
  readonly surface: Element;
  readonly x: number;
  readonly y: number;
};

type UseCardDragInput = {
  readonly cardRef: RefObject<HTMLElement | null>;
  readonly isMoved: boolean;
  readonly onMove: (place: CardPlace) => void;
};

/** 吹き出しの見出しに付ける。引くと、図を隠さない所へ吹き出しを動かせる。 */
export function useCardDrag({ cardRef, isMoved, onMove }: UseCardDragInput) {
  const dragRef = useRef<Drag>(undefined);

  return {
    onLostPointerCapture: () => {
      dragRef.current = undefined;
    },
    onMouseDown: (event: MouseEvent) => {
      // 書きかけの欄からフォーカスを移さない。
      if (canDrag(event)) event.preventDefault();
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const card = cardRef.current;
      const surface = card?.offsetParent ?? undefined;
      if (card === null || surface === undefined || !event.isPrimary || !canDrag(event)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const cardBox = card.getBoundingClientRect();
      const box = surface.getBoundingClientRect();
      dragRef.current = {
        card,
        place: { x: cardBox.x - box.x, y: cardBox.y - box.y },
        pointerId: event.pointerId,
        surface,
        x: event.clientX,
        y: event.clientY,
      };
    },
    onPointerMove: ({ clientX, clientY, pointerId }: PointerEvent) => {
      const drag = dragRef.current;
      if (drag?.pointerId !== pointerId) return;
      const x = clientX - drag.x;
      const y = clientY - drag.y;
      if (!isMoved && Math.hypot(x, y) < startDistance) return;
      const wanted = { x: drag.place.x + x, y: drag.place.y + y };
      onMove(limitCardPlace(wanted, drag.card, drag.surface.getBoundingClientRect()));
    },
  };
}

/** 見出しの中の、閉じるボタンと幅を変える端は除く。 */
function canDrag({ button, target }: MouseEvent): boolean {
  return (
    button === 0 &&
    !matchMedia(pinnedQuery).matches &&
    target instanceof Element &&
    target.closest("button") === null
  );
}
