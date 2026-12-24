import { useEffect, useEffectEvent, useState, type Dispatch, type SetStateAction } from "react";
import type { AiConnections, SyncedFiles } from "#shared/sync-protocol.ts";
import { isListed, toSyncedFileId } from "./file-identity";
import { connectFileSync } from "./file-sync-transport";
import { withoutFile, type ReceivedFiles } from "./listed-files";
import type { SessionController, UseFileSyncInput } from "./session-controller";

/** つないだサーバーから届いたこと。切れても、最後のものを覚えておく。一度もつながっていなければ undefined。 */
export type Connection = {
  /** つなごうとして、断られたか、相手がいなかった。 */
  readonly hasFailed: boolean;
  readonly isConnected: boolean;
  readonly server:
    | (AiConnections & Pick<SyncedFiles, "directory" | "directoryKey" | "layout">)
    | undefined;
};

const notConnected: Connection = { hasFailed: false, isConnected: false, server: undefined };

/** 保存済みの図を読み終えたら、同期のサーバーにつなぐ。 */
export function useConnection(
  { answerStore, commentLogStore, runArrivals, session }: SessionController,
  input: UseFileSyncInput,
  setReceivedFiles: Dispatch<SetStateAction<ReceivedFiles>>,
  setFolderFailure: (message: string) => void,
): Connection {
  const { studioFiles, isLoaded } = input;
  const [connection, setConnection] = useState(notConnected);
  const getKnownIds = useEffectEvent(() => studioFiles.map((diagram) => diagram.id));
  const leaveOtherDirectory = useEffectEvent((files: SyncedFiles) => openListedFile(input, files));

  useEffect(() => {
    const enqueue = createTaskQueue();
    const disconnect = isLoaded
      ? connectFileSync({
          onAnswers: answerStore.receive,
          onChanged: (file) => {
            setReceivedFiles((received) => new Map(received).set(file.name, file));
            enqueue(() => session.receiveFile(file));
          },
          onComments: commentLogStore.write,
          onDisconnected: () => {
            setConnection((current) =>
              Object.assign({}, current, { hasFailed: true, isConnected: false }),
            );
            enqueue(() => {
              session.disconnect();
            });
          },
          onFiles: (files) => {
            answerStore.receiveAll(files.answers);
            commentLogStore.replaceAll(files.comments);
            setReceivedFiles(new Map(files.files.map((file) => [file.name, file])));
            enqueue(async () => {
              session.files.receiveLayout(files.layout);
              await session.receiveFiles(files, getKnownIds());
              setConnection({ hasFailed: false, isConnected: true, server: toServer(files) });
              runArrivals.receive(files.schedules.runs);
              await leaveOtherDirectory(files);
            });
          },
          onFolderFailed: ({ message }) => {
            setFolderFailure(message);
          },
          onLayout: (layout) => {
            enqueue(() => {
              session.files.receiveLayout(layout);
              setConnection((current) => withServer(current, { layout }));
            });
          },
          onPresence: (connections) => {
            // 一覧より先に届いても上書きされないよう、同じ順番の列に並べる。
            enqueue(() => {
              setConnection((current) => withServer(current, connections));
              runArrivals.receive(connections.schedules.runs);
            });
          },
          onRemoved: ({ name }) => {
            setReceivedFiles((received) => withoutFile(received, name));
            enqueue(() => {
              session.receiveRemoval(name);
            });
          },
          onWritten: (result) => {
            enqueue(() => session.receiveWriteResult(result));
          },
        })
      : undefined;

    return () => {
      disconnect?.();
    };
  }, [
    answerStore,
    commentLogStore,
    isLoaded,
    runArrivals,
    session,
    setReceivedFiles,
    setFolderFailure,
  ]);

  return connection;
}

/** 一覧と一緒に届いたもののうち、つながりの状態として覚えておくもの。 */
function toServer({
  answers: _answers,
  comments: _comments,
  files: _files,
  ...server
}: SyncedFiles): NonNullable<Connection["server"]> {
  return server;
}

/** 渡した順に1つずつ処理する。 */
function createTaskQueue(): (task: () => Promise<void> | void) => void {
  let queue: Promise<void> = Promise.resolve();
  return (task) => {
    queue = queue.then(task).catch((error: unknown) => {
      console.error(error);
    });
  };
}

/** 届いたところだけを替える。まだ一覧が届いていなければ、何もしない。 */
function withServer(
  { hasFailed, isConnected, server }: Connection,
  changes: Partial<NonNullable<Connection["server"]>>,
): Connection {
  return { hasFailed, isConnected, server: server && Object.assign({}, server, changes) };
}

/** 別のフォルダの図を開いたままなら、今のフォルダの最初の図に替える。 */
async function openListedFile(
  { onOpenStudioFile, selectedStudioFile }: UseFileSyncInput,
  { directoryKey, files }: SyncedFiles,
): Promise<void> {
  if (selectedStudioFile === undefined || isListed(selectedStudioFile.id, directoryKey)) return;
  const [file] = files;
  await onOpenStudioFile(file === undefined ? undefined : toSyncedFileId(directoryKey, file.name));
}
