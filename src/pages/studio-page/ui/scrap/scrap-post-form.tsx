import { Button, Textarea } from "@mantine/core";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isTypingKey } from "../../../../shared/lib/keyboard";
import { FileLinkList } from "../comments/file-link-list";
import { isPhone } from "../comments/is-phone";
import { SendIconButton } from "../comments/send-buttons";
import { useFileLinks } from "../comments/use-file-links";
import "../comments/comments.css";

type ScrapPostFormProps = {
  readonly isFocusedWhenShown: boolean;
  /** 書き直すのをやめる。新しく書く欄では undefined。 */
  readonly onCancel?: () => void;
  readonly onSubmit: (text: string) => void;
  readonly submitLabel: string;
  /** はじめに入れておく文。 */
  readonly text?: string;
};

/** 投稿の入力欄。見た目はコメントや会話の入力欄とそろえる。会話と同じく、Enter で決まり、Shift+Enter で改行する。決めると空になる。 */
export function ScrapPostForm({
  isFocusedWhenShown,
  onCancel,
  onSubmit,
  submitLabel,
  text = "",
}: ScrapPostFormProps) {
  const [draft, setDraft] = useState(text);
  const links = useFileLinks(setDraft);
  const isEmpty = draft.trim() === "";
  const submit = () => {
    if (isEmpty) return;
    links.close();
    setDraft("");
    onSubmit(draft);
  };
  return (
    <div className="comment-form">
      <FileLinkList links={links}>
        <Textarea
          ref={isFocusedWhenShown ? focusWhenShown : undefined}
          autosize
          aria-label={onCancel === undefined ? t("気づいたことを書く") : t("投稿の内容")}
          className="comment-form-input"
          maxRows={12}
          placeholder={t("気づいたことを書く")}
          size="sm"
          value={draft}
          variant="unstyled"
          onBlur={links.close}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            links.read(event.currentTarget);
          }}
          onKeyDown={(event) => {
            // 変換を確定する Enter や、やめる Escape では決めない。
            if (isTypingKey(event.nativeEvent) || links.handleKey(event)) return;
            if (event.key === "Escape" && onCancel !== undefined) {
              event.stopPropagation();
              onCancel();
            }
            // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、ボタンで決める。
            if (event.key !== "Enter" || event.shiftKey || isPhone()) return;
            event.preventDefault();
            submit();
          }}
        />
      </FileLinkList>
      {onCancel === undefined ? (
        <SendIconButton disabled={isEmpty} label={submitLabel} onClick={submit} />
      ) : (
        <div className="comment-send scrap-edit-buttons">
          <Button h={32} size="compact-sm" variant="default" onClick={onCancel}>
            {t("キャンセル")}
          </Button>
          <Button disabled={isEmpty} h={32} size="compact-sm" onClick={submit}>
            {submitLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

/** 書き足しやすいよう、文の終わりにカーソルを置く。 */
function focusWhenShown(input: HTMLTextAreaElement | null): void {
  input?.focus();
  input?.setSelectionRange(input.value.length, input.value.length);
}
