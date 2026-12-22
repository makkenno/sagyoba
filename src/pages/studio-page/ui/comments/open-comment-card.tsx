import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/diagram-elements";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { CommentCard } from "./comment-card";
import { CommentFormAt } from "./comment-form-at";
import { CommentList } from "./comment-list";
import { CommentThreadView, DeletedComment } from "./comment-thread";
import type { CommentControls } from "./use-comment-view";

type OpenCommentCardProps = {
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly onOpenThread: (id: CommentId) => void;
};

/** 開いている一覧・会話・書きかけのコメント。 */
export function OpenCommentCard({
  comments,
  controls,
  elements,
  onOpenThread,
}: OpenCommentCardProps) {
  const { close, view } = controls;
  const threadId = view.kind === "thread" ? view.id : undefined;
  const thread = comments.threads.find(({ id }) => id === threadId);
  const deletedThread = comments.deletedThreads.find(({ id }) => id === threadId);

  if (view.kind === "list") {
    return (
      <CommentCard anchorId={undefined} title={t("一覧")} onClose={close}>
        <CommentList
          canSend={comments.canSend}
          threads={comments.threads}
          toTitle={({ on }) => toTargetTitle(elements, on)}
          unreadableLines={comments.unreadableLines}
          onOpen={onOpenThread}
          onSetResolved={comments.setResolved}
        />
      </CommentCard>
    );
  }
  if (view.kind === "draft") {
    const { on } = view;
    return (
      <CommentCard
        anchorId={findCommentedId(elements, on)}
        title={toTargetTitle(elements, on)}
        onClose={close}
      >
        {/* 後で送るときは、送るまで会話がないので、開いたまま、待っているコメントを見せる。 */}
        <CommentFormAt
          comments={comments}
          isFocusedWhenShown
          label={t("コメントを書く")}
          place={{ kind: "start", on }}
          suggestion={undefined}
          onSend={(text) => {
            controls.openThread(comments.start(on, text), isTouchScreen());
          }}
        />
      </CommentCard>
    );
  }
  if (deletedThread !== undefined) {
    return (
      <CommentCard
        anchorId={findCommentedId(elements, deletedThread.on)}
        title={toTargetTitle(elements, deletedThread.on)}
        onClose={close}
      >
        <DeletedComment
          canSend={comments.canSend}
          label={t("会話を削除しました。")}
          onRestore={() => {
            comments.setDeleted(deletedThread.id, false);
          }}
        />
      </CommentCard>
    );
  }
  return (
    thread !== undefined && (
      <CommentCard
        key={thread.id}
        anchorId={findCommentedId(elements, thread.on)}
        title={toTargetTitle(elements, thread.on)}
        onClose={close}
      >
        <CommentThreadView
          comments={comments}
          isFocusedWhenShown={view.kind === "thread" && !view.isFocusKept}
          thread={thread}
        />
      </CommentCard>
    )
  );
}
