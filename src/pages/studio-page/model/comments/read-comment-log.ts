import { parseCommentLog, type CommentLog } from "#shared/comment-log.ts";
import type { CommentLines, SyncedFileName } from "#shared/values.ts";

type ReadLog = { readonly log: CommentLog; readonly text: CommentLines };

const readLogs = new Map<SyncedFileName, ReadLog>();

/**
 * ファイルのコメントを読む。中身が前と同じなら、前に読んだものを返す。
 * 画面は描くたびに全部のファイルのコメントを使うので、変わったファイルだけを読み直す。
 */
export function readCommentLog(fileName: SyncedFileName, text: CommentLines): CommentLog {
  const last = readLogs.get(fileName);
  if (last?.text === text) return last.log;
  const log = parseCommentLog(text);
  readLogs.set(fileName, { log, text });
  return log;
}
