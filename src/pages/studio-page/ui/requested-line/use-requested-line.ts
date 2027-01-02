import { use, useEffect, useEffectEvent } from "react";
import { RequestedLineContext } from "./requested-line-context";

/**
 * 検索の結果が押されるたびに、その行（1から）を見せる。show は、途中でやめる関数を返す。
 * isReady が false のあいだは、見せられるようになるまで待つ。
 */
export function useRequestedLine(
  show: (lineNumber: number, words: readonly string[]) => () => void,
  isReady = true,
): void {
  const requested = use(RequestedLineContext);
  const showLatest = useEffectEvent(show);
  useEffect(
    () =>
      requested === undefined || !isReady
        ? () => {}
        : showLatest(requested.lineNumber, requested.words),
    [isReady, requested],
  );
}

const colorId = "requested-line";
const color = "rgb(251 146 60 / 45%)";

/** 要素を画面に入れ、どこか分かるよう、少しのあいだだけ色を付ける。中の一部だけに色を付けるなら、colored で渡す。 */
export function showElement(element: Element, colored: readonly Element[] = [element]): void {
  // 続けて別の結果を押したとき、前の所の色を残さない。
  for (const animation of element.ownerDocument.getAnimations()) {
    if (animation.id === colorId) animation.cancel();
  }
  element.scrollIntoView({ behavior: "instant", block: toBlock(element), inline: "nearest" });
  // 最後の色を書かないと、元の色に戻る。点滅しないので、動きを減らす設定でも同じにする。
  for (const part of colored) {
    part.animate(
      [
        { backgroundColor: color, offset: 0 },
        { backgroundColor: color, offset: 0.6 },
      ],
      { duration: 2500, easing: "ease-out", id: colorId },
    );
  }
}

const maxFrames = 60;

/** 要素がまだなければ、onMissing で描き直してもらい、描かれてから見せる。途中でやめる関数を返す。 */
export function showWhenDrawn(
  find: () => HTMLElement | null | undefined,
  onMissing: () => void,
): () => void {
  let frame = 0;
  let count = 0;
  const show = () => {
    const element = find();
    if (element) {
      showElement(element);
      return;
    }
    if (count === 0) onMissing();
    count += 1;
    if (count < maxFrames) frame = requestAnimationFrame(show);
  };
  show();
  return () => {
    cancelAnimationFrame(frame);
  };
}

/** 画面より長いものは、真ん中ではなく、始まりから見せる。 */
function toBlock(element: Element): "center" | "start" {
  const viewHeight = element.ownerDocument.defaultView?.innerHeight ?? window.innerHeight;
  return element.getBoundingClientRect().height > viewHeight / 2 ? "start" : "center";
}
