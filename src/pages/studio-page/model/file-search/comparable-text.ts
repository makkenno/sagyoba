/** 大文字と小文字、濁点の持ち方の違いを、同じものとして比べる。 */
export function toComparable(text: string): string {
  return text.normalize("NFC").toLowerCase();
}

/** 空白で区切った言葉。どれも含むものを探す。 */
export function toSearchWords(query: string): readonly string[] {
  return [...new Set(toComparable(query).split(/\s+/u))].filter((word) => word !== "");
}

/** 長い言葉を先に比べて、短い言葉の所で切れないようにする。 */
export function toWordPattern(words: readonly string[]): RegExp {
  const parts = words
    .toSorted((left, right) => right.length - left.length)
    .map((word) => word.replaceAll(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`));
  return new RegExp(`(${parts.join("|")})`, "iu");
}
