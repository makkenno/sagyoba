import { parseCommentLog } from "#shared/comment-log.ts";
import type { ReviewDraftChange, ReviewRequest } from "#shared/review-drafts.ts";
import type { Clock } from "../../../shared/clock.ts";
import { toWrittenAt } from "../../../shared/values.ts";
import type { Comments } from "../../comments/public.ts";
import type { Files } from "../../files/public.ts";
import { toReviewLines } from "../domain/review-lines.ts";
import type { ReviewDraftRepository } from "./ports.ts";

interface ReviewDraftsOptions {
  readonly clock: Pick<Clock, "now">;
  readonly comments: Pick<Comments, "appendByPerson" | "read">;
  readonly files: Pick<Files, "read">;
  readonly repository: ReviewDraftRepository;
}

/** 差分に書いた下書きをためておき、頼まれたら、1つの依頼として AI に渡す。 */
export const createReviewDrafts = ({ clock, comments, files, repository }: ReviewDraftsOptions) => {
  const send = async ({ drafts: chosen, name, ...request }: ReviewRequest): Promise<void> => {
    // 消したファイルにはコメントを付けられない。下書きは残し、元に戻されたら送れるようにする。
    if ((await files.read(name)) === undefined) {
      return;
    }
    const saved = await repository.list();
    const drafts = saved.filter((draft) => draft.name === name && chosen.includes(draft.id));
    const { text } = await comments.read(name);
    const lines = toReviewLines(drafts, request, parseCommentLog(text), toWrittenAt(clock.now()));
    if (lines !== undefined) {
      await comments.appendByPerson({ name, text: lines });
    }
    const sent = new Set(drafts.map(({ id }) => id));
    await repository.update((current) => current.filter(({ id }) => !sent.has(id)));
  };

  return {
    change: async (change: ReviewDraftChange): Promise<void> => {
      if (change.action === "send") {
        await send(change);
        return;
      }
      await repository.update((drafts) => {
        if (change.action === "remove") {
          return drafts.filter(({ id }) => id !== change.id);
        }
        const { draft } = change;
        return drafts.some(({ id }) => id === draft.id)
          ? drafts.map((current) => (current.id === draft.id ? draft : current))
          : [...drafts, draft];
      });
    },
    list: repository.list,
  };
};

export type ReviewDrafts = ReturnType<typeof createReviewDrafts>;
