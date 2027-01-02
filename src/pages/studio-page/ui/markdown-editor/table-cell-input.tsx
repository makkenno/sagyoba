import { redo, undo } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { FileLinkList } from "../comments/file-link-list";
import { useFileLinks } from "../comments/use-file-links";
import { isComposingInput, isTypingKey } from "../../../../shared/lib/keyboard";
import { editedCell, finishCell, readRangeInCell, selectInCell, writeCell } from "./edited-cell";
import { type CellMove, leaveTable, moveCell } from "./table-commands";
import { readCellText, toCellSource } from "./table-row";

const moveTo = (move: CellMove) => (view: EditorView) => {
  moveCell(view, move);
};

/** 元に戻して、書いているセルがなくなったら、ノートで続きを書けるようにする。 */
const moveInHistory = (command: (view: EditorView) => boolean) => (view: EditorView) => {
  command(view);
  if (view.state.field(editedCell) === undefined) view.focus();
};

const commands: Readonly<Partial<Record<string, (view: EditorView) => unknown>>> = {
  Enter: moveTo("below"),
  Escape: leaveTable,
  "Mod-Shift-z": moveInHistory(redo),
  "Mod-y": moveInHistory(redo),
  "Mod-z": moveInHistory(undo),
  "Shift-Tab": moveTo("previous"),
  Tab: moveTo("next"),
};

type TableCellInputProps = {
  readonly readView: () => EditorView | undefined;
  readonly text: string;
};

/** 表のセルを書く欄。打つたびにファイルの文へ書き、変換中の文字は確定してから書く。 */
export function TableCellInput({ readView, text }: TableCellInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(text);
  const [isComposing, setIsComposing] = useState(false);
  // ファイルには前後の空白を書かない。打った空白が消えないよう、中身が同じなら打ったままを出す。
  const isSame = readCellText(toCellSource(draft)) === text;
  const shown = isComposing || isSame ? draft : text;

  useCaretInCell(inputRef, readView);

  const run = (command: (view: EditorView) => unknown) => {
    const view = readView();
    if (view !== undefined) command(view);
  };
  const write = (next: string) => {
    setDraft(next);
    run((view) => {
      writeCell(view, next);
    });
  };
  const links = useFileLinks(write);
  const pressKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const isTyping = isTypingKey(event.nativeEvent);
    if (!isTyping && links.handleKey(event)) return;
    const command = isTyping ? undefined : (findCommand(event) ?? findArrowCommand(event));
    if (command === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    run(command);
  };

  return (
    <span className="note-cell-input">
      {/* 書く欄を、文と同じ大きさにする。 */}
      <span aria-hidden>{`${shown}\u200B`}</span>
      <FileLinkList links={links}>
        <textarea
          ref={inputRef}
          aria-label={t("セルの中身")}
          rows={1}
          value={shown}
          onBlur={({ currentTarget }) => {
            // ほかのウィンドウへ移っただけなら、戻ったときに続きを書ける。
            if (document.activeElement === currentTarget) return;
            links.close();
            // ノートを描き直しているあいだに外れることもあるので、描き終わってから伝える。
            queueMicrotask(() => {
              run(finishCell);
            });
          }}
          onChange={({ currentTarget, nativeEvent }) => {
            const next = currentTarget.value.replaceAll("\n", " ");
            if (isComposingInput(nativeEvent)) setDraft(next);
            else write(next);
            links.read(currentTarget);
          }}
          onCompositionEnd={({ currentTarget }) => {
            setIsComposing(false);
            write(currentTarget.value);
          }}
          onCompositionStart={() => {
            setDraft(shown);
            setIsComposing(true);
          }}
          onKeyDown={pressKey}
          onSelect={({ currentTarget: { selectionEnd, selectionStart, value } }) => {
            if (isComposing) return;
            run((view) => {
              selectInCell(view, value, selectionStart, selectionEnd);
            });
          }}
        />
      </FileLinkList>
    </span>
  );
}

/** 書き始めにフォーカスし、書いているセルを見える所に保つ。 */
function useCaretInCell(
  inputRef: RefObject<HTMLTextAreaElement | null>,
  readView: () => EditorView | undefined,
) {
  useEffect(() => {
    const input = inputRef.current;
    const view = readView();
    if (input === null || view === undefined) return () => {};
    const { end, start } = readRangeInCell(view);
    input.focus({ preventScroll: true });
    input.setSelectionRange(start, end);
    const reveal = () => {
      input.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    reveal();
    // キーボードが出て狭くなったら、書いているセルが見える所まで送る。
    const revealLater = () => {
      requestAnimationFrame(reveal);
    };
    window.visualViewport?.addEventListener("resize", revealLater);
    return () => {
      window.visualViewport?.removeEventListener("resize", revealLater);
    };
  }, [inputRef, readView]);
}

function findCommand(event: KeyboardEvent): ((view: EditorView) => unknown) | undefined {
  const { ctrlKey, key, metaKey, shiftKey } = event;
  const modifier = ctrlKey || metaKey ? "Mod-" : "";
  return commands[
    `${modifier}${shiftKey ? "Shift-" : ""}${key.length === 1 ? key.toLowerCase() : key}`
  ];
}

const arrowMoves: Readonly<Partial<Record<string, CellMove>>> = {
  ArrowDown: "below",
  ArrowLeft: "previous",
  ArrowRight: "next",
  ArrowUp: "above",
};

/** 文の端で矢印キーを押すと、隣のセルへ移る。上下の端のセルからは、表の外へ出る。 */
function findArrowCommand(
  event: KeyboardEvent<HTMLTextAreaElement>,
): ((view: EditorView) => void) | undefined {
  const { altKey, ctrlKey, currentTarget, key, metaKey, shiftKey } = event;
  const move = arrowMoves[key];
  if (move === undefined || altKey || ctrlKey || metaKey || shiftKey) return undefined;
  return isAtEdge(currentTarget, move) ? moveTo(move) : undefined;
}

function isAtEdge(input: HTMLTextAreaElement, move: CellMove): boolean {
  const { selectionEnd, selectionStart, value } = input;
  if (selectionStart !== selectionEnd) return false;
  // 折り返していなければ、上下のキーは、行の途中からでもセルを移る。
  if ((move === "above" || move === "below") && !isWrapped(input)) return true;
  return selectionStart === (move === "above" || move === "previous" ? 0 : value.length);
}

function isWrapped(input: HTMLTextAreaElement): boolean {
  const lineHeight = Number(getComputedStyle(input).lineHeight.replace("px", ""));
  return input.clientHeight > lineHeight * 1.5;
}
