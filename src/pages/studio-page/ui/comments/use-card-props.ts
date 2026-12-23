import { useState } from "react";
import type { CommentTarget } from "#shared/comment-log.ts";
import { findCommentedId, toTargetTitle } from "../../model/comments/comment-targets";
import type { DiagramElements } from "../../model/diagram-elements";
import type { CardPlace } from "./use-follow-elements";

type MovedCard = { readonly anchorId: string | undefined; readonly place: CardPlace };

/**
 * コメントを付けた所から、吹き出しの題名と位置を決める。
 * 手で動かした位置は、同じ要素の吹き出しに引き継ぎ、別の要素の吹き出しには使わない。
 * 開いているあいだに要素が消えても動かないよう、要素のない吹き出しにも引き継ぐ。
 */
export function useCardProps(elements: DiagramElements) {
  const [moved, setMoved] = useState<MovedCard>();
  return (on?: CommentTarget) => {
    const anchorId = findCommentedId(elements, on);
    const isKept = anchorId === undefined || anchorId === moved?.anchorId;
    return {
      anchorId,
      onMove: (place: CardPlace) => {
        setMoved({ anchorId, place });
      },
      place: isKept ? moved?.place : undefined,
      title: toTargetTitle(elements, on),
    };
  };
}
