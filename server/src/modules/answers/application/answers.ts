import type { SyncedAnswers } from "#shared/sync-protocol.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import type { AnswerRepository } from "./ports.ts";

interface AnswersOptions {
  readonly repository: AnswerRepository;
  readonly runInOrder: RunInOrder;
}

/** HTML の中で選んだものや書いたものを残す。 */
export const createAnswers = ({ repository, runInOrder }: AnswersOptions) => ({
  list: repository.list,
  /** 変えたところだけを重ねるので、ほかのタブで変えたところは消えない。 */
  merge: async ({ answers, name }: SyncedAnswers): Promise<void> => {
    await runInOrder(async () => {
      const saved = await repository.read(name);
      await repository.replace({ answers: { ...saved.answers, ...answers }, name });
    });
  },
  read: repository.read,
});

export type SavedAnswers = ReturnType<typeof createAnswers>;
