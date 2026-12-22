import { useRef, type ReactNode } from "react";
import type { CommentThread } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import { findCurrentThread } from "../../model/comments/current-thread";
import { CommentMessages } from "../comments/comment-messages";
import { ClaimNote } from "../comments/comment-thread";
import { DelayedComments } from "../comments/delayed-comments";
import { useKeyboardHeight } from "../comments/use-keyboard-height";
import { useMarkSeen } from "../comments/use-mark-seen";
import { ChatForm } from "./chat-form";
import "./chat-note.css";

type ChatNoteProps = {
  readonly comments: Comments;
  /** 上に出す、会話の名前など。 */
  readonly header: ReactNode;
  readonly title: string;
};

/** AI との会話だけのノート。コメントと同じ会話を、画面いっぱいに出す。 */
export function ChatNote({ comments, header, title }: ChatNoteProps) {
  const { threads } = comments;
  const noteRef = useRef<HTMLElement>(null);
  useKeyboardHeight(noteRef);
  const current = findCurrentThread(threads);

  // 全部の会話が見えている。
  useMarkSeen(comments, threads);

  return (
    <section ref={noteRef} aria-label={title} className="app-panel chat-note">
      {header}
      <div className="chat-note-messages">
        <div className="chat-note-column">
          {threads.length === 0 && (
            <p className="chat-note-empty">{t("ここに書くと、接続中の AI が返信します。")}</p>
          )}
          <CommentMessages
            comments={comments}
            findFirstIndex={() => findFirstIndex(comments)}
            messages={threads.flatMap(({ messages }) => messages)}
            threadIds={threads.map(({ id }) => id)}
          />
          <ClaimNote ais={comments.ais} claim={current?.claim} />
          <DelayedComments comments={comments.delayed} onChange={comments.changeDelayed} />
        </div>
      </div>
      <div className="chat-note-column chat-note-form">
        <ChatForm comments={comments} thread={current} />
      </div>
    </section>
  );
}

/** はじめに見せる発言。まだ見ていない返事がある会話か、最後の会話から決める。 */
function findFirstIndex({ findFirstToRead, threads, unreadThreads }: Comments): number {
  const target: CommentThread | undefined = unreadThreads[0] ?? threads.at(-1);
  if (target === undefined) return 0;
  const before = threads.slice(
    0,
    threads.findIndex(({ id }) => id === target.id),
  );
  return before.reduce((count, { messages }) => count + messages.length, findFirstToRead(target));
}
