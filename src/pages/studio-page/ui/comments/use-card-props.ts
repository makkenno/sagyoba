import { useState } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { DiagramElements } from "../../model/diagram-elements";
import type { PlaceInSurface } from "./use-follow-elements";

export type CardLayout = {
  readonly chosenHeight: number | undefined;
  readonly place: PlaceInSurface;
};

type ArrangedCard = { readonly anchorId: string | undefined; readonly layout: CardLayout };

export function useCardProps(elements: DiagramElements) {
  const [arranged, setArranged] = useState<ArrangedCard>();
  return (on?: CommentTarget) => {
    const anchorId = findCommentedId(elements, on);
    return {
      anchorId,
      layout: canKeepLayout(arranged, anchorId) ? arranged?.layout : undefined,
      onArrange: (layout: CardLayout) => {
        setArranged({ anchorId, layout });
      },
      title: toTargetTitle(elements, on),
    };
  };
}

function canKeepLayout(arranged: ArrangedCard | undefined, anchorId: string | undefined): boolean {
  const hasNoElement = anchorId === undefined;
  const isSameElement = anchorId === arranged?.anchorId;
  return hasNoElement || isSameElement;
}
