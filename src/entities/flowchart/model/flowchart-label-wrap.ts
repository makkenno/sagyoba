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
      used += spaceWidth;
      continue;
    }

    const width = measureText(word);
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

const spaceWidth = 4;

/** 箱の文字（13px の太字）の、およその幅。 */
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
