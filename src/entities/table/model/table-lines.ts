/** tsv の行ごとの、書いてあるままのセル。 */
export type Lines = readonly (readonly string[])[];

/** 最後の改行は、行の終わり。その後ろに空の行があるとは数えない。 */
export function toLines(text: string): Lines {
  if (text === "") return [];
  return text
    .replace(/\n$/u, "")
    .split("\n")
    .map((line) => line.split("\t"));
}

/** 足りないセルを、空で埋める。 */
export function pad(cells: readonly string[], length: number): readonly string[] {
  return Array.from({ length: Math.max(length, cells.length) }, (_, index) => cells[index] ?? "");
}
