import path from "node:path";
import { parseCommentLog } from "#shared/comment-log.ts";
import type { FileLayout } from "#shared/folders.ts";
import { answerFolder, commentFolder } from "#shared/sync-protocol.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import { readFolderText } from "../../../adapters/read-text.ts";
import { listStoredFiles } from "./stored-files.ts";

/** コメントのファイルの、消していないコメントの文と、AI がしたことの ID。読めない行は、使っているかもしれないので残す。 */
const toShownComments = (text: string): string => {
  const { threads, unreadableLines } = parseCommentLog(CommentLinesSchema.parse(text));
  const lines = text.split("\n");
  return [
    ...threads.flatMap(({ messages }) =>
      messages.flatMap(({ steps, text: words }) => [words, steps?.id ?? ""]),
    ),
    ...unreadableLines.map((line) => lines[line - 1] ?? ""),
  ].join("\n");
};

/** 大きすぎて読めないファイルがあれば失敗する。飛ばすと、使っている画像を消してしまう。 */
const readShownText = async (target: string): Promise<string> => {
  const text = (await readFolderText(target)) ?? "";
  return target.endsWith(".jsonl") ? toShownComments(text) : text;
};

const readFolderTexts = async (folder: string): Promise<readonly string[]> => {
  const files = await listStoredFiles(folder);
  return await Promise.all(
    files.map(async ({ name }) => await readShownText(path.join(folder, name))),
  );
};

/** ごみ箱の外で、画像の名前が書いてあるかもしれない文。 */
export const readFileTexts = async (
  directory: string,
  { places, repeated }: FileLayout,
): Promise<readonly string[]> => {
  const files = [...places, ...repeated].map(({ folder, name }) =>
    path.join(directory, folder ?? "", name),
  );
  const texts = await Promise.all([
    Promise.all(files.map(async (file) => await readShownText(file))),
    readFolderTexts(path.join(directory, commentFolder)),
    readFolderTexts(path.join(directory, answerFolder)),
  ]);
  return texts.flat();
};

export const readTrashTexts = readFolderTexts;
