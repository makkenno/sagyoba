import { ByteCountSchema, ItemCountSchema, TrashFileIdSchema } from "#shared/trash.ts";
import type {
  StoredAmount,
  TrashChange,
  TrashedFile,
  TrashFileId,
  TrashKeep,
  TrashStatus,
} from "#shared/trash.ts";
import type { FileText, SyncedFileName } from "#shared/values.ts";
import type { Clock } from "../../../shared/clock.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import { MillisecondsSchema, toWrittenAt } from "../../../shared/values.ts";
import type { Instant } from "../../../shared/values.ts";
import { isExpired, toUnusedSince } from "../domain/stored-items.ts";
import type { StoredImage, TrashItem } from "../domain/stored-items.ts";
import type { TrashKeepStore, TrashRepository } from "./ports.ts";

const sweepInterval = MillisecondsSchema.parse(60 * 60_000);

interface TrashOptions {
  readonly clock: Clock;
  readonly keep: TrashKeepStore;
  readonly onError: (error: unknown) => void;
  readonly repository: TrashRepository;
  /** ファイルとコメントを書く順番の列。書いている途中のものを、使われていないと見なさない。 */
  readonly runInOrder: RunInOrder;
}

/** コメントと、HTML の中で選んだものは、付いていたファイルと合わせて1つと数える。 */
const isAttachment = ({ name }: TrashItem): boolean => /\.jsonl?$/u.test(name);

const toAmount = (
  counted: readonly unknown[],
  stored: readonly Pick<StoredImage | TrashItem, "bytes">[],
): StoredAmount => ({
  bytes: ByteCountSchema.parse(stored.reduce((total, { bytes }) => total + bytes, 0)),
  count: ItemCountSchema.parse(counted.length),
});

/** ごみ箱のファイルと、そこだけで使っていたものを消す。 */
const empty = async (repository: TrashRepository) => {
  // 中のコメントを消すと、どの画像を使っていたか分からなくなるので、先に調べる。
  const [items, images, steps] = await Promise.all([
    repository.listItems(),
    repository.listImages(),
    repository.listSteps(),
  ]);
  await Promise.all([
    ...items.map(async ({ name }) => {
      await repository.removeItem(name);
    }),
    ...images
      .filter(({ usedBy }) => usedBy === "trash")
      .map(async ({ name }) => {
        await repository.removeImage(name);
      }),
    ...steps
      .filter(({ usedBy }) => usedBy === "trash")
      .map(async ({ id }) => {
        await repository.removeSteps(id);
      }),
  ]);
};

/** AI がしたことのうち、返事が残っていないものを消す。 */
const sweepSteps = async (repository: TrashRepository, days: TrashKeep, now: Instant) => {
  const steps = await repository.listSteps();
  await Promise.all(
    steps
      .filter(({ usedBy, writtenAt }) => usedBy === "nothing" && isExpired(writtenAt, now, days))
      .map(async ({ id }) => {
        await repository.removeSteps(id);
      }),
  );
};

/** 一覧にあるものだけを探すので、画面から届いた値で、ごみ箱の外のファイルを指すことはできない。 */
const findFile = async (repository: TrashRepository, id: TrashFileId) => {
  const items = await repository.listItems();
  return items.flatMap(({ fileName, name }) =>
    fileName !== undefined && TrashFileIdSchema.parse(name) === id ? [{ fileName, name }] : [],
  )[0];
};

/** ごみ箱のファイルを、画面から見て元に戻す。 */
const createTrashFiles = ({
  repository,
  runInOrder,
}: Pick<TrashOptions, "repository" | "runInOrder">) => ({
  /** 新しく消したものから並べる。 */
  listFiles: async (): Promise<readonly TrashedFile[]> => {
    const items = await repository.listItems();
    return items
      .toSorted((left, right) => right.trashedAt - left.trashedAt)
      .flatMap(({ fileName, name, trashedAt }) =>
        fileName === undefined
          ? []
          : [
              {
                id: TrashFileIdSchema.parse(name),
                name: fileName,
                trashedAt: toWrittenAt(trashedAt),
              },
            ],
      );
  },
  /** ごみ箱になければ undefined。大きすぎれば失敗する。 */
  readText: async (id: TrashFileId): Promise<FileText | undefined> => {
    const file = await findFile(repository, id);
    return file && (await repository.readItemText(file.name));
  },
  /** 戻した後の名前を返す。ごみ箱になければ undefined。 */
  restore: async (id: TrashFileId): Promise<SyncedFileName | undefined> =>
    await runInOrder(async () => {
      const file = await findFile(repository, id);
      return file && (await repository.restoreItem(file.name, file.fileName));
    }),
});

/** 削除したファイルと、使われなくなった画像を、日数がたったら消す。 */
export const createTrash = ({ clock, keep, onError, repository, runInOrder }: TrashOptions) => {
  const readStatus = async (): Promise<TrashStatus> => {
    const [items, images, days] = await Promise.all([
      repository.listItems(),
      repository.listImages(),
      keep.read(),
    ]);
    const unused = images.filter(({ usedBy }) => usedBy === "nothing");
    const onlyInTrash = images.filter(({ usedBy }) => usedBy === "trash");
    return {
      files: toAmount(
        items.filter((item) => !isAttachment(item)),
        [...items, ...onlyInTrash],
      ),
      keep: days,
      unusedImages: toAmount(unused, unused),
    };
  };

  const sweep = async () => {
    const days = await keep.read();
    const now = clock.now();
    const items = await repository.listItems();
    await Promise.all(
      items
        .filter(({ trashedAt }) => isExpired(trashedAt, now, days))
        .map(async ({ name }) => {
          await repository.removeItem(name);
        }),
    );
    await sweepSteps(repository, days, now);
    // 自動で消さない設定でも、いつから使われていないかは、正しく記録しておく。
    const unused = toUnusedSince(
      await repository.listImages(),
      await repository.readUnusedSince(),
      now,
    );
    const expired = [...unused].filter(([, since]) => isExpired(since, now, days));
    await Promise.all(
      expired.map(async ([name]) => {
        await repository.removeImage(name);
      }),
    );
    const removed = new Set(expired.map(([name]) => name));
    await repository.writeUnusedSince(new Map([...unused].filter(([name]) => !removed.has(name))));
  };

  const sweepInOrder = async () => {
    await runInOrder(sweep);
  };

  return {
    ...createTrashFiles({ repository, runInOrder }),
    /** 変えた後の様子を返す。日数を短くしても、選び間違いを直せるよう、すぐには消さない。 */
    change: async (change: TrashChange): Promise<TrashStatus> =>
      await runInOrder(async () => {
        if (change.action === "keep") {
          await keep.write(change.keep);
        } else if (change.action === "empty") {
          await empty(repository);
        }
        return await readStatus();
      }),
    /** 始めたときと、その後は決まった間隔で片付ける。返した関数で止める。 */
    start: (): (() => void) => {
      runInBackground(sweepInOrder, onError);
      return clock.repeat(sweepInterval, () => {
        runInBackground(sweepInOrder, onError);
      });
    },
    sweep: sweepInOrder,
  };
};

export type Trash = ReturnType<typeof createTrash>;
