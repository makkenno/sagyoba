import type { StudioFile } from "../../../../entities/flowchart";
import type { Answers } from "#shared/sync-protocol.ts";
import { AnswerKeySchema, AnswerTextSchema, type SyncedFileName } from "#shared/values.ts";
import type { AnswerStore } from "./answer-store";
import { toFileStem } from "./file-identity";

/** 表に付けた名前の置き場所。TSV には名前を書く所がないので、色を付ける列と同じ所に残す。 */
export type TableTitleStore = Pick<AnswerStore, "read" | "write">;

const titleKey = AnswerKeySchema.parse("title");
const nameColumnKey = AnswerKeySchema.parse("nameColumn");

/** HTML では、同じ名前の入力欄に書いた文かもしれないので、表だけで使う。 */
export function isTableFile(name: string): boolean {
  return name.endsWith(".tsv");
}

/** 表に付けた名前。付けていなければ、ファイルの名前。 */
export function readTableTitle(store: TableTitleStore, name: SyncedFileName): string {
  const title = store.read(name)[titleKey];
  return typeof title === "string" && title.trim() !== "" ? title : toFileStem(name);
}

/** 行の名前になる列。1列目なら undefined。 */
function readNameColumn(store: TableTitleStore, name: SyncedFileName): string | undefined {
  const column = store.read(name)[nameColumnKey];
  return typeof column === "string" && column !== "" ? column : undefined;
}

/** 表の、ファイルの外に残してあるもの。 */
export function readTableNames(store: TableTitleStore, name: SyncedFileName) {
  return { nameColumn: readNameColumn(store, name), title: readTableTitle(store, name) };
}

export type TableNames = ReturnType<typeof readTableNames>;

export function hasSameNames(left: TableNames, right: TableNames): boolean {
  return left.title === right.title && left.nameColumn === right.nameColumn;
}

/** 画面で変えた、表の名前と、行の名前になる列を残す。 */
export function keepTableNames(store: TableTitleStore, name: SyncedFileName, file: StudioFile) {
  if (file.type !== "table") return;
  const saved = readTableNames(store, name);
  const { nameColumn, title } = file;
  const answers = {
    ...(title === saved.title ? {} : { [titleKey]: AnswerTextSchema.parse(title) }),
    ...(nameColumn === saved.nameColumn
      ? {}
      : { [nameColumnKey]: AnswerTextSchema.parse(nameColumn ?? "") }),
  };
  if (Object.keys(answers).length > 0) store.write({ answers, name });
}

/** 読んだファイルが表なら、残してあるものを付ける。 */
export function withTableNames(
  store: TableTitleStore,
  file: StudioFile,
  name: SyncedFileName,
): StudioFile {
  return file.type === "table" ? { ...file, ...readTableNames(store, name) } : file;
}

/** 複製に写すもの。複製には別の名前が付くので、表の名前は写さない。 */
export function toCopiedAnswers(name: SyncedFileName, answers: Answers): Answers {
  return isTableFile(name)
    ? Object.fromEntries(Object.entries(answers).filter(([key]) => key !== titleKey))
    : answers;
}
