import { z } from "zod";
import { FileTextSchema, SyncedFileNameSchema, WrittenAtSchema } from "./values.ts";

/** 削除したものを、自動で消すまでの日数。never は消さない。 */
export const TrashKeepSchema = z.enum(["7", "30", "90", "never"]);
export type TrashKeep = z.infer<typeof TrashKeepSchema>;

export const ItemCountSchema = z.int().min(0).brand<"ItemCount">();
export const ByteCountSchema = z.int().min(0).brand<"ByteCount">();
export type ByteCount = z.infer<typeof ByteCountSchema>;

const StoredAmountSchema = z.object({ bytes: ByteCountSchema, count: ItemCountSchema }).readonly();
export type StoredAmount = z.infer<typeof StoredAmountSchema>;

export const TrashStatusSchema = z
  .object({
    /** ごみ箱のファイル。大きさには、付いていたコメントと、そこだけで使う画像も入れる。 */
    files: StoredAmountSchema,
    keep: TrashKeepSchema,
    /** コメントを消したなどで、どこからも使われていない画像。 */
    unusedImages: StoredAmountSchema,
  })
  .readonly();
export type TrashStatus = z.infer<typeof TrashStatusSchema>;

/** ごみ箱の様子を読む、空にする、消すまでの日数を変える。 */
export const TrashChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["empty", "read"]) }).readonly(),
  z.object({ action: z.literal("keep"), keep: TrashKeepSchema }).readonly(),
]);
export type TrashChange = z.infer<typeof TrashChangeSchema>;

/** ごみ箱のファイルを指す値。ごみ箱のフォルダでの、時刻の付いた名前。 */
export const TrashFileIdSchema = z.string().min(1).max(400).brand<"TrashFileId">();
export type TrashFileId = z.infer<typeof TrashFileIdSchema>;

const TrashedFileSchema = z
  .object({
    id: TrashFileIdSchema,
    /** 消す前の名前。 */
    name: SyncedFileNameSchema,
    trashedAt: WrittenAtSchema,
  })
  .readonly();
export type TrashedFile = z.infer<typeof TrashedFileSchema>;

/** ごみ箱のファイルの一覧か中身を読む、元に戻す。 */
export const TrashFileRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }).readonly(),
  z.object({ action: z.enum(["read", "restore"]), id: TrashFileIdSchema }).readonly(),
]);
export type TrashFileRequest = z.infer<typeof TrashFileRequestSchema>;

/** ごみ箱のファイルについての返事。 */
export const TrashFileReplySchema = z.discriminatedUnion("kind", [
  /** 新しく消したものから並べる。 */
  z.object({ files: z.array(TrashedFileSchema).readonly(), kind: z.literal("list") }).readonly(),
  /** 中身。ないか、大きすぎて読めなければ、text がない。 */
  z
    .object({ id: TrashFileIdSchema, kind: z.literal("text"), text: FileTextSchema.optional() })
    .readonly(),
  /** 元に戻した結果と、残ったもの。name は戻した後の名前で、戻せなければない。 */
  z
    .object({
      files: z.array(TrashedFileSchema).readonly(),
      id: TrashFileIdSchema,
      kind: z.literal("restored"),
      name: SyncedFileNameSchema.optional(),
    })
    .readonly(),
]);
export type TrashFileReply = z.infer<typeof TrashFileReplySchema>;
