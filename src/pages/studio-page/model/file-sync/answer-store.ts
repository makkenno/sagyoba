import type { Answers, SyncedAnswers } from "#shared/sync-protocol.ts";
import type { SyncedFileName } from "#shared/values.ts";

const noAnswers: Answers = {};

export type AnswerStore = ReturnType<typeof createAnswerStore>;

/**
 * HTML ごとの、選んだものや書いたもの。描画には使わず、HTML を開いたときに読む。
 * send は、送れたかどうかを返す。つながっていないあいだに変えたところは、つながったら送る。
 */
export function createAnswerStore(send: (answers: SyncedAnswers) => boolean) {
  let saved: ReadonlyMap<SyncedFileName, Answers> = new Map();
  const unsent = new Map<SyncedFileName, Answers>();
  const read = (name: SyncedFileName): Answers => ({
    ...(saved.get(name) ?? noAnswers),
    ...unsent.get(name),
  });

  return {
    read,
    /** サーバーから届いた。 */
    receive: ({ answers, name }: SyncedAnswers) => {
      saved = new Map(saved).set(name, answers);
    },
    /** つながったときに、まだ送っていないところを送る。 */
    receiveAll: (all: readonly SyncedAnswers[]) => {
      saved = new Map(all.map(({ answers, name }) => [name, answers]));
      for (const [name, answers] of unsent) {
        if (!send({ answers, name })) continue;
        saved = new Map(saved).set(name, read(name));
        unsent.delete(name);
      }
    },
    /** 人が変えたところを残す。 */
    write: (change: SyncedAnswers) => {
      const { answers, name } = change;
      if (send(change)) saved = new Map(saved).set(name, { ...read(name), ...answers });
      else unsent.set(name, { ...unsent.get(name), ...answers });
    },
  };
}
