import type { CommentId } from "#shared/values.ts";
import type { RefObject } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import type { QuoteSelection } from "../quotes/commented-text";
import type { Comments } from "../../model/comments/comments";
import { useShownSelection } from "../quotes/use-shown-selection";
import { CommentTools } from "./comment-tools";
import { SelectionCommentButton } from "./selection-comment-button";
import { UnreadNotice } from "./unread-notice";
import type { CommentControls } from "./use-comment-view";
import { useRequestedQuote } from "./use-requested-quote";

type CommentPromptsProps = {
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly onOpenThread: (id: CommentId) => void;
  readonly surfaceRef: RefObject<HTMLElement | null>;
};

/** 話し始めるための道具。コメントのボタンと一覧、AI から届いた知らせと、選んだ文のそばのボタン。 */
export function CommentPrompts({
  comments,
  controls,
  onOpenThread,
  surfaceRef,
}: CommentPromptsProps) {
  const { start, view } = controls;
  useRequestedQuote(view, comments.threads, surfaceRef);
  const selection = useShownSelection(surfaceRef, view.kind !== "draft");
  const opened = comments.threads.find(({ id }) => view.kind === "thread" && id === view.id)?.on;
  // 会話を開くと、その文が選ばれる。同じ文には、ボタンを出さない。
  const isOpened = selection !== undefined && isSelected(opened, selection);

  return (
    <>
      <CommentTools controls={controls} threads={comments.threads} />
      {view.kind === "closed" && (
        <UnreadNotice
          threads={comments.unreadThreads}
          onDismiss={() => {
            comments.markSeen(comments.unreadThreads);
          }}
          onOpen={onOpenThread}
        />
      )}
      {selection !== undefined && !isOpened && (
        <SelectionCommentButton selection={selection} surfaceRef={surfaceRef} onStart={start} />
      )}
    </>
  );
}

function isSelected(on: CommentTarget, selection: QuoteSelection): boolean {
  return (
    typeof on === "object" && "quote" in on && on.quote === selection.quote && selection.isAt(on)
  );
}
