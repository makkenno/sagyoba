/** 空白、英数字の続き、それ以外の1文字。行の先頭に置けない句読点や閉じかっこは、前の文字に付ける。 */
const wordPattern =
  /\s+|[\u0021-\u00FF\uFF61-\uFF9F]+|[^\s\u0021-\u00FF\uFF61-\uFF9F][、。，．・：；？！」』）］】〉》”’…]*/gu;

/** 決めた幅で折り返したときの行の数。語の途中では、その語だけで幅を超えるときにしか折らない。 */
export function countLabelLines(label: string, maxWidth: number): number {
  return label.split("\n").reduce((sum, line) => sum + countLines(line.trim(), maxWidth), 0);
}

function countLines(line: string, maxWidth: number): number {
  let lines = 1;
  let used = 0;

  for (const [word] of line.matchAll(wordPattern)) {
    if (word.trim() === "") {
      used += labelSpaceWidth;
      continue;
    }

    const width = measureLabelText(word);
    if (used > 0 && used + width > maxWidth) {
      lines += 1;
      used = 0;
    }
    const overflowingLines = Math.max(0, Math.ceil(width / maxWidth) - 1);
    lines += overflowingLines;
    used += width - overflowingLines * maxWidth;
  }

  return lines;
}

const labelSpaceWidth = 3.4;
/**
 * 箱の文字（13px の太字、macOS の Chrome の Inter）で測った、英数字と記号の幅。
 * 折り返すかどうかが変わるので、大文字や細い字の違いまで見る。
 */
const labelCharacterWidths: readonly (readonly [characters: string, width: number])[] = [
  ["Iijl|", 3.8],
  ["!'(),-./:;[\\]`{}", 4.9],
  ["frt", 5.2],
  ["1", 6.4],
  ['"*?s_z', 7.1],
  ["aceknuvxyhFJL7", 7.7],
  ["bdgopqEKPSTYZ02345689#$+<=>^~", 8.5],
  ["ABCDRVX&", 9.3],
  ["GHNOQU", 9.9],
  ["w", 10.6],
  ["Mm@", 11.9],
  ["W%", 12.9],
];
const labelWidthByCharacter = new Map(
  labelCharacterWidths.flatMap(([characters, width]) =>
    Array.from(characters, (character) => [character, width] as const),
  ),
);

/** 箱の中の文の幅。折り返しの位置を決めるときに使う。 */
export function measureLabelText(text: string): number {
  return Array.from(text).reduce((sum, character) => {
    if (character === " ") return sum + labelSpaceWidth;
    return (
      sum + (labelWidthByCharacter.get(character) ?? (isNarrowCharacter(character) ? 7.6 : 13))
    );
  }, 0);
}

const spaceWidth = 4;

/** 箱の文字（13px の太字）の、およその幅。自動整列で使う、箱と線のラベルの大きさを見積もる。 */
export function measureText(text: string): number {
  return Array.from(text).reduce((sum, character) => {
    if (character === " ") return sum + spaceWidth;
    return sum + (isNarrowCharacter(character) ? 7.5 : 13);
  }, 0);
}

export function isNarrowCharacter(character: string): boolean {
  const codePoint = character.codePointAt(0) ?? 0;

  return codePoint <= 0xff || (codePoint >= 0xff61 && codePoint <= 0xff9f);
}
