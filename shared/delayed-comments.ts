/** 後で送るコメント。時刻が来るまでは、コメントのファイルに書かず、AI にも渡さない。 */
import { z } from "zod";
import { CommentTargetSchema } from "./comment-line-schemas.ts";
import {
  CommentIdSchema,
  CommentTextSchema,
  SyncedFileNameSchema,
  WrittenAtSchema,
} from "./values.ts";

/** 送ったときの置き場所。前からある会話への返事か、新しい会話。 */
const DelayedPlaceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("reply"), thread: CommentIdSchema }).readonly(),
  z.object({ kind: z.literal("start"), on: CommentTargetSchema }).readonly(),
]);
export type DelayedPlace = z.infer<typeof DelayedPlaceSchema>;

export const DelayedCommentSchema = z
  .object({
    /** 送ると、そのままコメントの ID になる。 */
    id: CommentIdSchema,
    /** コメントを付けるファイル。 */
    name: SyncedFileNameSchema,
    place: DelayedPlaceSchema,
    sendAt: WrittenAtSchema,
    text: CommentTextSchema,
  })
  .readonly();
export type DelayedComment = z.infer<typeof DelayedCommentSchema>;

/** 後で送るコメントを足す、取り消す、すぐに送る。 */
export const DelayedCommentChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("add"), comment: DelayedCommentSchema }).readonly(),
  z.object({ action: z.enum(["cancel", "send"]), id: CommentIdSchema }).readonly(),
]);
export type DelayedCommentChange = z.infer<typeof DelayedCommentChangeSchema>;
