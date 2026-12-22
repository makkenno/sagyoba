import { z } from "zod";
import { SubfolderSchema } from "./folders.ts";
import {
  FileRevisionSchema,
  FileTextSchema,
  SyncedFileNameSchema,
  WrittenAtSchema,
} from "./values.ts";

export const SyncedFileSchema = z
  .object({
    name: SyncedFileNameSchema,
    revision: FileRevisionSchema,
    text: FileTextSchema,
    /** ディスクのファイルが、最後に書かれた時刻。 */
    writtenAt: WrittenAtSchema,
  })
  .readonly();
export type SyncedFile = z.infer<typeof SyncedFileSchema>;

/** ファイルの、ある版の中身。書かれた時刻が違っても、中身が同じなら同じ版。 */
export type FileVersion = Omit<SyncedFile, "writtenAt">;

/** 画面からサーバーに頼む、ファイルの書き込み。 */
export const FileWriteRequestSchema = z
  .object({
    /** 編集のもとにした版。今のファイルと違えば書かない。新しく作るときは undefined。 */
    baseRevision: FileRevisionSchema.optional(),
    /** 新しく作るときに入れるフォルダ。もうあるファイルは、今の場所のまま書く。 */
    folder: SubfolderSchema.optional(),
    name: SyncedFileNameSchema,
    text: FileTextSchema,
  })
  .readonly();
export type FileWriteRequest = z.infer<typeof FileWriteRequestSchema>;
