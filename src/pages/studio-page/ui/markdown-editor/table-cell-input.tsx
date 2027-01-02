import type { EditorView } from "@codemirror/view";
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { FileLinkList } from "../comments/file-link-list";
import { useFileLinks } from "../comments/use-file-links";
import { isComposingInput, isTypingKey } from "../../../../shared/lib/keyboard";
import { findCellCommand } from "./cell-commands";
import { finishCell, readRangeInCell, selectInCell, writeCell } from "./edited-cell";
import { readCopiedTable } from "../table/copied-table";
import { pasteCells } from "./table-moves";
import { readCellText, toCellSource } from "./table-row";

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
    const command = isTyping ? undefined : findCellCommand(event);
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
          onPaste={(event) => {
            const cells = readCopiedTable(event.clipboardData);
            if (cells === undefined) return;
            event.preventDefault();
            run((view) => {
              pasteCells(view, cells);
            });
          }}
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
