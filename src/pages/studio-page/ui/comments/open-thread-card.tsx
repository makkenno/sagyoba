import type { CommentId } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { CommentView } from "../../model/comments/comment-view";
import type { Comments } from "../../model/comments/comments";
import type { DiagramElements } from "../../model/diagram-elements";
import { CommentCard } from "./comment-card";
import { CommentThreadView, DeletedComment } from "./comment-thread";
import { ReviewProgress } from "./review-progress";
import type { CommentControls } from "./use-comment-view";

type OpenThreadCardProps = {
  readonly comments: Comments;
  readonly controls: Pick<CommentControls, "close">;
  readonly elements: DiagramElements;
  readonly onOpenThread: (id: CommentId) => void;
  readonly view: Extract<CommentView, { readonly kind: "thread" }>;
};

/** 開いている会話。消したばかりなら、元に戻せるようにする。 */
export function OpenThreadCard({
  comments,
  controls: { close },
  elements,
  onOpenThread,
  view,
}: OpenThreadCardProps) {
  const thread = comments.threads.find(({ id }) => id === view.id);
  const deletedThread = comments.deletedThreads.find(({ id }) => id === view.id);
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
        <ReviewProgress
          threads={comments.threads.filter(({ id }) => thread.review?.includes(id) === true)}
          toTitle={({ on }) => toTargetTitle(elements, on)}
          onOpen={onOpenThread}
        />
        <CommentThreadView
          comments={comments}
          isFocusedWhenShown={!view.isFocusKept}
          thread={thread}
        />
      </CommentCard>
    )
  );
}
