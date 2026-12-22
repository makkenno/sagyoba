import { Combobox, Textarea, useCombobox } from "@mantine/core";
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isPhone } from "./is-phone";
import { SuggestionButton } from "./suggestion-button";
import { useMentionList, type MentionCandidate } from "./use-mention-list";
import type { SuggestionControls } from "./use-suggestion";

type MentionInputProps = {
  /** 今つながっている AI の名前。 */
  readonly aiNames: readonly string[];
  readonly description: string | undefined;
  /** 出したときに、入力欄へフォーカスを移すか。 */
  readonly isFocusedWhenShown: boolean;
  readonly label: string;
  readonly onChange: (text: string) => void;
  readonly onSend: () => void;
  readonly suggested: SuggestionControls;
  readonly value: string;
};

/** コメントの入力欄。@ を打つと、相手の AI か、リンクするファイルを選べる。候補があれば、Tab で入る。 */
export function MentionInput({
  aiNames,
  description,
  isFocusedWhenShown,
  label,
  onChange,
  onSend,
  suggested,
  value,
}: MentionInputProps) {
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const optionId = useId();
  const { activeIndex, choose, close, handleKey, candidates, read } = useMentionList({
    aiNames,
    onChange,
  });
  const isOpen = candidates.length > 0;
  const combobox = useCombobox({ opened: isOpen });

  useEffect(() => {
    // 出した直後は位置が決まっていないので、画面を動かさずにフォーカスする。
    if (isFocusedWhenShown) inputRef.current?.focus({ preventScroll: true });
  }, [isFocusedWhenShown]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 変換を確定する Enter では、送りも選びもしない。
    if (event.nativeEvent.isComposing) return;
    if (handleKey(event) || suggested.handleKey(event)) {
      event.preventDefault();
      // Escape で吹き出しまで閉じないようにする。
      event.stopPropagation();
      return;
    }
    // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、ボタンで送る。
    if (event.key !== "Enter" || event.shiftKey || isPhone()) return;
    event.preventDefault();
    onSend();
  };

  const group = { activeIndex, candidates, optionId };

  return (
    <Combobox
      position="top-start"
      shadow="md"
      store={combobox}
      onOptionSubmit={(text) => {
        if (inputRef.current !== null) choose(inputRef.current, text);
      }}
    >
      <Combobox.Target withKeyboardNavigation={false}>
        <Textarea
          ref={inputRef}
          autosize
          aria-activedescendant={isOpen ? `${optionId}-${activeIndex}` : undefined}
          aria-label={label}
          className="comment-form-input"
          data-autofocus={isFocusedWhenShown}
          description={description}
          maxRows={8}
          placeholder={suggested.shown ?? label}
          rightSection={
            suggested.shown !== undefined && (
              <SuggestionButton inputRef={inputRef} suggested={suggested} />
            )
          }
          rightSectionWidth={44}
          size="sm"
          value={value}
          onBlur={close}
          onChange={({ currentTarget }) => {
            onChange(currentTarget.value);
            read(currentTarget);
          }}
          onKeyDown={handleKeyDown}
        />
      </Combobox.Target>
      <Combobox.Dropdown>
        <Combobox.Options aria-label={t("相手の AI とファイル")}>
          <MentionGroup {...group} isFile={false} label={t("AI")} />
          <MentionGroup {...group} isFile label={t("ファイル")} />
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}

/** 一覧の中の、AI かファイルのまとまり。 */
function MentionGroup({
  activeIndex,
  candidates,
  isFile,
  label,
  optionId,
}: {
  readonly activeIndex: number;
  readonly candidates: readonly MentionCandidate[];
  readonly isFile: boolean;
  readonly label: string;
  readonly optionId: string;
}) {
  const options = candidates.flatMap((candidate, index) =>
    (candidate.file !== undefined) === isFile ? [{ ...candidate, index }] : [],
  );
  return (
    options.length > 0 && (
      <Combobox.Group label={label}>
        {options.map(({ file, index, text }) => (
          <Combobox.Option
            key={file?.name ?? text}
            aria-selected={index === activeIndex}
            selected={index === activeIndex}
            id={`${optionId}-${index}`}
            value={text}
          >
            {file === undefined ? (
              text
            ) : (
              <>
                {file.title} <span className="mention-file-name">{file.name}</span>
              </>
            )}
          </Combobox.Option>
        ))}
      </Combobox.Group>
    )
  );
}
