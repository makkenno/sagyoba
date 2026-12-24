/** 差分を読みながらためる、レビューの下書き。まとめて頼むまでは、コメントのファイルに書かず、AI にも渡さない。 */
import { z } from "zod";
import { DiffLinesTargetSchema } from "./comment-line-schemas.ts";
import { CommentIdSchema, CommentTextSchema, SyncedFileNameSchema } from "./values.ts";

export const ReviewDraftSchema = z
  .object({
    /** 送ると、そのまま会話の ID になる。 */
    id: CommentIdSchema,
    /** 差分のファイル。 */
    name: SyncedFileNameSchema,
    on: DiffLinesTargetSchema,
    text: CommentTextSchema,
  })
  .readonly();
export type ReviewDraft = z.infer<typeof ReviewDraftSchema>;

/** 下書きを足すか書き直す、消す、まとめて頼む。 */
export const ReviewDraftChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("put"), draft: ReviewDraftSchema }).readonly(),
  z.object({ action: z.literal("remove"), id: CommentIdSchema }).readonly(),
  z
    .object({
      action: z.literal("send"),
      /** 頼む下書き。画面に出ていたものだけを送る。 */
      drafts: z.array(CommentIdSchema).min(1).readonly(),
      /** 全体を頼む会話の ID。 */
      id: CommentIdSchema,
      name: SyncedFileNameSchema,
      text: CommentTextSchema,
    })
    .readonly(),
]);
export type ReviewDraftChange = z.infer<typeof ReviewDraftChangeSchema>;
export type ReviewRequest = Extract<ReviewDraftChange, { readonly action: "send" }>;
