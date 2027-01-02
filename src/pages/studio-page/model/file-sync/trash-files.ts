import { useSyncExternalStore } from "react";
import type { TrashedFile, TrashFileId, TrashFileReply } from "#shared/trash.ts";
import type { FileText, SyncedFileName } from "#shared/values.ts";
import { receiveTrashStatus } from "./trash-status";

/** name は戻した後の名前で、戻せなければ undefined。 */
export type RestoredFile = {
  readonly file: TrashedFile;
  readonly name: SyncedFileName | undefined;
};

type TrashFiles = {
  /** まだ届いていなければ undefined。 */
  readonly files: readonly TrashedFile[] | undefined;
  /** 最後に元に戻そうとしたもの。 */
  readonly restored: RestoredFile | undefined;
  /** 最後に読んだ中身。text がなければ、読めなかった。 */
  readonly shown: { readonly id: TrashFileId; readonly text?: FileText | undefined } | undefined;
};

const empty: TrashFiles = { files: undefined, restored: undefined, shown: undefined };
let current = empty;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function change(next: TrashFiles): void {
  current = next;
  for (const listener of listeners) listener();
}

/** サーバーから届いた、ごみ箱のファイルの一覧か中身か、元に戻した結果。 */
export function receiveTrashFiles(reply: TrashFileReply): void {
  if (reply.kind === "text") {
    change({ ...current, shown: reply });
    return;
  }
  if (reply.kind === "list") {
    change({ ...current, files: reply.files });
    return;
  }
  const file = current.files?.find(({ id }) => id === reply.id);
  change({
    ...current,
    files: reply.files,
    // 続けて2回押すと、2回目は一覧にもうないので、1回目の結果を出したままにする。
    restored: file === undefined ? current.restored : { file, name: reply.name },
  });
}

/** ごみ箱についての知らせを受け取る所。 */
export const trashReceivers = { trash: receiveTrashStatus, "trash-file": receiveTrashFiles };

/** 前に開いたときの一覧や知らせを出さないよう、開くときに忘れる。 */
export function forgetTrashFiles(): void {
  change(empty);
}

export const useTrashFiles = (): TrashFiles => useSyncExternalStore(subscribe, () => current);
