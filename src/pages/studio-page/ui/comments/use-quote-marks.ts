import type { CommentId } from "#shared/values.ts";
import { useEffect, type RefObject } from "react";
import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { htmlPressEvent, quoteChangeEvent } from "../quotes/quote-events";
import { findPressedComment, markQuotes } from "../quotes/quotes";

type QuoteMarksInput = {
  readonly draft: CommentTarget;
  readonly onOpen: (threadId: CommentId) => void;
  readonly surfaceRef: RefObject<HTMLElement | null>;
  readonly threads: readonly CommentThread[];
};

/** コメントの付いた文に目印を付け、HTML の中の目印を押したら会話を開く。 */
export function useQuoteMarks({ draft, onOpen, surfaceRef, threads }: QuoteMarksInput): void {
  const draftQuote = typeof draft === "object" && "quote" in draft ? draft : undefined;

  // 別のノートを開くと書く欄も作り直されるので、描くたびに合わせる。変わっていなければ何もしない。
  useEffect(() => {
    const surface = surfaceRef.current;
    const mark = () => {
      markQuotes(surface, threads, draftQuote);
    };
    const press = (event: Event) => {
      if (surface === null || !(event instanceof MouseEvent)) return;
      const id = findPressedComment(surface, { x: event.clientX, y: event.clientY });
      if (id !== undefined) onOpen(id);
    };
    mark();
    // HTML は、読み込み終わってから目印を付ける。
    surface?.addEventListener(quoteChangeEvent, mark);
    surface?.addEventListener(htmlPressEvent, press);
    return () => {
      surface?.removeEventListener(quoteChangeEvent, mark);
      surface?.removeEventListener(htmlPressEvent, press);
    };
  });
}
