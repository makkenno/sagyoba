import type { FolderChange } from "#shared/folders.ts";
import type { FileWriteResult } from "#shared/sync-protocol.ts";
import type { FileWriteRequest } from "#shared/synced-file.ts";
import { WriteFailureSchema } from "#shared/values.ts";
import type { StudioStateText, SyncedFileName } from "#shared/values.ts";
import type { RunInOrder } from "../../../shared/run-in-order.ts";
import type { FilePath } from "../../../shared/values.ts";
import { hasConflict } from "../domain/has-conflict.ts";
import type { FileRepository } from "./ports.ts";

interface FilesOptions {
  readonly moveAnswers: (name: SyncedFileName, target: FilePath) => Promise<void>;
  readonly moveComments: (name: SyncedFileName, target: FilePath) => Promise<void>;
  readonly repository: FileRepository;
  readonly runInOrder: RunInOrder;
}

/** 図とノートのファイルを読み書きする。書き込みは1つずつ行い、もとの版が違うファイルは上書きしない。 */
export const createFiles = ({
  moveAnswers,
  moveComments,
  repository,
  runInOrder,
}: FilesOptions) => ({
  /** ファイルの名前は変わらないので、コメントなどは動かさなくても、付いたままになる。 */
  changeFolder: async (change: FolderChange): Promise<void> => {
    await runInOrder(async () => {
      await repository.changeFolder(change);
    });
  },
  list: repository.list,
  /** 消した図のコメントと、HTML の中で選んだものも一緒に移し、同じ名前で作り直した図に付かないようにする。 */
  moveToTrash: async (name: SyncedFileName): Promise<void> => {
    await runInOrder(async () => {
      if ((await repository.read(name)) === undefined) {
        return;
      }
      await repository.moveToTrash(name, {
        moveAnswers: async (target) => {
          await moveAnswers(name, target);
        },
        moveComments: async (target) => {
          await moveComments(name, target);
        },
      });
    });
  },
  read: repository.read,
  readLayout: repository.readLayout,
  write: async (request: FileWriteRequest): Promise<FileWriteResult> => {
    const { folder, name, text } = request;
    try {
      return await runInOrder(async () => {
        const file = await repository.read(name);
        if (hasConflict(file, request)) {
          return { file, kind: "conflict", name };
        }
        return { kind: "written", name, revision: await repository.replace(name, text, folder) };
      });
    } catch (error) {
      return { kind: "failed", message: WriteFailureSchema.parse(String(error)), name };
    }
  },
  /** 開いている図と選んでいる要素を、AI が読める場所に書く。 */
  writeState: async (stateText: StudioStateText): Promise<void> => {
    await runInOrder(async () => {
      const state: unknown = JSON.parse(stateText);
      await repository.writeState(state);
    });
  },
});

export type Files = ReturnType<typeof createFiles>;
