import { Textarea } from "@mantine/core";
import type { CSSProperties } from "react";
import { t } from "../../../shared/lib/i18n";

/** AI に説明してほしいことを書く欄。Enter は改行にする。 */
export function ExplainField({
  isConnected,
  onChange,
  style,
  text,
}: {
  readonly isConnected: boolean;
  readonly onChange: (text: string) => void;
  readonly style: CSSProperties;
  readonly text: string;
}) {
  return (
    <Textarea
      autosize
      description={
        isConnected
          ? t("「作成」を押すと、AI との会話が開きます。ページができると、そこにリンクが届きます。")
          : t("つながっていないため、AI に頼めません。")
      }
      label={t("何を説明してほしいですか")}
      maxRows={5}
      minRows={2}
      style={style}
      value={text}
      onChange={(event) => {
        onChange(event.currentTarget.value);
      }}
    />
  );
}
