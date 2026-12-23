import { t } from "../../../../shared/lib/i18n";
import { ActionIcon } from "@mantine/core";
import { GripVertical, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CardResizeHandle } from "./card-resize-handle";
import { readCardWidth } from "./card-width";
import { useCardDrag } from "./use-card-drag";
import type { PlaceInSurface } from "./use-follow-elements";
import { useKeyboardHeight } from "./use-keyboard-height";
import { usePressOutside } from "./use-press-outside";

declare module "react" {
  interface CSSProperties {
    readonly "--comment-card-width"?: string;
  }
}

type CommentCardProps = {
  /** 付いて動く要素の ID。なければ、道具のそばに出す。 */
  readonly anchorId: string | undefined;
  readonly children: ReactNode;
  readonly onClose: () => void;
  readonly onMove: (place: PlaceInSurface) => void;
  readonly place: PlaceInSurface | undefined;
  readonly title: string;
};

/** コメントの吹き出し。広い画面では幅を変えられる。スマホでは、外を押しても閉じる。 */
export function CommentCard({
  anchorId,
  children,
  onClose,
  onMove,
  place,
  title,
}: CommentCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(readCardWidth);
  const style = { "--comment-card-width": `${width}px` };
  const dragHandlers = useCardDrag({ cardRef, isMoved: place !== undefined, onMove });
  usePressOutside(cardRef, onClose);
  useKeyboardHeight(cardRef);
  return (
    <section
      ref={cardRef}
      aria-label={t("コメント: {0}", title)}
      className="comment-card"
      data-anchor={anchorId}
      data-follow="card"
      data-place-x={place?.x}
      data-place-y={place?.y}
      style={style}
    >
      <header className="comment-card-header" {...dragHandlers}>
        <span
          aria-hidden="true"
          className="comment-card-grip"
          title={t("引くと動かせます。閉じると元の位置に戻ります。")}
        >
          <GripVertical size={14} />
        </span>
        <h3 className="comment-card-title">{title}</h3>
        <ActionIcon
          aria-label={t("コメントを閉じる")}
          color="gray"
          variant="subtle"
          onClick={onClose}
        >
          <X size={16} />
        </ActionIcon>
        <CardResizeHandle cardRef={cardRef} onResize={setWidth} />
      </header>
      {children}
    </section>
  );
}
