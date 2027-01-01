import { ActionIcon, Button } from "@mantine/core";
import { SendHorizontal } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

type SendButtonsProps = {
  readonly disabled: boolean;
  /** レビューの下書きに足す。ためられない所では undefined。 */
  readonly onAddToReview: (() => void) | undefined;
  readonly onSend: () => void;
};

/** 書いた文を送るボタン。レビューの下書きにもできる所では、どちらにするかを選ぶ。 */
export function SendButtons({ disabled, onAddToReview, onSend }: SendButtonsProps) {
  if (onAddToReview === undefined) {
    return <SendIconButton disabled={disabled} label={t("送る")} onClick={onSend} />;
  }
  return (
    <div className="comment-send review-form-buttons">
      <Button
        className="review-add-button"
        disabled={disabled}
        h={32}
        size="compact-sm"
        variant="default"
        onClick={onAddToReview}
      >
        {t("レビューに追加")}
      </Button>
      <Button disabled={disabled} h={32} size="compact-sm" onClick={onSend}>
        {t("すぐ聞く")}
      </Button>
    </div>
  );
}

/** 書いた文を決める、入力欄の右下のボタン。 */
export function SendIconButton({
  disabled,
  label,
  onClick,
}: {
  readonly disabled: boolean;
  readonly label: string;
  readonly onClick: () => void;
}) {
  return (
    <ActionIcon
      aria-label={label}
      className="comment-send"
      disabled={disabled}
      size={32}
      onClick={onClick}
    >
      <SendHorizontal size={16} />
    </ActionIcon>
  );
}
