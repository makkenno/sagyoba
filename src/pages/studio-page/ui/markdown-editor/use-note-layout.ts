import type { EditorView } from "@codemirror/view";
import { useEffect, useEffectEvent, type RefObject } from "react";
import { useNoteWidth } from "../../model/note-width";
import { useRequestedLine } from "../requested-line/use-requested-line";
import { showNoteLine } from "./show-note-line";

/** ノートの文の幅と、検索の結果から見せる行。エディタを作る処理より後に呼ぶ。 */
export function useNoteLayout(
  hostRef: RefObject<HTMLElement | null>,
  readView: () => EditorView | undefined,
): void {
  const width = useNoteWidth();
  const measure = useEffectEvent(() => readView()?.requestMeasure());
  // 文の幅だけが変わっても、エディタは行の高さを測り直さない。
  useEffect(() => {
    if (hostRef.current !== null) hostRef.current.dataset.width = width;
    measure();
  }, [hostRef, width]);

  useRequestedLine((lineNumber) => {
    const view = readView();
    return view === undefined ? () => {} : showNoteLine(view, lineNumber);
  });
}
