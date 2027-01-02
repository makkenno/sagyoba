import { toWordPattern } from "./comparable-text";

const entities: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&nbsp;": " ",
  "&quot;": '"',
};

/** 人が読まない所の、1文字ずつの代わり。 */
const blank = "\0";

/** 人が読む文だけにする。行の番号が変わらないよう、消した所の改行は残す。 */
export function toHtmlText(html: string): string {
  return toBlankedHtml(html)
    .replaceAll(blank, "")
    .replaceAll(/&(?:amp|gt|lt|nbsp|quot);/gu, (entity) => entities[entity] ?? entity);
}

/** その行（1から）で、words のどれかが始まる所。なければ、その行の文の始まり。文がなければ undefined。 */
export function findHtmlOffset(
  html: string,
  lineNumber: number,
  words: readonly string[],
): number | undefined {
  const lines = toBlankedHtml(html).split("\n");
  const line = lines.at(lineNumber - 1);
  if (line === undefined) return undefined;
  const lineStart = lines.slice(0, lineNumber - 1).reduce((sum, { length }) => sum + length + 1, 0);
  // 途中にタグのある言葉も見つかるよう、読む文字だけをつなげて探す。
  const places = Array.from({ length: line.length }, (_, index) => index).filter(
    (index) => line[index] !== blank,
  );
  const shown = line.replaceAll(blank, "");
  const found = words.length === 0 ? -1 : shown.search(toWordPattern(words));
  const at = places.at(found === -1 ? shown.search(/\S/u) : found);
  return shown.trim() === "" || at === undefined ? undefined : lineStart + at;
}

/** 文字の位置が変わらないよう、タグなどを、同じ長さの印に置きかえる。 */
function toBlankedHtml(html: string): string {
  return html
    .replaceAll(/<(?<tag>style|script)\b[\s\S]*?<\/\k<tag>\s*>|<!--[\s\S]*?-->/giu, toBlank)
    .replaceAll(/<\/?[a-z!][^>]*>/giu, toBlank);
}

function toBlank(removed: string): string {
  return removed.replaceAll(/[^\n]+/gu, ({ length }) => blank.repeat(length));
}
