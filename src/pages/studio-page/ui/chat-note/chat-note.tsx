import { useRef } from "react";
import type { Comments } from "../../model/comments/comments";
import { findCurrentThread } from "../../model/comments/current-thread";
import { FileReferencesButton } from "../comments/file-references-button";
import { useKeyboardHeight } from "../comments/use-keyboard-height";
import { useMarkSeen } from "../comments/use-mark-seen";
import { PaneTools } from "../common/pane-tools";
import { ChatForm } from "./chat-form";
import { ChatMessages } from "./chat-messages";
import "./chat-note.css";

type ChatNoteProps = {
  readonly comments: Comments;
  readonly title: string;
};

/** AI との会話だけのノート。コメントと同じ会話を、画面いっぱいに出す。 */
export function ChatNote({ comments, title }: ChatNoteProps) {
  const { threads } = comments;
  const noteRef = useRef<HTMLElement>(null);
  useKeyboardHeight(noteRef);
  const current = findCurrentThread(threads);

  // 全部の会話が見えている。
  useMarkSeen(comments, threads);

  return (
    <section ref={noteRef} aria-label={title} className="app-panel chat-note">
      <PaneTools>
        <FileReferencesButton />
      </PaneTools>
      <ChatMessages comments={comments} />
      <div className="chat-note-column chat-note-form">
        <ChatForm comments={comments} thread={current} />
      </div>
    </section>
  );
}
