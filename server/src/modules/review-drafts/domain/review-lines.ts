import type { CommentLog } from "#shared/comment-log.ts";
import type { ReviewDraft, ReviewRequest } from "#shared/review-drafts.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import type { CommentLines, WrittenAt } from "#shared/values.ts";

/**
 * まとめて頼む行。全体を頼む会話を先に書き、そこに、下書きから作る会話の ID を並べる。
 * 前に送ったのに残っていた下書きは、2度書かない。書くものがなければ undefined。
 */
export const toReviewLines = (
  drafts: readonly ReviewDraft[],
  { id: request, text }: Pick<ReviewRequest, "id" | "text">,
  { deletedThreads, threads }: CommentLog,
  at: WrittenAt,
): CommentLines | undefined => {
  const sent = new Set([...threads, ...deletedThreads].map(({ id }) => id));
  const unsent = drafts.filter(({ id }) => !sent.has(id));
  if (unsent.length === 0) {
    return undefined;
  }
  const records = [
    { id: request, review: unsent.map(({ id }) => id), text },
    ...unsent.map((draft) => ({ id: draft.id, on: draft.on, text: draft.text })),
  ];
  return CommentLinesSchema.parse(
    records.map((record) => `${JSON.stringify({ at, by: "user", ...record })}\n`).join(""),
  );
};
