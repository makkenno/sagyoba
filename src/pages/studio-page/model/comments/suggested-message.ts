import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { SuggestionSchema, type Suggestion } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import type { DiagramElements } from "../diagram-elements";
import { findCommentedId } from "./comment-targets";
import type { Comments } from "./comments";

/** 入力欄に薄く出す、次の一言の候補。id は、候補を添えた返事か、コメントを始めるカードを指す。 */
export type SuggestedMessage = { readonly id: string; readonly text: Suggestion };

/** 最後の返事に添えた候補。人がもう書いたか、解決した会話では出さない。 */
export function findSuggestedMessage(
  thread: CommentThread | undefined,
): SuggestedMessage | undefined {
  const last = thread?.messages.at(-1);
  if (thread?.isResolved !== false || last?.by !== "ai" || last.suggestion === undefined) {
    return undefined;
  }
  return { id: last.id, text: last.suggestion };
}

/** カンバンのカードに付ける、はじめの一言の候補。コメントか、後で送るコメントがもうあるカードでは出さない。 */
export function findFirstMessage(
  elements: DiagramElements,
  { delayed, threads }: Pick<Comments, "delayed" | "threads">,
  on: CommentTarget,
): SuggestedMessage | undefined {
  const cardId = elements.isKanban === true ? findCommentedId(elements, on) : undefined;
  if (cardId === undefined) return undefined;
  const isOnCard = (target: CommentTarget) => findCommentedId(elements, target) === cardId;
  const hasComment =
    threads.some((thread) => isOnCard(thread.on)) ||
    delayed.some(({ place }) => place.kind === "start" && isOnCard(place.on));
  return hasComment ? undefined : { id: cardId, text: SuggestionSchema.parse(t("対応して")) };
}
