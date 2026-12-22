import type { SyncedAnswers } from "#shared/sync-protocol.ts";
import type { SyncedFileName } from "#shared/values.ts";
import type { FilePath } from "../../../shared/values.ts";

/** HTML ごとの、選んだものや書いたものの置き場所。 */
export interface AnswerRepository {
  readonly list: () => Promise<readonly SyncedAnswers[]>;
  readonly move: (name: SyncedFileName, target: FilePath) => Promise<void>;
  readonly prepare: () => Promise<void>;
  readonly read: (name: SyncedFileName) => Promise<SyncedAnswers>;
  readonly replace: (answers: SyncedAnswers) => Promise<void>;
}
