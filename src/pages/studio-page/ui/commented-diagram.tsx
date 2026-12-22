import type { ComponentProps } from "react";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { isChatDocument } from "../../../entities/flowchart";
import { toComments } from "../model/comments/comments";
import { useSeenMessages } from "../model/comments/seen-messages";
import type { useFileSync } from "../model/file-sync/use-file-sync";
import { ChatHeader } from "./chat-note/chat-header";
import { ChatNote } from "./chat-note/chat-note";
import { LinkedFilesProvider } from "./comments/linked-files-provider";
import { CommentSurface } from "./comments/comment-surface";

type CommentedDiagramProps = Pick<
  ComponentProps<typeof CommentSurface>,
  "children" | "diagram" | "editor" | "onChangeView" | "view"
> & {
  readonly fileName: SyncedFileName | undefined;
  readonly fileSync: ReturnType<typeof useFileSync>;
  /** コメントのリンクから、同じフォルダのファイルを開く。 */
  readonly onOpenFile: (name: string) => boolean;
  /** 参照しているコメントの会話を開く。 */
  readonly onOpenThread: (name: SyncedFileName, threadId: CommentId) => void;
  readonly onRename: (title: string) => void;
};

/** ファイルのコメントを重ねた図。会話だけのノートなら、会話を出す。ファイルがなければ、コメントは使えない。 */
export function CommentedDiagram({
  fileName,
  fileSync,
  onOpenFile,
  onOpenThread,
  onRename,
  ...surface
}: CommentedDiagramProps) {
  const seenMessages = useSeenMessages();
  const comments =
    fileName === undefined
      ? undefined
      : toComments({
          ais: fileSync.ai?.presence ?? [],
          canSend: fileSync.isConnected,
          delayed: fileSync.ai?.delayedComments ?? [],
          fileName,
          logs: fileSync.commentLogs,
          seenMessages,
          unconfirmed: fileSync.unconfirmed,
        });
  const { diagram } = surface;
  return (
    <LinkedFilesProvider
      fileName={fileName}
      fileSync={fileSync}
      onOpenFile={onOpenFile}
      onOpenThread={onOpenThread}
    >
      {comments !== undefined && isChatDocument(diagram) ? (
        <ChatNote
          comments={comments}
          header={<ChatHeader title={diagram.title} onRename={onRename} />}
          title={diagram.title}
        />
      ) : (
        <CommentSurface {...surface} comments={comments} />
      )}
    </LinkedFilesProvider>
  );
}
