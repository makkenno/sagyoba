import { useState } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { CommentView } from "../../model/comments/comment-view";
import type { DiagramElements } from "../../model/diagram-elements";
import type { PlaceInSurface } from "./use-follow-elements";

type MovedCard = { readonly anchorId: string | undefined; readonly place: PlaceInSurface };

/** 前の吹き出しの続きとして出す画面。ほかの画面に切り替えたら、動かした位置を忘れる。 */
const continuedKinds: Partial<Record<CommentView["kind"], readonly CommentView["kind"][]>> = {
  draft: ["thread"],
  review: ["thread"],
  thread: ["draft"],
};

export function useCardProps(elements: DiagramElements, kind: CommentView["kind"]) {
  const [moved, setMoved] = useState<MovedCard>();
  const [shownKind, setShownKind] = useState(kind);
  if (kind !== shownKind) {
    setShownKind(kind);
    if (continuedKinds[shownKind]?.includes(kind) !== true) setMoved(undefined);
  }
  return (on?: CommentTarget) => {
    const anchorId = findCommentedId(elements, on);
    return {
      anchorId,
      onMove: (place: PlaceInSurface) => {
        setMoved({ anchorId, place });
      },
      place: canKeepPlace(moved, anchorId) ? moved?.place : undefined,
      title: toTargetTitle(elements, on),
    };
  };
}

function canKeepPlace(moved: MovedCard | undefined, anchorId: string | undefined): boolean {
  const hasNoElement = anchorId === undefined;
  const isSameElement = anchorId === moved?.anchorId;
  return hasNoElement || isSameElement;
}
