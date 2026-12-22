import { t } from "../i18n";
export type TextClipboard = {
  readonly writeText: (text: string) => Promise<void>;
};

export async function copyText(text: string, clipboard: TextClipboard): Promise<void> {
  if (text === "") {
    throw new Error(t("空のテキストはコピーできません。"));
  }

  await clipboard.writeText(text);
}
