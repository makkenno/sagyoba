import type { ComponentProps } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Comments } from "../../model/comments/comments";
import { findFirstMessage } from "../../model/comments/suggested-message";
import type { DiagramElements } from "../../model/diagram-elements";
import { isTouchScreen } from "../quotes/is-touch-screen";
import { CommentCard } from "./comment-card";
import { CommentFormAt } from "./comment-form-at";
import type { CommentControls } from "./use-comment-view";

type OpenDraftCardProps = {
  readonly cardProps: Omit<ComponentProps<typeof CommentCard>, "children" | "onClose">;
  readonly comments: Comments;
  readonly controls: CommentControls;
  readonly elements: DiagramElements;
  readonly on: CommentTarget;
};

/** 書き始めたコメント。コメントのないカンバンのカードでは、はじめの一言を候補に出す。 */
export function OpenDraftCard({ cardProps, comments, controls, elements, on }: OpenDraftCardProps) {
  return (
    <CommentCard {...cardProps} onClose={controls.close}>
      {/* 後で送るときは、送るまで会話がないので、開いたまま、待っているコメントを見せる。 */}
      <CommentFormAt
        comments={comments}
        isFocusedWhenShown
        label={t("コメントを書く")}
        place={{ kind: "start", on }}
        suggestion={findFirstMessage(elements, comments, on)}
        onAddedToReview={controls.close}
        onSend={(text) => {
          controls.openThread(comments.start(on, text), isTouchScreen());
        }}
      />
    </CommentCard>
  );
}
