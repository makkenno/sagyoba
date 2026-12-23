import type { CommentTarget } from "#shared/comment-log.ts";
import { findDiffRows, toDiffRows } from "#shared/diff-lines.ts";
import type { DiffLinesTarget, DiffRow, DiffRowRange } from "#shared/diff-lines.ts";
import { readDiffFiles, readDiffSource } from "#shared/diff-text.ts";
import { showInvisible } from "#shared/show-invisible.ts";
import type { FileText, ShownText } from "#shared/values.ts";

/** 付けた行の、前と後ろに添える行の数。 */
const surroundingCount = 10;

/** 添える行の数の上限。ファイルの全部を選んでも、AI に渡す文が長くなりすぎないようにする。 */
const maxCount = 200;

/** 1行に添える文字の数の上限。圧縮したコードのような長い行に備える。 */
const maxLength = 500;

/** 差分に付いた会話に添える、PR の情報と、付けた行のまわり。 */
export interface DiffExcerpt {
  readonly base?: ShownText | undefined;
  readonly head?: ShownText | undefined;
  readonly lines?: ShownText | undefined;
  readonly pr?: ShownText | undefined;
  readonly repo?: ShownText | undefined;
}

const marks = { added: "+", context: " ", note: "\\", removed: "-" } as const;

const toShortText = (text: DiffRow["text"]) =>
  text.length > maxLength
    ? `${text.slice(0, maxLength)} … (${String(text.length - maxLength)} more characters)`
    : text;

const toRowText = (row: DiffRow, isMeant: boolean) => {
  if (row.kind === "heading") {
    return toShortText(row.text);
  }
  const numbers = [row.before, row.after].map((line) => String(line ?? "").padStart(5));
  return `${isMeant ? ">" : " "}${numbers.join(" ")} ${marks[row.kind]}${toShortText(row.text)}`;
};

/** 付けた行と、その前後。長ければ、後ろを省く。 */
const toLines = (rows: readonly DiffRow[], { from, to }: DiffRowRange) => {
  const start = Math.max(0, from - surroundingCount);
  const end = Math.min(rows.length, to + surroundingCount + 1);
  const shown = rows
    .slice(start, Math.min(end, start + maxCount))
    .map((row, index) => toRowText(row, start + index >= from && start + index <= to));
  const rest = end - start - shown.length;
  return [...shown, ...(rest > 0 ? [`… (${String(rest)} more lines)`] : [])].join("\n");
};

/** 同じファイルが2度出てくる差分もあるので、行の見つかるほうを使う。 */
const findLines = (text: FileText, on: DiffLinesTarget) => {
  const [found] = readDiffFiles(text)
    .filter(({ path }) => path === on.path)
    .flatMap((file) => {
      const rows = toDiffRows(file);
      const range = findDiffRows(rows, on);
      return range === undefined ? [] : [toLines(rows, range)];
    });
  return found;
};

const toShown = (text: unknown): ShownText | undefined =>
  text === undefined ? undefined : showInvisible(text);

/** AI がファイルを開かなくても、どこの何を聞かれているかが分かるようにする。 */
export const toDiffExcerpt = (text: FileText, on: CommentTarget): DiffExcerpt => {
  const { base, head, pr, repo } = readDiffSource(text);
  const lines = typeof on === "object" && "path" in on ? findLines(text, on) : undefined;
  // oxlint-disable sort-keys
  return {
    pr: toShown(pr),
    repo: toShown(repo),
    base: toShown(base),
    head: toShown(head),
    lines: toShown(lines),
  };
  // oxlint-enable sort-keys
};
