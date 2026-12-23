import { parseCommentLog } from "#shared/comment-log.ts";
import type { SyncedComments } from "#shared/sync-protocol.ts";
import { toThreadContent } from "#shared/unconfirmed-thread.ts";
import type { ConfirmedThread, UnconfirmedThread } from "#shared/unconfirmed-thread.ts";
import { CommentLinesSchema } from "#shared/values.ts";
import type { SyncedFileName } from "#shared/values.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import { toCopiedComments } from "../domain/copied-comments.ts";
import {
  findWaitingMessages,
  findWritten,
  toFileMessages,
  toPersonMessages,
} from "../domain/unconfirmed.ts";
import type { WaitingThread } from "../domain/waiting-threads.ts";
import type { CommentRepository, ConfirmedMessages } from "./ports.ts";

interface ConfirmationsOptions {
  readonly confirmed: ConfirmedMessages;
  readonly repository: CommentRepository;
  readonly runInOrder: RunInOrder;
}

/** 写す元と、写した先のファイル。 */
interface FilePair {
  readonly from: SyncedFileName;
  readonly to: SyncedFileName;
}

/** もらったフォルダに仕込まれた「人のコメント」を、人が確かめるまで AI に渡さないようにする。 */
export const createConfirmations = ({
  confirmed,
  repository,
  runInOrder,
}: ConfirmationsOptions) => {
  /** 人のコメントが、どれも記録にある会話だけにする。1件でも記録になければ、会話ごと渡さない。 */
  const keepConfirmed = async (
    threads: readonly WaitingThread[],
  ): Promise<readonly WaitingThread[]> => {
    const known = threads.map((waiting) => ({
      keys: toPersonMessages(waiting.file, { ...waiting, id: waiting.thread }).map(
        ({ key }) => key,
      ),
      waiting,
    }));
    const missing = await confirmed.findMissing(known.flatMap(({ keys }) => keys));
    return known.flatMap(({ keys, waiting }) =>
      keys.some((key) => missing.has(key)) ? [] : [waiting],
    );
  };

  return {
    /** 人が画面で書いた行を足す。AI に渡してよいものとして、先に記録する。 */
    appendByPerson: async (lines: SyncedComments): Promise<void> => {
      await runInOrder(async () => {
        const before = await repository.read(lines.name);
        const after = CommentLinesSchema.parse(`${before.text}\n${lines.text}`);
        await confirmed.add(findWritten(lines.name, before.text, after));
        await repository.append(lines);
      });
    },
    /**
     * 人が中身を確かめたコメントを、AI に渡してよいものとして記録する。
     * 確かめているあいだにファイルが書き換わっていたら、記録しない。画面には、今の中身がもう一度出る。
     */
    confirm: async ({ content, messages, name, thread }: ConfirmedThread): Promise<void> => {
      const { text } = await repository.read(name);
      const { threads } = parseCommentLog(text);
      const found = threads.filter(
        (current) => current.id === thread && toThreadContent(current) === content,
      );
      const seen = found.flatMap((current) => toPersonMessages(name, current));
      await confirmed.add(seen.flatMap(({ id, key }) => (messages.includes(id) ? [key] : [])));
    },
    /**
     * 複製したファイルに、元のファイルのコメントを写す。元で確かめてあるコメントだけを、写した先でも確かめたことにする。
     * 前に同じ名前で付いたコメントが残っていたら、混ざらないよう、写さない。
     */
    copy: async ({ from, to }: FilePair): Promise<void> => {
      await runInOrder(async () => {
        const [source, target] = await Promise.all([repository.read(from), repository.read(to)]);
        const text = toCopiedComments(source.text);
        if (target.text.trim() !== "" || text.trim() === "") {
          return;
        }
        const before = toFileMessages(from, text);
        const missing = await confirmed.findMissing(before.map(({ key }) => key));
        const known = new Set(before.flatMap(({ id, key }) => (missing.has(key) ? [] : [id])));
        await confirmed.add(
          toFileMessages(to, text).flatMap(({ id, key }) => (known.has(id) ? [key] : [])),
        );
        await repository.append({ name: to, text });
      });
    },
    /** 記録のないコメントがあるので、AI に渡すのを止めている会話。 */
    findUnconfirmed: async (): Promise<readonly UnconfirmedThread[]> => {
      const waiting = findWaitingMessages(await repository.list());
      const missing = await confirmed.findMissing(
        waiting.flatMap(({ messages }) => messages.map(({ key }) => key)),
      );
      return waiting.flatMap(({ messages, name, thread }) => {
        const ids = messages.flatMap(({ id, key }) => (missing.has(key) ? [id] : []));
        return ids.length === 0 ? [] : [{ messages: ids, name, thread }];
      });
    },
    keepConfirmed,
  };
};
