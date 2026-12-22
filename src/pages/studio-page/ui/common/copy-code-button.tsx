import { ActionIcon } from "@mantine/core";
import { useClipboard } from "@mantine/hooks";
import { Check, Copy, X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";

/** コードブロックの中身をコピーするボタン。できたかどうかを、少しのあいだ印で知らせる。 */
export function CopyCodeButton({ code }: { readonly code: string }) {
  const { copied, copy, error } = useClipboard({ timeout: 1500 });
  const { Icon, label } = toLook(copied, error !== null);
  return (
    <ActionIcon
      aria-label={label}
      className="copy-code-button"
      color="gray"
      size="sm"
      title={label}
      variant="subtle"
      onClick={() => {
        copy(code);
      }}
    >
      <Icon size={14} />
    </ActionIcon>
  );
}

function toLook(isCopied: boolean, isFailed: boolean) {
  if (isCopied) return { Icon: Check, label: t("コピーしました。") };
  if (isFailed) return { Icon: X, label: t("コピーできませんでした") };
  return { Icon: Copy, label: t("コードをコピー") };
}
