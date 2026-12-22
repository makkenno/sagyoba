import { CommentIdSchema, type CommentId } from "#shared/values.ts";
import type { CommentTarget, CommentThread } from "#shared/comment-log.ts";
import { QuotedTextSchema } from "#shared/comment-line-schemas.ts";
import type { CommentedText, QuotedText, QuoteSelection } from "./commented-text";
import {
  findHtmlCommentAt,
  markHtmlQuotes,
  readHtmlSelection,
  selectHtmlQuote,
} from "./html-quotes";
import { isTouchScreen } from "./is-touch-screen";
import { isNoteFocused, markNoteQuotes, readNoteSelection, selectNoteQuote } from "./note-quotes";

/** ノートか HTML で選んでいる文。選んでいなければ undefined。 */
export function readQuote(surface: HTMLElement | null): CommentTarget {
  return QuotedTextSchema.safeParse(readSelection(surface)).data;
}

/** 選んだ文のそばにボタンを出す位置。見えていなければ undefined。 */
export function readShownSelection(surface: HTMLElement): QuoteSelection | undefined {
  const { editor, frame } = findSources(surface);
  const source = editor ?? frame;
  if (source === undefined || (editor !== undefined && !isNoteFocused(editor))) return undefined;
  const selection = readSelection(surface);
  const { bottom, top } = source.getBoundingClientRect();
  const isShown = selection !== undefined && selection.bottom > top && selection.top < bottom;
  return isShown ? selection : undefined;
}

/** コメントを付けた文を見せる。 */
export function showQuote(surface: HTMLElement | null, quoted: QuotedText): void {
  const { editor, frame } = findSources(surface);
  if (editor !== undefined) selectNoteQuote(editor, quoted);
  if (frame !== undefined) selectHtmlQuote(frame, quoted);
}

/** 解決していないコメントと、書きかけのコメントの付いた文に、目印を付ける。 */
export function markQuotes(
  surface: HTMLElement | null,
  threads: readonly CommentThread[],
  draft?: QuotedText,
): void {
  const { editor, frame } = findSources(surface);
  const saved = threads.flatMap(({ id, isResolved, on }): readonly CommentedText[] =>
    !isResolved && typeof on === "object" && "quote" in on ? [{ ...on, id }] : [],
  );
  const comments = draft === undefined ? saved : [...saved, { ...draft, id: undefined }];
  if (editor !== undefined) markNoteQuotes(editor, comments);
  if (frame !== undefined) markHtmlQuotes(frame, comments);
}

/** ノートで押した所のコメント。指で使う画面では、文を押すと書けるよう、後ろの印だけで開く。 */
export function findPressedNoteComment(target: Element): CommentId | undefined {
  const pressed = target.closest<HTMLElement>("[data-comment-id]");
  const isText = pressed?.classList.contains("note-commented") === true;
  return isText && isTouchScreen() ? undefined : toCommentId(pressed?.dataset.commentId);
}

/** HTML の中で押した所のコメント。 */
export function findPressedComment(
  surface: HTMLElement,
  point: { readonly x: number; readonly y: number },
): CommentId | undefined {
  const { frame } = findSources(surface);
  return toCommentId(frame && findHtmlCommentAt(frame, point));
}

/** 目印に書いた ID を読む。 */
function toCommentId(id: string | undefined): CommentId | undefined {
  return CommentIdSchema.safeParse(id).data;
}

function readSelection(surface: HTMLElement | null): QuoteSelection | undefined {
  const { editor, frame } = findSources(surface);
  if (editor !== undefined) return readNoteSelection(editor);
  return frame === undefined ? undefined : readHtmlSelection(frame);
}

function findSources(surface: HTMLElement | null) {
  return {
    editor: surface?.querySelector<HTMLElement>(".cm-editor") ?? undefined,
    frame: surface?.querySelector<HTMLIFrameElement>(".html-document iframe") ?? undefined,
  };
}
