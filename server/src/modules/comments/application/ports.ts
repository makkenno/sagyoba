import type { AiActivity } from "#shared/ai-activity.ts";
import type { AiPresence, SyncedComments } from "#shared/sync-protocol.ts";
import type { AiName, FileText, SyncedFileName } from "#shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";
import type { MessageKey } from "../domain/unconfirmed.ts";

/** 図ごとのコメントの置き場所。 */
export interface CommentRepository {
  /** 行を後ろに足す。前の行は書き直さない。 */
  readonly append: (lines: SyncedComments) => Promise<void>;
  readonly list: () => Promise<readonly SyncedComments[]>;
  readonly move: (name: SyncedFileName, target: FilePath) => Promise<void>;
  readonly prepare: () => Promise<void>;
  readonly read: (name: SyncedFileName) => Promise<SyncedComments>;
}

/** コメントの付いたファイルの中身を読む。なければ undefined。 */
export type ReadFile = (name: SyncedFileName) => Promise<FileText | undefined>;

/** この PC の画面で人が書いたか、確かめたコメントの記録。 */
export interface ConfirmedMessages {
  readonly add: (keys: readonly MessageKey[]) => Promise<void>;
  /** 記録にないもの。 */
  readonly findMissing: (keys: readonly MessageKey[]) => Promise<ReadonlySet<MessageKey>>;
}

/** AI がコメントを待っているか、対応している印。 */
export interface PresenceMark {
  readonly leave: () => void;
  /** 対応中の印に、今していることを添える。 */
  readonly showActivity: (activity: AiActivity) => Promise<void>;
  readonly startWorking: () => Promise<void>;
}

export interface PresenceRepository {
  /** 待っている印を出し続ける。名乗らない AI なら undefined。 */
  readonly announce: (name: AiName | undefined) => Promise<PresenceMark>;
  /** 今コメントを待っているか、対応している AI。 */
  readonly read: () => Promise<readonly AiPresence[]>;
}
