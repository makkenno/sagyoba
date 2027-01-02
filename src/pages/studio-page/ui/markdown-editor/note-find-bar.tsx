import type { EditorView } from "@codemirror/view";
import { ActionIcon, CloseButton, TextInput } from "@mantine/core";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { KeyboardEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isTypingKey } from "../../../../shared/lib/keyboard";
import type { FoundCount } from "./note-find";
import { useNoteFind } from "./use-note-find";

type NoteFindProps = {
  readonly found: FoundCount;
  readonly readView: () => EditorView | undefined;
};

type NoteFindBarProps = Omit<ReturnType<typeof useNoteFind>, "words"> & {
  readonly found: FoundCount;
  readonly words: string;
};

/** ノートの中を探す欄。画面の外は描いていないので、ブラウザのページ内検索では見つからない。 */
export function NoteFind({ found, readView }: NoteFindProps) {
  const { words, ...actions } = useNoteFind(readView);
  return words !== undefined && <NoteFindBar {...actions} found={found} words={words} />;
}

function NoteFindBar({ close, find, found, inputRef, move, words }: NoteFindBarProps) {
  const isNone = found.count === 0;
  const closeWithEscape = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || isTypingKey(event.nativeEvent)) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  };

  return (
    <search className="note-find">
      <TextInput
        ref={inputRef}
        aria-label={t("ノートの中を検索")}
        className="note-find-input"
        placeholder={t("ノートの中を検索")}
        size="xs"
        value={words}
        onChange={(event) => {
          find(event.currentTarget.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !isTypingKey(event.nativeEvent)) {
            event.preventDefault();
            move(!event.shiftKey);
          } else closeWithEscape(event);
        }}
      />
      <span aria-live="polite" className="note-find-count">
        {words !== "" && (isNone ? t("見つかりません") : `${found.at} / ${found.count}`)}
      </span>
      <ActionIcon
        aria-label={t("前の一致")}
        color="gray"
        disabled={isNone}
        title={t("前の一致")}
        variant="subtle"
        onClick={() => {
          move(false);
        }}
        onKeyDown={closeWithEscape}
      >
        <ChevronUp size={16} />
      </ActionIcon>
      <ActionIcon
        aria-label={t("次の一致")}
        color="gray"
        disabled={isNone}
        title={t("次の一致")}
        variant="subtle"
        onClick={() => {
          move(true);
        }}
        onKeyDown={closeWithEscape}
      >
        <ChevronDown size={16} />
      </ActionIcon>
      <CloseButton
        aria-label={t("検索を閉じる")}
        size="sm"
        onClick={close}
        onKeyDown={closeWithEscape}
      />
    </search>
  );
}
