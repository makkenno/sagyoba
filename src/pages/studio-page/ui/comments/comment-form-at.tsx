import type { DelayedPlace } from "#shared/delayed-comments.ts";
import type { Comments } from "../../model/comments/comments";
import { isSamePlace } from "../../model/comments/delayed-place";
import type { SuggestedMessage } from "../../model/comments/suggested-message";
import { CommentForm } from "./comment-form";
import { DelayedComments } from "./delayed-comments";

type CommentFormAtProps = {
  readonly comments: Comments;
  readonly isFocusedWhenShown: boolean;
  readonly label: string;
  readonly onSend: (text: string) => void;
  readonly place: DelayedPlace;
  readonly suggestion: SuggestedMessage | undefined;
};

/** 1つの場所にコメントを書く欄。その場所に後で送るものがあれば、上に並べる。 */
export function CommentFormAt({
  comments,
  isFocusedWhenShown,
  label,
  onSend,
  place,
  suggestion,
}: CommentFormAtProps) {
  return (
    <>
      <DelayedComments
        comments={comments.delayed.filter((comment) => isSamePlace(comment.place, place))}
        onChange={comments.changeDelayed}
      />
      <CommentForm
        aiNames={comments.aiNames}
        canSend={comments.canSend}
        isFocusedWhenShown={isFocusedWhenShown}
        label={label}
        suggestion={suggestion}
        onSend={onSend}
        onSendLater={(text, sendAt) => {
          comments.sendLater(place, text, sendAt);
        }}
      />
    </>
  );
}
