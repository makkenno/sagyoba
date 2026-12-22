import { lstat, readFile } from "node:fs/promises";
import { showInvisible } from "#shared/show-invisible.ts";
import { WrittenAtSchema } from "#shared/values.ts";
import type { WrittenAt } from "#shared/values.ts";
import { say } from "./system-language.ts";

const megabyte = 1024 * 1024;

/** 図のフォルダのファイルを読む大きさの上限（MB）。画面から届く知らせの上限と同じ。 */
const maxFolderFileMegabytes = 16;

/** 大きすぎて読まなかった。 */
class FileTooLargeError extends Error {
  override readonly name = "FileTooLargeError";
}

/** 図のフォルダの中のファイルの中身。なければ undefined。大きすぎれば読まずに失敗する。 */
export const readFolderBytes = async (
  target: string,
  maxMegabytes: number,
): Promise<Buffer | undefined> => {
  try {
    // フォルダの外を指すシンボリックリンクは読まない。
    const status = await lstat(target);
    if (!status.isFile()) {
      return undefined;
    }
    if (status.size > maxMegabytes * megabyte) {
      throw new FileTooLargeError(
        say({
          en: `Sagyoba did not read ${showInvisible(target)} because it is larger than ${String(maxMegabytes)} MB.`,
          ja: `${showInvisible(target)} は ${String(maxMegabytes)} MB を超えているので、読みませんでした。`,
        }),
      );
    }
    return await readFile(target);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
};

/** ファイルが最後に書かれた時刻。なければ undefined。 */
export const readWrittenAt = async (target: string): Promise<WrittenAt | undefined> => {
  try {
    const { mtime } = await lstat(target);
    return WrittenAtSchema.parse(mtime.toISOString());
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return undefined;
    }
    throw error;
  }
};

/** ファイルの中身。なければ undefined。 */
export const readText = async (target: string): Promise<string | undefined> => {
  const bytes = await readFolderBytes(target, Infinity);
  return bytes?.toString("utf-8");
};

/**
 * 図のフォルダの中のファイルの中身。なければ undefined。
 * もらったフォルダに大きなファイルがあっても、サーバーが止まらないよう、大きすぎれば読まずに失敗する。
 */
export const readFolderText = async (
  target: string,
  maxMegabytes = maxFolderFileMegabytes,
): Promise<string | undefined> => {
  const bytes = await readFolderBytes(target, maxMegabytes);
  return bytes?.toString("utf-8");
};

/** 一覧は何度も読むので、同じ知らせは1回だけ出す。 */
const reported = new Set<string>();

/** 1つずつ読む。大きすぎるものは、端末に知らせて飛ばし、ほかは読む。 */
export const readEach = async <Name, Read>(
  names: readonly Name[],
  read: (name: Name) => Promise<Read>,
): Promise<readonly Read[]> => {
  const found = await Promise.all(
    names.map(async (name): Promise<readonly Read[]> => {
      try {
        return [await read(name)];
      } catch (error) {
        if (!(error instanceof FileTooLargeError)) {
          throw error;
        }
        if (!reported.has(error.message)) {
          reported.add(error.message);
          console.error(error.message);
        }
        return [];
      }
    }),
  );
  return found.flat();
};
