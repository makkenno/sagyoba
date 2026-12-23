import { useState } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { DiagramElements } from "../../model/diagram-elements";
import type { PlaceInSurface } from "./use-follow-elements";

type MovedCard = { readonly anchorId: string | undefined; readonly place: PlaceInSurface };

export function useCardProps(elements: DiagramElements) {
  const [moved, setMoved] = useState<MovedCard>();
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
