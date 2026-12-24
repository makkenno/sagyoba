/** まだ AI に渡していないコメントの、画面とサーバーのやり取り。 */
import { z } from "zod";
import { DelayedCommentChangeSchema, DelayedCommentSchema } from "./delayed-comments.ts";
import { ReviewDraftChangeSchema, ReviewDraftSchema } from "./review-drafts.ts";

export const unsentFields = {
  /** 時刻が来るのを待っているコメント。送る時刻の早い順。 */
  delayedComments: z.array(DelayedCommentSchema).readonly(),
  /** まとめて頼むまでためている、レビューの下書き。書いた順。 */
  reviewDrafts: z.array(ReviewDraftSchema).readonly(),
};

export const DelayedMessageSchema = z
  .object({ data: DelayedCommentChangeSchema, type: z.literal("delayed-comment") })
  .readonly();

export const ReviewDraftMessageSchema = z
  .object({ data: ReviewDraftChangeSchema, type: z.literal("review-draft") })
  .readonly();
