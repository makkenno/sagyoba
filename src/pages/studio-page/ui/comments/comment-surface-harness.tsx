import { useState, type ComponentProps } from "react";
import { closedCommentView } from "../../model/comments/comment-view";
import { CommentSurface } from "./comment-surface";

/** ブラウザテスト向けに、開いているコメントを自分で持つ CommentSurface。 */
export function CommentSurfaceHarness(
  props: Omit<ComponentProps<typeof CommentSurface>, "onChangeView" | "view">,
) {
  const [view, setView] = useState(closedCommentView);
  return <CommentSurface {...props} view={view} onChangeView={setView} />;
}
