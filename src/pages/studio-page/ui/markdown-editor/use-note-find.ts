import type { EditorView } from "@codemirror/view";
import { use, useEffect, useEffectEvent, useRef, useState } from "react";
import { ActivePaneContext } from "../../model/active-pane-context";
import { isEditableTarget } from "../../model/flowchart-editor/keyboard-target";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { findWords, moveToFound, stopFinding } from "./note-find";
import { isInTable } from "./note-find-tables";

/** ⌘/Ctrl+F で、ブラウザのページ内検索の代わりに、ノートの中を探す欄を出す。 */
export function useNoteFind(readView: () => EditorView | undefined) {
  const isActive = use(ActivePaneContext);
  /** 探している言葉。欄を出していなければ、なし。 */
  const [words, setWords] = useState<string>();
  const inputRef = useRef<HTMLInputElement>(null);
  const isOpen = words !== undefined;

  const find = (next: string) => {
    setWords(next);
    const view = readView();
    if (view !== undefined) findWords(view, next);
  };
  const press = useEffectEvent((event: KeyboardEvent) => {
    const view = readView();
    if (view === undefined || !isFindKey(event) || isOutsideNote(event, view)) return;
    event.preventDefault();
    // ノートで文を選んでいれば、それを探す。欄で押したときは、打った言葉のまま。
    const selected = event.target === inputRef.current ? "" : readSelectedWords(view);
    find(selected === "" ? (words ?? "") : selected);
    focusInput(inputRef.current);
  });
  useEffect(() => {
    if (!isActive) return () => {};
    const handleKeyDown = (event: KeyboardEvent) => {
      press(event);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isActive]);
  useEffect(() => {
    if (isOpen) focusInput(inputRef.current);
  }, [isOpen]);

  const close = () => {
    setWords(undefined);
    const view = readView();
    if (view === undefined) return;
    stopFinding(view);
    // 指で使う画面では、読みたいだけのときにキーボードを出さない。
    // 表の中で戻ると、セルを書き始め、列の足りない行にはセルを足してしまう。
    if (!isTouchScreen() && !isInTable(view.state, view.state.selection.main.from)) view.focus();
  };
  const move = (isForward: boolean) => {
    const view = readView();
    if (view !== undefined) moveToFound(view, isForward);
  };

  return { close, find, inputRef, move, words };
}

/** 打つとすぐ書き換わるよう、前の言葉を選んでおく。 */
function focusInput(input: HTMLInputElement | null): void {
  input?.focus();
  input?.select();
}

/** Mac の Ctrl+F は、カーソルを右へ動かすキー。 */
function isFindKey({ altKey, ctrlKey, key, metaKey, shiftKey }: KeyboardEvent): boolean {
  const isMac = navigator.userAgent.includes("Mac");
  const hasModifier = isMac ? metaKey && !ctrlKey : ctrlKey && !metaKey;
  return hasModifier && !altKey && !shiftKey && key.toLowerCase() === "f";
}

/** ノートではない所に書いているときと、手前に開いた画面（設定やメニューなど）で押したとき。 */
function isOutsideNote(event: KeyboardEvent, view: EditorView): boolean {
  const [target] = event.composedPath();
  if (event.defaultPrevented || !(target instanceof Element)) return true;
  if (view.dom.closest(".markdown-editor")?.contains(target) === true) return false;
  return isEditableTarget(target) || target.closest("[role='dialog'], [role='menu']") !== null;
}

/** 1行の中で選んでいる文。 */
function readSelectedWords({ state }: EditorView): string {
  const { from, to } = state.selection.main;
  return to <= state.doc.lineAt(from).to ? state.sliceDoc(from, to) : "";
}
