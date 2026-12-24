import { readDiffPath, readGitLinePath, unquote } from "./diff-path.ts";
import {
  DiffLineCountSchema,
  DiffLineNumberSchema,
  DiffLineTextSchema,
  DiffPathSchema,
  DiffSourceValueSchema,
  RawLineSchema,
  type DiffLineCount,
  type DiffLineNumber,
  type DiffLineText,
  type DiffPath,
  type DiffSourceValue,
  type RawLine,
} from "./diff-values.ts";

export type DiffLine = {
  /** 変更後のファイルの行番号。消した行にはない。 */
  readonly after?: DiffLineNumber | undefined;
  /** 変更前のファイルの行番号。足した行にはない。 */
  readonly before?: DiffLineNumber | undefined;
  /** note は、ファイルの行ではなく「末尾に改行がない」などの注記。 */
  readonly kind: "added" | "context" | "note" | "removed";
  readonly text: DiffLineText;
};

type DiffHunk = { readonly heading: DiffLineText; readonly lines: readonly DiffLine[] };

export type DiffFile = {
  readonly addedCount: DiffLineCount;
  /** 行として出せない中身。combined は、マージの差分のように比較元が2つ以上あるもの。 */
  readonly hidden?: "binary" | "combined" | undefined;
  readonly hunks: readonly DiffHunk[];
  readonly path: DiffPath;
  /** 名前が変わったか、コピーしたファイルの、元の名前。 */
  readonly previousPath?: DiffPath | undefined;
  readonly removedCount: DiffLineCount;
  readonly status: "added" | "copied" | "modified" | "removed" | "renamed";
};

/** 差分の先頭に `# pr: …` の形で書く、PR の情報。どれも省略できる。 */
export type DiffSource = {
  /** 比較元のコミット。 */
  readonly base?: DiffSourceValue | undefined;
  /** 比較先のコミット。 */
  readonly head?: DiffSourceValue | undefined;
  /** PR の URL。 */
  readonly pr?: DiffSourceValue | undefined;
  /** この PC にある、リポジトリの場所。 */
  readonly repo?: DiffSourceValue | undefined;
  readonly title?: DiffSourceValue | undefined;
};

type Mutable<T> = { -readonly [Key in keyof T]: T[Key] };
type OpenHunk = { readonly heading: DiffLineText; readonly lines: DiffLine[] };
type OpenFile = Mutable<Omit<DiffFile, "hunks">> & { readonly hunks: OpenHunk[] };

/** 読んでいる塊の、次の行番号と、残りの行の数。 */
type Cursor = {
  after: DiffLineNumber;
  afterLeft: DiffLineCount;
  before: DiffLineNumber;
  beforeLeft: DiffLineCount;
};

/** 塊の始まりの行に書いてある数。 */
type HunkGroups = {
  readonly after?: unknown;
  readonly afterSize?: unknown;
  readonly before?: unknown;
  readonly beforeSize?: unknown;
};

const sourcePattern = /^# (?<key>base|head|pr|repo|title):[ \t]*(?<value>\S.*)$/gmu;
/** 最初のファイルの始まり。これより前が、先頭の欄。 */
export const fileStartPattern = /^(?:diff --(?:git|cc|combined) |--- )/mu;
const hunkPattern =
  /^@@ -(?<before>\d+)(?:,(?<beforeSize>\d+))? \+(?<after>\d+)(?:,(?<afterSize>\d+))? @@/u;

/** 差分の先頭の欄を読む。最初のファイルより後ろの行は見ない。 */
export function readDiffSource(written: unknown): DiffSource {
  const text = String(written);
  const start = text.search(fileStartPattern);
  const lines = (start === -1 ? text : text.slice(0, start)).matchAll(sourcePattern);
  return Object.fromEntries(
    Array.from(
      lines,
      ({ groups }) => [String(groups?.key), DiffSourceValueSchema.parse(groups?.value)] as const,
    ),
  );
}

/** `git diff` や `gh pr diff` の出力を、ファイルと行に分ける。読めない行は飛ばす。 */
export function readDiffFiles(text: unknown): readonly DiffFile[] {
  const files: OpenFile[] = [];
  let cursor: Cursor = toCursor({});
  for (const written of String(text).split("\n")) {
    const line = RawLineSchema.parse(written);
    if (!addLine(line, files.at(-1), cursor)) {
      cursor = readOutside(RawLineSchema.parse(line.replace(/\r$/u, "")), files);
    }
  }
  return files;
}

/** 塊の中の行なら足す。塊の外の行なら false。 */
function addLine(written: RawLine, file: OpenFile | undefined, cursor: Cursor): boolean {
  const hunk = file?.hunks.at(-1);
  const line = hunk === undefined ? undefined : readLine(written, cursor);
  if (file === undefined || line === undefined) return false;
  hunk?.lines.push(line);
  if (line.kind === "added") file.addedCount = DiffLineCountSchema.parse(file.addedCount + 1);
  if (line.kind === "removed") {
    file.removedCount = DiffLineCountSchema.parse(file.removedCount + 1);
  }
  return true;
}

/** 塊の中の1行。塊の行を読み終えていれば undefined。中身が `--- ` で始まる行も、行の数で見分けられる。 */
function readLine(line: RawLine, cursor: Cursor): DiffLine | undefined {
  const text = DiffLineTextSchema.parse(line.slice(1).replace(/\r$/u, ""));
  // 行末の空白を消した差分では、変わっていない空の行から、先頭の空白も消えている。
  const mark = line.trim() === "" ? " " : line[0];
  if (mark === "\\") return { kind: "note", text: DiffLineTextSchema.parse(text.trim()) };
  if (mark === "+") return readAdded(text, cursor);
  if (mark === "-") return readRemoved(text, cursor);
  if (mark !== " " || cursor.afterLeft === 0 || cursor.beforeLeft === 0) return undefined;
  return { after: takeAfter(cursor), before: takeBefore(cursor), kind: "context", text };
}

function readAdded(text: DiffLineText, cursor: Cursor): DiffLine | undefined {
  return cursor.afterLeft === 0 ? undefined : { after: takeAfter(cursor), kind: "added", text };
}

function readRemoved(text: DiffLineText, cursor: Cursor): DiffLine | undefined {
  return cursor.beforeLeft === 0
    ? undefined
    : { before: takeBefore(cursor), kind: "removed", text };
}

function takeAfter(cursor: Cursor): DiffLineNumber {
  const { after } = cursor;
  cursor.after = DiffLineNumberSchema.parse(after + 1);
  cursor.afterLeft = DiffLineCountSchema.parse(cursor.afterLeft - 1);
  return after;
}

function takeBefore(cursor: Cursor): DiffLineNumber {
  const { before } = cursor;
  cursor.before = DiffLineNumberSchema.parse(before + 1);
  cursor.beforeLeft = DiffLineCountSchema.parse(cursor.beforeLeft - 1);
  return before;
}

/** 塊の外の行を読み、次の塊の始まりを返す。 */
function readOutside(line: RawLine, files: OpenFile[]): Cursor {
  const started = startFile(line, files.at(-1));
  if (started !== undefined) files.push(started);
  const file = files.at(-1);
  const groups = hunkPattern.exec(line)?.groups;
  if (groups === undefined) {
    if (file !== undefined) readFileLine(line, file);
    return toCursor({});
  }
  file?.hunks.push({ heading: DiffLineTextSchema.parse(line), lines: [] });
  return toCursor(groups);
}

/** 次のファイルの始まりの行なら、そのファイル。`diff --git` の行がない差分では、`---` の行から始まる。 */
function startFile(line: RawLine, last: OpenFile | undefined): OpenFile | undefined {
  if (line.startsWith("diff --")) return toFile(readGitLinePath(line));
  const isPlainStart = line.startsWith("--- ") && last?.hunks.length !== 0;
  return isPlainStart
    ? toFile(readDiffPath(RawLineSchema.parse(line.slice(4))) ?? DiffPathSchema.parse(""))
    : undefined;
}

function toCursor(groups: HunkGroups): Cursor {
  const { after, afterSize = "1", before, beforeSize = "1" } = groups;
  return {
    after: DiffLineNumberSchema.parse(Number(after ?? 0)),
    afterLeft: DiffLineCountSchema.parse(after === undefined ? 0 : Number(afterSize)),
    before: DiffLineNumberSchema.parse(Number(before ?? 0)),
    beforeLeft: DiffLineCountSchema.parse(before === undefined ? 0 : Number(beforeSize)),
  };
}

function toFile(path: DiffPath): OpenFile {
  const none = DiffLineCountSchema.parse(0);
  return { addedCount: none, hunks: [], path, removedCount: none, status: "modified" };
}

/** ファイルの説明の行と、その行から分かること。 */
const fileLines: readonly (readonly [string, (rest: RawLine) => Partial<OpenFile>])[] = [
  ["new file mode ", () => ({ status: "added" })],
  ["deleted file mode ", () => ({ status: "removed" })],
  ["rename from ", (rest) => ({ previousPath: unquote(rest), status: "renamed" })],
  ["rename to ", (rest) => ({ path: unquote(rest) })],
  ["copy from ", (rest) => ({ previousPath: unquote(rest), status: "copied" })],
  ["copy to ", (rest) => ({ path: unquote(rest) })],
  ["--- ", (rest) => toSide(readDiffPath(rest), "added")],
  ["+++ ", (rest) => toSide(readDiffPath(rest), "removed")],
  ["Binary files ", () => ({ hidden: "binary" })],
  ["GIT binary patch", () => ({ hidden: "binary" })],
  ["@@@", () => ({ hidden: "combined" })],
];

function toSide(path: DiffPath | undefined, status: DiffFile["status"]): Partial<OpenFile> {
  return path === undefined ? { status } : { path };
}

function readFileLine(line: RawLine, file: OpenFile): void {
  const found = fileLines.find(([start]) => line.startsWith(start));
  if (found !== undefined)
    Object.assign(file, found[1](RawLineSchema.parse(line.slice(found[0].length))));
}
