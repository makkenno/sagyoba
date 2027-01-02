export type TextMatch = { readonly from: number; readonly to: number };

/** 文の中で、言葉のある所をすべて探す。大文字と小文字、濁点の持ち方の違いは、同じものとして比べる。 */
export function findInText(text: string, words: string): readonly TextMatch[] {
  if (words === "") return [];
  return [...text.matchAll(toPattern(words))].map(({ 0: found, index }) => ({
    from: index,
    to: index + found.length,
  }));
}

/** 文のほうを直して比べると位置がずれるので、どちらの持ち方にも合う式にする。 */
function toPattern(words: string): RegExp {
  const source = Array.from(words.normalize("NFC"), (character) => {
    const split = character.normalize("NFD");
    const one = escapeSign(character);
    return split === character ? one : `(?:${one}|${split})`;
  }).join("");
  // 「塚」の異体字などは、そろえると別の字になる。打ったままの字でも探す。
  return new RegExp(`${source}|${Array.from(words, escapeSign).join("")}`, "giu");
}

function escapeSign(character: string): string {
  return /[$()*+./?[\\\]^{|}]/u.test(character) ? `\\${character}` : character;
}
