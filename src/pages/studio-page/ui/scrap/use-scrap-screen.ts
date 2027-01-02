import { useEffect, useRef } from "react";
import { findScrapPostId } from "../../../../entities/scrap";
import { useKeyboardHeight } from "../comments/use-keyboard-height";
import { showElement, useRequestedLine } from "../requested-line/use-requested-line";

/** スクラップの、キーボードに隠れない高さと、見せる所。 */
export function useScrapScreen(text: string) {
  const viewRef = useRef<HTMLElement>(null);
  const postsRef = useRef<HTMLDivElement>(null);
  /** 開いたときと、自分で書き足したときだけ、一番下を見せる。AI が書き足しても、読んでいる所を動かさない。 */
  const endWantedRef = useRef<{ readonly from: string | undefined } | undefined>({
    from: undefined,
  });
  useKeyboardHeight(viewRef);

  useEffect(() => {
    const list = postsRef.current;
    const wanted = endWantedRef.current;
    // 書き足した投稿が届くまで待つ。
    if (wanted === undefined || wanted.from === text || list === null) return;
    endWantedRef.current = undefined;
    list.scrollTop = list.scrollHeight;
  });

  // 開いたときに一番下を見せる処理より後に置き、検索で見つけた投稿のほうを見せる。
  useRequestedLine((lineNumber) => {
    const id = findScrapPostId(text.replaceAll("\r\n", "\n"), lineNumber);
    const shown = postsRef.current?.querySelector<HTMLElement>(
      id === undefined ? ".scrap-column > .markdown-body" : `[data-card-id="${CSS.escape(id)}"]`,
    );
    if (shown) showElement(shown);
    return () => {};
  });

  return {
    postsRef,
    showEndAfterPost: () => {
      endWantedRef.current = { from: text };
    },
    viewRef,
  };
}
