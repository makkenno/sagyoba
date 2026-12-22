import { z } from "zod";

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
