import { toDiffExcerpt } from "../domain/diff-excerpt.ts";
import type { WaitingThread } from "../domain/waiting-threads.ts";
import type { ReadFile } from "./ports.ts";

type ChangeThreads = (threads: readonly WaitingThread[]) => Promise<readonly WaitingThread[]>;

interface GivingOptions {
  /** 人が書いたと確かめてある会話だけにする。 */
  readonly keepConfirmed: ChangeThreads;
  readonly readFile: ReadFile;
}

/** AI に渡してよい会話だけにし、差分に付いた会話には、PR の情報と、付けた行のまわりを添える。 */
export const createGiving = ({ keepConfirmed, readFile }: GivingOptions): ChangeThreads => {
  const toGiven: ChangeThreads = async (threads) => {
    const confirmed = await keepConfirmed(threads);
    return await Promise.all(
      confirmed.map(async (waiting) => {
        const text = waiting.file.endsWith(".diff") ? await readFile(waiting.file) : undefined;
        const review = waiting.review === undefined ? undefined : await toGiven(waiting.review);
        return {
          ...waiting,
          ...(text === undefined ? {} : { diff: toDiffExcerpt(text, waiting.on) }),
          ...(review === undefined ? {} : { review }),
        };
      }),
    );
  };
  return toGiven;
};
