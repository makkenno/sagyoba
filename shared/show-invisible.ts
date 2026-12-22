import { ShownTextSchema, type ShownText } from "./values.ts";

/** 改行とタブのほかの、目に見えない文字。文を隠すのにも、端末の表示を書き換えるのにも使える。 */
const invisiblePattern = /[^\P{C}\n\t]/gu;

/** 見えない文字を、番号で書き出す。 */
export function showInvisible(text: unknown): ShownText {
  return ShownTextSchema.parse(
    String(text).replaceAll(
      invisiblePattern,
      (character) => `\\u{${(character.codePointAt(0) ?? 0).toString(16)}}`,
    ),
  );
}
