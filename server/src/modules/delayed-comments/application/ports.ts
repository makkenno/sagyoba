import type { DelayedComment } from "#shared/delayed-comments.ts";
import type { CommentId } from "#shared/values.ts";

/** 後で送るコメントの置き場所。図のフォルダごとに覚える。 */
export interface DelayedCommentRepository {
  readonly add: (comment: DelayedComment) => Promise<void>;
  /** 送る時刻の早い順。引き受けたものは含まない。 */
  readonly list: () => Promise<readonly DelayedComment[]>;
  /** 引き受けたまま送り終えなかったものを、一覧に戻す。 */
  readonly recover: () => Promise<void>;
  readonly remove: (id: CommentId) => Promise<void>;
  /**
   * 引き受けて送る。もう引き受けられていたら、何もしない。送れなければ、一覧に戻す。
   * 同じフォルダを開いた Sagyoba がいくつあっても、1回だけ送るために使う。
   */
  readonly take: (id: CommentId, send: () => Promise<void>) => Promise<void>;
}
