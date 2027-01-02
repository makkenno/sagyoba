import { useRef } from "react";
import { showElement, showWhenDrawn, useRequestedLine } from "../requested-line/use-requested-line";
import type { useTableSheet } from "./use-table-sheet";

/** 検索の結果の行を見せる。返した ref を、表をスクロールする要素に付ける。 */
export function useRequestedRow({
  opened,
  state,
}: Pick<ReturnType<typeof useTableSheet>, "opened" | "state">) {
  const scrollRef = useRef<HTMLDivElement>(null);
  useRequestedLine((lineNumber) => {
    // ファイルの1行目は、列の名前。
    const number = lineNumber - 1;
    // スマホでは、開いた行の詳細が表を覆っている。
    if (opened.row?.number !== number) opened.close();
    if (number === 0) {
      const head = scrollRef.current?.querySelector(".table-head");
      if (head) showElement(head, [...head.querySelectorAll(".table-column-header")]);
      return () => {};
    }
    return showWhenDrawn(
      () =>
        scrollRef.current
          ?.querySelector(`[data-cell-row="${number}"]`)
          ?.closest<HTMLElement>(".table-row"),
      () => {
        state.showRow(number);
      },
    );
  });
  return scrollRef;
}
