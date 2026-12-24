import type { ReviewDraft } from "#shared/review-drafts.ts";

/** レビューの下書きの置き場所。図のフォルダごとに覚える。 */
export interface ReviewDraftRepository {
  /** 書いた順。 */
  readonly list: () => Promise<readonly ReviewDraft[]>;
  readonly update: (
    change: (drafts: readonly ReviewDraft[]) => readonly ReviewDraft[],
  ) => Promise<void>;
}
